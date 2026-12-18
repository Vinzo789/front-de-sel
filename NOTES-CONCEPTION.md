# Front de Sel — notes de conception

Jeu de stratégie en temps réel original, dans un univers contemporain fictif.
Il s'inspire du genre (ouvriers bâtisseurs, factions asymétriques, points de
commandement, super-armes) sans reprendre aucun jeu existant : noms, camps,
unités, cartes, musiques et graphismes sont inventés. Seuls les trois avions
(F-15, F-35, Rafale) sont des appareils réels, sans insigne national.

État au 11 novembre 2026. C'est un prototype de loisir : il n'a été joué que
par des robots de test, jamais encore par un joueur à la souris.

## Lancer le jeu

Double-cliquer sur `front-de-sel.html`. Aucune installation n'est nécessaire,
mais **une connexion Internet est requise** : la bibliothèque 3D (three.js,
version r128) est chargée depuis cdnjs.cloudflare.com au démarrage. Sans
connexion, un message l'explique à l'écran.

Le menu propose deux campagnes, l'escarmouche, la difficulté, le volume de la
musique et la qualité des graphismes (Basse, Moyenne, Élevée). Sur un portable
à carte graphique intégrée, commencer par Moyenne, puis Basse si l'image
saccade.

## Organisation des fichiers

| Fichier | Rôle |
|---|---|
| `front-de-sel.html` | Page, styles de l'interface, chargement des scripts |
| `jeu.js` | Moteur : règles, unités, aviation, IA, missions, mode Surprises, interface, minicarte, calque 2D |
| `cartes.js` | Catalogue des cartes (format commun aux missions et à l'escarmouche) |
| `campagnes/campagnes.js` | Catalogue des campagnes et documentation du format des missions |
| `campagnes/halden-1.js` … `karsk-4.js` | Les 8 missions, en données pures |
| `musique.js` | Musique originale synthétisée dans le navigateur (8 pistes) |
| `r3d-scene.js` | Rendu 3D : caméra, lumière, ciel, terrain, mer, rivières, décor, qualité, assombrissement |
| `r3d-post.js` | Post-traitement : halo lumineux, étalonnage des couleurs, anticrénelage, occlusion ambiante |
| `r3d-unites.js` | Modèles 3D et animations des unités, des avions, des dards et des rôdeurs |
| `r3d-batiments.js` | Bâtiments des deux camps et de la Régie, aéroport, chantiers, décombres |
| `r3d-effets.js` | Particules : tirs, missiles, bombes, plasma, explosions, fumée, feu |
| `r3d-aliens.js` | Vaisseau-mère des envahisseurs, rayon, bouclier, cinématique d'arrivée |
| `r3d-vignettes.js` | Images des boutons de construction et de la fiche de sélection, tirées des vrais modèles 3D (facultatif) |
| `reseau.js` | Multijoueur : transport MQTT, salon, ordres, événements, codec binaire des instantanés (voir « Multijoueur ») |
| `sauvegarde.js` | Sauvegarde et reprise des parties d'escarmouche : codec, rangement dans le navigateur, fichier, écran des emplacements (voir « Lot sauvegarde des parties ») |

Principe : le moteur ne dessine rien en 3D. Il tient des listes d'entités et
d'effets, et les modules 3D les mettent en scène à chaque image, à travers
l'objet global `R3D`. On peut donc modifier les règles sans toucher au rendu,
et inversement.

Chaque balise `<script>` porte un numéro de version (`?v=61` au 9 décembre 2026 : bâtiments d’IA, lot 1, réglage hors ligne décoché par défaut ; `?v=60` au 8 décembre 2026 : 10 000 par champ de minerai sur toutes les cartes ; `?v=59` au 8 décembre 2026 : extracteurs renommés « Pompe à pétrole » ; `?v=58` au 3 décembre 2026 : fusée du lanceur de satellites, construction et décollage ; `?v=57` au 2 décembre 2026 : brouillard de guerre et lanceur de satellites ; `?v=56` au 2 décembre 2026 : sauvegarde des parties ; `?v=36` au 19 novembre 2026 : réglage de l’ordinateur pour les galeries ; `?v=35` le même jour : l’ordinateur construit et utilise une galerie de tir ; `?v=34` au 18 novembre 2026 : galeries de tir en escarmouche solo, voir « Galeries de tir » ; `?v=33` au 16 novembre 2026 : délai de retour d'un joueur porté à 120 secondes ; `?v=32` : annonce du salon liée à son serveur, issue de la partie annoncée par l'hôte ; `?v=31` : écran de fin de l'invité seulement sur la fin confirmée par l'hôte, clés des joueurs partis jamais oubliées, voir « Multijoueur » ; `?v=30` : compteurs datés dans le futur et identifiant d'un joueur sorti du salon ; `?v=29` : retour d'un invité et fin de partie protégés ; `?v=28` : messages en ligne signés ; `?v=26` et `?v=27` : multijoueur corrigé et protégé ; `?v=25` : multijoueur en ligne ; `?v=24` : seconde passe de fluidité, voir « Fluidité » à la fin ; la version publiée sur GitHub Pages est encore la 24, solo seulement). **Il faut
l'augmenter à chaque modification d'un fichier**, sinon le navigateur garde
l'ancienne version en mémoire.

## L'histoire

En 2034, après dix ans de sécheresse, la côte de Varenne abrite les trois plus
grandes usines de dessalement du continent. Le traité qui partageait la côte
expire.

- **Groupe Halden** : société militaire privée, mandatée par Varenne. Sa force
  est la technologie.
- **République de Karsk** : le voisin du nord. Sa force est le nombre.
- **Régie des eaux de Varenne** : camp civil neutre (stations, entrepôts,
  convois).
- **Réseau Mistral** : la résistance des villes portuaires, prévue pour une
  version ultérieure.
- **Les Veilleurs** : les envahisseurs du mode Surprises.

## Contenu

### Escarmouche

Une partie libre contre l'ordinateur, dans l'un des deux camps, en quatre
difficultés (Facile, Normale, Difficile, Ultra : voir plus bas). Chaque camp a trois fantassins de combat et un de soutien, des
véhicules et drones (dont une DCA et un véhicule de dépannage), deux défenses
fixes, un aéroport avec trois avions et deux hélicoptères, deux
pouvoirs dont une super-arme, et une mécanique propre (réseau de relais pour
Halden, ravitaillement pour Karsk).

Cinq cartes (et, depuis le 25 novembre 2026, une grande carte à huit camps : voir « Carte à huit camps »), au choix sur l'écran de l'escarmouche (aperçu schématique, choix
mémorisé dans le navigateur) :

| Carte (`?carte=`) | Ambiance | Caractère |
|---|---|---|
| Port-Calmes (`portCalmes`) | midi | La carte d'origine : trois passages entre les crêtes, usine sur la côte |
| Gorges de Varsèche (`gorgesVarseche`) | midi | Plateau désertique coupé par un canyon à trois cols ; champs au col du centre |
| Delta de l'Ombrine (`deltaOmbrine`) | aube | Fleuve à trois bras, huit ponts, aucun gué |
| Isthme de Cap-Morvent (`capMorvent`) | brume | Deux presqu'îles ; un isthme d'une dizaine de cases, seul passage terrestre ouest-est |
| Val des Brunelles (`valBrunelles`) | crépuscule | Anneau de bois ouvert par quatre allées ; quatre champs dans la clairière |

Les quatre nouvelles cartes ont quatre emplacements de départ (`bases` en liste
dans `cartes.js`) : l'escarmouche à deux utilise les emplacements 0 et 1 ; les
deux autres préparent un futur mode à quatre camps. Changer de carte recharge
la page (`?carte=<id>`), car le décor 3D n'est construit qu'une fois ; l'écran
d'accueil garde Port-Calmes en fond. Vérifié le 13 novembre 2026 par
simulation : bases toutes reliées, champs accessibles, l'ordinateur bâtit son
aéroport et attaque vers 3 min 30 (5 min sur Cap-Morvent quand l'ordinateur joue Halden), mode
Surprises essayé sur Cap-Morvent. Jamais jouées à la souris ; l'équité des
emplacements 2 et 3 du delta (sur les îles, plus petites) reste à juger.

### Escarmouche à 2-4 camps

- **Configuration** : sur l'écran de l'escarmouche, le joueur choisit son camp
  et son équipe ; trois emplacements d'ordinateur (Halden, Karsk, aléatoire ou
  fermé), chacun avec son équipe. Raccourcis : Duel (l'Ordinateur 1 prend
  toujours le camp contraire au joueur), Chacun pour soi, 2 contre 2, 1 contre
  3, 2 contre 1. Changer le camp du joueur fait basculer l'Ordinateur 1 s'il
  avait le camp opposé. Couleurs de camp : bleu (joueur), rouge, vert, jaune,
  jusque sur l'anneau de sélection.
- **Équipes** : les alliés ne se tirent pas dessus et l'ordinateur défend les
  bases alliées. Les emplacements sont répartis pour éloigner les adversaires
  et rapprocher les équipiers. Chaque ordinateur choisit sa cible à chaque
  vague : proximité, faiblesse, riposte contre qui l'a frappé dans les 90
  dernières secondes, et une bonne part de hasard (il ne reste pas figé sur le
  joueur).
- **Élimination** : un camp qui n'a plus de bâtiment est éliminé ; la partie
  s'arrête quand le joueur est éliminé (défaite) ou quand il ne reste plus
  aucun camp adverse à son équipe (victoire).
- **Mode Surprises** : à l'arrivée du vaisseau, l'alliance est une trêve
  générale entre tous les camps.
- **Port-Calmes à quatre** (13 novembre 2026) : les emplacements 2 et 3 sont
  passés au fond de la poche nord et dans la poche sud (losange, 1 250 à
  1 450 px entre voisins) ; deux champs ajoutés au nord. La poche sud garde
  les deux paires doublées du centre (deux champs de 10 000 au même point,
  20 000 en tout ; relecture Fable 5.2) : un léger avantage pour l'emplacement 3, à juger
  en jeu.
- **Effectifs** : 60 par camp à deux, 40 à trois, 30 à quatre (fluidité).
- **Limites connues** : le joueur éliminé perd la partie même si son allié tient
  encore ; les parties longues ont tendance à stagner (bases qui se
  reconstruisent, attaques dispersées) ; fluidité à vérifier sur le portable
  (mesure du 13 novembre 2026 : le décor seul fait environ 150 appels de dessin
  et 1,3 million de triangles ; un bâtiment 6 à 15 appels, une unité moins d'un
  appel et 1 000 à 3 400 triangles ; les marques de couleur de camp sont déjà
  dans la géométrie des modèles, sans maillage en plus). Baisser les effectifs
  ne gagne donc que peu : le décor et les bâtiments pèsent davantage.

### Difficulté Ultra (13 novembre 2026)

Quatrième choix de la liste « Difficulté » du menu. Demande du propriétaire :
un ordinateur « très intelligent et rusé », et **aucune triche**. Une phrase
sous les réglages le dit au joueur quand Ultra est choisi.

- **Mêmes règles que le joueur** : revenu ×1 (Difficile a ×1,35), mêmes prix,
  durées, limite d'effectifs ; tout passe par les mêmes fonctions que le
  joueur (commander, construireBatiment, activerPouvoir). Il voit la carte
  comme le joueur (le jeu n'a pas de brouillard). Rythme de Difficile pour la
  première vague, vaisseau du mode Surprises de Difficile.
- **En mission**, Ultra reprend Difficile tel quel (revenu ×1,35 compris), et
  la progression enregistre « difficile » pour une mission gagnée avec le
  menu sur Ultra (`enregistrerVictoire`, depuis le 13 novembre au soir),
  sans les comportements ci-dessous : les missions sont scénarisées
  (`reglagesMission`, `niveauIA`).
- **Code** : `jeu.js`, section « 7 ter » (`majUltra` et ses fonctions
  nommées, réglages regroupés dans l'objet `ULTRA`). Facile, Normal et
  Difficile ne passent jamais par ce code (`estUltra`).

Ce qu'il fait, à chaque réflexion (une par camp toutes les 0,8 s) :

1. **Analyse** (`analyserUltra`) : un seul passage sur les entités ; force et
   composition de chaque ennemi, zones annoncées, grille de voisinage de
   320 px qui sert ensuite à toutes les recherches de proximité.
2. **Économie : l'armée d'abord** (revu le soir du 13 novembre, voir
   « Corrections » plus bas). Quatre collecteurs ; au-delà, ainsi que le
   dépôt avancé, un troisième ouvrier et le dépôt de Karsk (son bâtiment
   spécial), seulement pendant l'**expansion** (`expansionUltra`) : aucune
   menace sur la base, aucune armée adverse à moins de 1 300 px, et une armée
   d'au moins 600 plus les trois quarts de la plus forte armée adverse
   (valeur lissée sur une minute environ). Un collecteur de plus par 90 s
   d'expansion (7 au plus à deux camps, 5 à trois, 4 à quatre). Plan serré :
   caserne, usine, antenne (Halden) ; aéroport avancé quand l'expansion dure,
   après 4 min, contre un antiaérien adverse faible ; seconde usine et
   défenses quand son armée domine, qu'il est riche ou après 10 min.
   **Sous la menace** : ni ouvrier (sauf s'il n'en reste aucun), ni bâtiment
   hors première caserne, première usine et batterie contre des appareils
   ou le vaisseau. Production : la meilleure offre attend ses crédits (on
   n'achète pas le moins cher à sa place) ; le rachat d'un collecteur perdu
   et la première usine passent avant, même en urgence. Collecteurs détournés
   d'un champ menacé vers un point libre au bord du dépôt, puis remis au
   travail ; champs disputés pris en dernier.
3. **Adaptation** (`noteProductionUltra`, fonction pure) : chaque unité
   possible est notée d'après les dégâts qu'elle ferait à la composition
   observée de l'ennemi, divisés par son coût et par ce qu'elle subirait ;
   un type déjà très représenté est pénalisé. DCA quand l'ennemi a des
   appareils, réparateurs selon la taille de l'armée, chasseur contre une
   aviation adverse, avions d'attaque quand son armée compte au moins six
   unités, que l'antiaérien adverse reste faible et qu'il n'y a pas de
   menace (expansion).
4. **Harcèlement** : deux ou trois unités rapides vers la cible la moins
   défendue (collecteurs d'abord), par un détour si le trajet direct est
   défendu, repli dès qu'une force supérieure approche. Après un raid sur
   ses collecteurs, une ou deux unités rapides ou à longue portée restent
   postées près du champ harcelé (150 s) au lieu que l'armée poursuive.
5. **Attaque** : regroupement ; objectif choisi d'après la défense locale,
   l'armée adverse proche, la distance, les bâtiments clés, la riposte et
   l'assaut d'un allié Ultra sur le même camp ; assaut si son armée dépasse
   1,35 fois cette défense et vaut au moins 1 500, ou deux fois la plus forte
   armée adverse si celle-ci est faible (600 au moins) ; à effectif plein,
   l'objectif le moins défendu, à 0,8 fois sa défense ; une partie de
   l'infanterie reste en garnison ; diversion de deux unités sur un autre
   bâtiment 6 s avant ; marche groupée ; retraite générale si la force
   ennemie locale dépasse 1,6 fois la sienne. Après une retraite : fin
   mesurée sur les seules unités qui étaient à l'assaut, 18 s de
   regroupement et de réparation, retardataires attendus (40 s au plus), et
   pendant 3 min le secteur repoussé exige au moins la force qui l'a
   repoussé.
6. **Combat** : tir concentré sur ce qui rapporte le plus (DCA s'il a des
   appareils, artillerie, réparateurs, unités presque détruites), sans
   s'acharner à plusieurs sur une cible condamnée ; recul des unités à longue
   portée ; esquive des pouvoirs annoncés et du rayon du vaisseau, selon la
   portée réelle des impacts (Frappe : rayon ; Essaim : rayon + 50 ; Marteau :
   rayon + 80 ; plus une marge) ; repli des
   unités à moins de 30 % vers un réparateur (ou l'aura de Karsk) ;
   réparateurs qui suivent l'armée.
7. **Pouvoirs et aviation** : petit pouvoir seulement sur ce qu'il peut
   détruire, super-arme sur un groupe de grande valeur ou un bâtiment clé,
   y compris sur un combat au contact (les pouvoirs n'atteignent jamais leur
   camp ni ses alliés : `explosionZone`) ; avions abîmés (moins de 50 %)
   rentrés.
8. **Défense** : chaque menace (base, collecteurs, puis bases alliées)
   reçoit 1,6 fois sa valeur en défenseurs capables de toucher un de ses
   membres, les plus proches d'abord (contre un raid loin de la base, pas
   au-delà de 1 100 px) ; une
   petite menace ne rappelle pas l'assaut ; une menace qui dépasse la moitié
   de son armée l'annule. Défenses fixes placées sur l'axe d'où viennent les
   attaques.
9. **Mode Surprises** : pendant la trêve, tout ce qui touche le vaisseau
   l'attaque, le reste garde la base (harcèlement, diversion et assaut
   annulés à l'entrée en trêve) ; batterie ajoutée au plan ; trois DCA
   d'abord ; le prix de la première usine est mis de côté même sous la
   pression des dards.

Journal de décisions (tests) : `window.JOURNAL_ULTRA = true` (lignes dans
`JOURNAL_IA`) ou `'console'`.

**Ce que valaient les premiers résultats.** Le premier tableau de l'auteur
(14 victoires sur 15 contre Difficile) n'a pas tenu : un testeur
indépendant n'a mesuré que 8 victoires sur 13, avec des défaites dans les
deux camps et sur trois cartes. Une relecture a trouvé les causes (dépôt de
Karsk dès le troisième bâtiment, usine qui ne produisait jamais sous la
menace, assauts relancés deux secondes après une retraite, pouvoirs jamais
tirés sur un combat au contact, entre autres). Corrigé le soir du
13 novembre (`?v=18`) ; les essais à graine fixe ont révélé en plus deux
défauts qui coupaient le revenu : un collecteur détourné vers un point situé
dans le QG y restait bloqué, et en urgence les collecteurs perdus n'étaient
jamais rachetés.

**Preuves après corrections (13 novembre 2026 au soir, simulation sans
rendu, parties limitées à 25 min)** — outils `duelIA(niveauJ, niveauI,
factionJ, durée)` et `partieOrdinateurs(liste, durée, options)` de
`verif-missions-moteur.js` (`duelUltra(adversaire, ultraEnJ, factionUltra)`
résume une partie ; `avecGraine(n, fn)` la rejoue à hasard fixé). « (J) » : Ultra à gauche (camp J), « (I) » :
Ultra à droite. Hasard libre (pas de graine) ; toutes les parties jouées
avec la version finale sont données, défaites comprises.

**Résultats retenus (`?v=18`) : ceux du contre-essai indépendant.** Le
tableau de 32 parties publié ici le 13 novembre au soir a été retiré : un
contre-essai indépendant a trouvé plusieurs de ses chiffres impossibles à
reproduire. Le contre-essai a mesuré, en hasard libre, avec `duelUltra` :
contre Difficile **18 victoires sur 22** (Ultra Karsk 11 sur 11, Ultra
Halden 7 sur 11) ; contre Normal 4 sur 4 ; contre le robot joueur 4 sur 4.
Il a relevé en outre les défauts corrigés en `?v=19` (ci-dessous).

**Finitions du 13 novembre 2026 (`?v=19`), d'après ce contre-essai.**

1. *Trêve du mode Surprises* (`treveUltra`, `productionTreveUltra`) : dès la
   trêve, toutes les réserves vont à l'antiaérien déjà accessible (trois
   fantassins qui tirent en l'air, puis l'usine, puis la DCA jusqu'à huit,
   le bunker de Karsk et des batteries) ; plus de 400 gardés pour racheter
   des collecteurs que les dards abattaient aussitôt ; seules les armes
   d'efficacité 0,4 au moins contre le vaisseau (DCA, missiles air-air) vont
   à sa rencontre, les armes légères seulement à six ou plus et quand il
   plane sur notre base ; ce qui ne peut pas le toucher s'en écarte ;
   collecteurs et ouvriers esquivent le rayon, les champs proches du
   vaisseau sont évités ; deux ouvriers pour réparer. (Essai abandonné :
   écarter les collecteurs à 700 px du vaisseau les empêchait de décharger
   quand il planait sur le QG, revenu nul.)
2. *Pouvoirs* (`meilleureZoneUltra`) : parmi les zones qui atteignent le
   seuil du pouvoir, priorité aux groupes ennemis engagés (à moins de
   300 px d'une de nos unités ou d'un de nos bâtiments), puis aux groupes
   serrés (trois unités ou plus), puis au reste ; le journal précise
   « (combat au contact) », « (groupe serré) » ou « (cible éloignée) ».
3. *Aviation* (`aviationUltra`) : ne dépend plus de l'expansion ; aéroport
   et appareils quand l'adversaire n'a aucune DCA (unité ou bâtiment à arme
   « aa »), peu d'autres armes antiaériennes, pas de menace sur la base et
   une armée d'au moins 600 plus la moitié de la plus forte adverse ; le
   premier aéroport a son prix mis de côté ; les hélicoptères passent au
   rang des besoins. Arrêt dès que l'ennemi aligne une DCA.
4. *Ouverture de Karsk* (`collecteursUltra`) : trois collecteurs (au lieu de
   quatre) tant que deux blindés de combat ne sont pas sortis, avant 5 min.
   Karsk seulement : appliquée aussi à Halden, elle a donné 1 victoire sur
   4 contre Difficile (essai intermédiaire), et Halden garde donc
   l'ouverture précédente.
5. *Journal* : ligne « usine au repos sous la menace : réserves …, offre …
   (coût), seuil … : manque d'argent / payable, non achetée / aucune offre :
   défaut de décision », au plus toutes les 5 s.

**Mesures de la version finale (`?v=19`)**, simulation sans rendu, hasard
libre sauf mention, `duelUltra(adversaire, ultraEnJ, factionUltra)` (25 min
au plus). « (J) » : Ultra à gauche, « (I) » : à droite. Toutes les parties
jouées avec la version finale sont données.

Contre Difficile (8 parties, deux par carte, camps et côtés alternés) :
**8 victoires sur 8**.

| Carte | Ultra Karsk | Ultra Halden |
|---|---|---|
| Port-Calmes | (J) gagné 530 s | (I) gagné 998 s |
| Gorges de Varsèche | (I) gagné 491 s | (J) gagné 734 s |
| Delta de l'Ombrine | (J) gagné 657 s | (I) gagné 556 s |
| Val des Brunelles | (I) gagné 569 s | (J) gagné 1 300 s |

Huit parties seulement : le taux réel de Halden contre Karsk Difficile reste
celui du contre-essai (7 sur 11) tant qu'un échantillon plus large ne dit
pas autre chose. Contre Normal : 2 sur 2 (Port-Calmes, Halden (J), 553 s ;
Delta, Karsk (I), 506 s). Contre le robot joueur (Ultra à droite) : 2 sur 2
(Port-Calmes, Karsk, 377 s ; Gorges, Halden, 822 s).

Aviation (appareils produits par Ultra, compteur de `duelUltra`) : 6 sur
ces 12 parties (contre Difficile : 1 en Karsk à Port-Calmes, 2 en Halden à
Port-Calmes, 0 dans les six autres ; contre Normal : 2 et 0 ; contre le
robot : 0 et 1). Encore peu : contre Karsk Difficile, l'armée de Halden ne
dépasse souvent pas le seuil, et les parties de Karsk finissent tôt.

Pouvoirs : 6 tirs « (combat au contact) » dans les journaux de ces parties
(`window.JOURNAL_ULTRA = true`) : Port-Calmes, Halden (I) contre Difficile,
Frappe de précision à 9:27 (zone de valeur 512) et à 12:53 (865) ; Val des
Brunelles, Halden (J) contre Difficile, Frappe à 13:27 (627) et Essaim à
20:13 (1 465) ; Port-Calmes, Halden (J) contre Normal, Frappe à 6:45 (606) ;
Gorges, Halden (I) contre le robot, Frappe à 11:40 (698). Aucun dans les
parties de Karsk, courtes, où le
Marteau et les autres pouvoirs n'ont trouvé aucun combat au contact qui
atteigne leur seuil (500, 1 800 pour la super-arme).

Ouverture de Karsk (Val des Brunelles, Ultra Karsk (J) contre Difficile
Halden, `duelIA('ultra', 'difficile', 'karsk', durée)`, métrique : somme des
coûts des unités armées en vie, ouvriers et collecteurs exclus) : avant,
475 à 3 min (trois parties identiques) et 455, 1 400, 1 410 à 6 min ; après,
**955 à 3 min** (l'adversaire Difficile : 1 170) et 1 250, 660, 900 à 6 min
(adversaire : 1 380, 240, 1 380). Pour comparaison, Difficile Karsk à la
même place : 290 à 3 min, 1 245 à 6 min. (À 3 min, ces parties ont donné
trois fois le même résultat malgré le hasard libre.)

**Mode Surprises** (`testerInvasion` sur `?verif&surprise=<s>`, Port-Calmes,
robot joueur allié en J, Ultra en I, trêve acceptée, normal ; hasard libre ;
aucune erreur) :

| Arrivée | Ultra | Partie 1 | Partie 2 | Partie 3 |
|---|---|---|---|---|
| 30 s | Karsk | vaisseau détruit à 485 s, personne éliminé | détruit à 763 s, personne éliminé | détruit à 330 s, personne éliminé |
| 30 s | Halden | **Ultra éliminé à 652 s** (vaisseau 1 589 PV, bouclier 0), vaisseau détruit par l'allié vers 870 s | détruit à 352 s, personne éliminé | détruit à 295 s, personne éliminé |
| 300 s | Karsk | détruit à 491 s, personne éliminé | détruit à 478 s, personne éliminé | détruit à 504 s, personne éliminé |
| 300 s | Halden | détruit à 457 s, personne éliminé | détruit à 449 s, personne éliminé | détruit à 442 s, personne éliminé |

Avant ces finitions, Karsk Ultra avec le vaisseau à 30 s : éliminé à 652 s
et 785 s dans deux essais intermédiaires, et dans la version `?v=18`
l'ordinateur n'achetait aucune unité (contre-essai : éliminé en 240 à 360 s).

Absence de triche, sur chacun des 12 duels : écarts inexpliqués des
réserves 0 pour les deux camps, aucune unité sans commande payée ou
pouvoir, crédits par unité de minerai déchargée 1 pour Ultra.

**Référence de non-régression** (Normal et Difficile ne passent jamais par
la section 7 ter) : sur `?verif` (Port-Calmes),
`avecGraine(7, () => duelIA('normal', 'difficile', 'karsk', 360))` et
`avecGraine(7, () => duelIA('difficile', 'difficile', 'halden', 360))` ;
format par camp : [valeur des entités, réserves, collecte, dépenses]. Avant
et après les finitions, identique : J [4025, 270, 4200, 4930],
I [4310, 406, 4556, 5150] ; puis J [4720, 750, 5100, 5350],
I [5150, 60, 4420, 5360]. Les huit missions, une minute chacune
(`demarrerMission(); simuler(60)`) : aucune erreur.

Coût de calcul : non remesuré pour `?v=19` (dernière mesure, `?v=18` :
0,48 ms par pas avec robot + trois Ultra, Val des Brunelles).

Limites connues :

- **Halden Ultra reste fragile contre Karsk Difficile** (contre-essai : 7 sur
  11) ; et à niveau égal **Karsk bat Halden presque toujours** : équilibre des
  camps à trancher par le propriétaire. (Après l'équilibrage du 13 novembre,
  `?v=20` : Halden gagne 12 parties sur 60 à niveau égal ; voir
  « Équilibrage des camps ».)
- Mode Surprises : une élimination de Halden Ultra sur six parties (vaisseau
  à 30 s) ; une seule carte essayée, et douze parties en tout.
- Aviation encore rare (6 appareils en 12 parties).
- Jamais joué contre un humain ; les robots ne savent pas exploiter ses
  faiblesses.
- Ultra n'a pas été essayé sur Cap-Morvent, ni à trois ou quatre camps.

### Équilibrage des camps (13 novembre 2026, `?v=20`)

> **Travail mis en pause le 13 novembre 2026, à la demande du propriétaire.**
> Les valeurs décrites ci-dessous ont été **retirées du jeu** (`?v=21` : le jeu
> est revenu aux valeurs de `?v=19`, les dernières vérifiées sur les 8 missions).
> La cible n'était pas atteinte et les missions n'avaient pas été rejouées.
> La copie de travail est gardée dans `travaux/equilibrage-en-pause/jeu-v20.js`.
> Les mesures « avant » et les essais ci-dessous restent valables pour reprendre.

Demande du propriétaire : équilibrer Halden et Karsk sans effacer leur
identité (Halden peu nombreux, cher, précis ; Karsk nombreux, bon marché,
rustique). **Résultat : la cible (45 à 55 % de victoires à niveau égal) n'est
pas atteinte.** Les duels d'unités sont désormais proches ou favorables à
Halden, mais l'ordinateur Halden perd toujours presque toutes ses parties
contre l'ordinateur Karsk. Les mesures montrent que la cause principale est
dans la conduite de l'ordinateur, pas dans les valeurs des unités (voir
« Ce que montrent les mesures »).

**Méthode.** Simulation sans rendu dans le navigateur, outils de
`verif-missions-moteur.js` ajoutés pour l'occasion :
`serieEquilibre(niveau, graines, durée, instants)` et sa forme résumée
`serieCourte(niveau)` (graines 1, 2 et 3 fixées par `avecGraine`, chaque
graine jouée Halden à gauche puis Karsk à gauche, 25 min au plus, relevés à
3, 6 et 9 min) ; `duelBudget(factionJ, compoJ, compoI, options)` et
`duelsEquilibre(aura)` (graine 5) pour les duels à budget voisin, les deux
groupes posés à 450 px, chaque camp attaquant à son tour ; `tache(clé, fn)`
pour les calculs longs. Une page rechargée par carte (`?verif&carte=<id>`).
Les parties sont reproductibles : deux exécutions de la même graine dans la
même page ont donné le même résultat.

**Mesures avant (`?v=19`).** Mesurées avec les valeurs d'origine (pour
Gorges, Delta, Cap-Morvent et Val des Brunelles, valeurs d'origine remises
dans la console avant la série, ce qui revient au même moteur). Vainqueur
sur 6 parties par carte et par niveau (graines 1 à 3, deux côtés) :

| Carte | Normal contre Normal | Difficile contre Difficile |
|---|---|---|
| Port-Calmes | Karsk 6 | Karsk 5, nulle 1 (25 min) |
| Gorges de Varsèche | Karsk 6 | Karsk 6 |
| Delta de l'Ombrine | Karsk 6 | Karsk 6 |
| Isthme de Cap-Morvent | Karsk 6 | Karsk 6 |
| Val des Brunelles | Karsk 6 | Karsk 5, Halden 1 |
| **Total** | **Halden 0 sur 30** | **Halden 1 sur 30** |

Économie avant (moyennes des 6 parties ; « armée » : coût des unités armées
en vie, ouvriers, collecteurs et réparateurs exclus ; « collecte » : crédits
reçus depuis le début). Port-Calmes, Difficile : à 3 min armée Halden 832 /
Karsk 313, collecte 2 255 / 2 301 ; à 6 min 1 322 / 1 748, 4 488 / 4 749 ;
à 9 min (3 parties encore en cours) 187 / 1 683. Même allure sur les autres
cartes : Halden en avance à 3 min, Karsk devant dès 6 min, à collecte presque
égale. Exception : **Cap-Morvent**, où la collecte de Halden à 3 min est la
moitié de celle de Karsk (Normal 983 contre 1 875 ; Difficile 1 462 contre
2 663). Ouvertures (bâtiments finis à 3 min, Port-Calmes et Val des
Brunelles) : Halden QG, caserne, deux antennes, usine ; Karsk QG, caserne,
dépôt, usine, et souvent un second dépôt.

Duels avant (graine 5, sans aura ; « reste » : valeur et PV restants du
vainqueur). 12 Opérateurs (1 320) contre 20 Conscrits (1 300) : Karsk gagne
dans les deux sens (reste 31 % et 28 % des PV). 6 Javelots contre 8
Grenadiers (1 200 chacun) : Karsk (33 %, 28 %). 7 Traqueurs contre 9
Guetteurs (1 260) : Halden (43 %, 29 %). 5 Bastions (2 600) contre 5 Ours
(2 400) : Karsk (31 %, 30 %). 6 contre 6 : Karsk (30 %, 32 %). Infanterie de
base (8 Op. + 2 Jav., 1 280 ; contre 14 Consc. + 2 Gren., 1 210) : Karsk (30 %,
21 %). Infanterie et blindés (2 580 contre 2 670) : Karsk (28 %, 50 %).
Blindés lourds et bazookas : Karsk (35 %, 35 %). Artillerie et escorte (1) :
Karsk (8 %, 26 %) ; (2) : Halden (17 %, 20 %). Défenses fixes : 3 Bastions
battent 4 Bunkers (72 % des PV restants) ; 4 Tourelles battent 3 Ours et 20
Conscrits ; 4 Bunkers battent 12 Opérateurs (87 %). Pouvoirs (même groupe,
16 conscrits ou 9 chars espacés de 70 px, graines 3 et 4) : le Marteau fait
1,3 à 2 fois les dégâts de l'Essaim (ex. 9 Ours : 2 395 contre 1 249).

Ces duels d'avant ont été joués avec une version de `duelBudget` où, avec
aura, les unités tiraient aussi sur le bâtiment d'aura adverse ; seuls les
duels sans aura d'avant sont donc retenus.

**Ce que montrent les mesures.**

1. *Valeurs des unités* : à budget égal, chaque paire comparable sauf les
   tireurs tournait à l'avantage de Karsk. En coût, Karsk avait un meilleur
   rapport (dégâts par seconde × PV) / coût² : Conscrit 0,21 contre
   Opérateur 0,13 ; Ours 0,14 contre Bastion 0,10 ; Grenadier 0,071 contre
   Javelot 0,051. C'est corrigé (tableau des valeurs ci-dessous).
2. *Conduite de l'ordinateur* : **même avec des unités de Halden très
   au-dessus de la normale, l'ordinateur Halden perd.** Essais de
   sensibilité sur Port-Calmes (12 parties, graines 1 à 3, deux côtés,
   Normal et Difficile, valeurs changées dans la console seulement et
   retirées ensuite ; joués sur une version intermédiaire : valeurs
   d'unités finales, ravitaillement à 0,8, listes de production essayées,
   qui donnait elle-même 1 sur 12) : PV de toutes les unités de Halden ×1,3 : Halden 1 sur
   12 ; PV ×1,3 et dégâts ×1,5 : 4 sur 12 ; sans aucun pouvoir pour les deux
   camps : 1 sur 12 ; portée de la Grêle 440 → 300 : 1 sur 12 ; Karsk sans
   Grêle : 2 sur 12 ; seuil de vague de Halden ×0,6 : 1 sur 12 ; seuil de
   vague de Karsk ×1,6 : 2 sur 12 ; listes de production de Halden avec plus
   de chars et de Javelots, ou avec plus de drones, ou moins : 1 sur 12.
   L'issue ne dépend donc presque pas de la force des unités.
3. *Ce qui a été observé dans une partie suivie* (Port-Calmes, Normal,
   graine 1, Karsk à gauche, même version intermédiaire) : l'armée de Halden ne s'approche jamais à moins
   de 800 px du QG de Karsk ; elle attend au point de rassemblement, serrée,
   puis disparaît en 30 à 40 s quand une vague de Karsk arrive, sous le
   Marteau (1 211 dégâts sur ses unités dans la fenêtre observée), les Ours
   et la Grêle, sans que ses Bastions tirent beaucoup (356 dégâts en deux
   minutes). Les vagues de l'ordinateur partent à un **nombre** d'unités
   (7, puis 9, 11… jusqu'à 22 ; 8 en Difficile), ce qui avantage le camp
   aux unités bon marché. Corriger cela demande de revoir la conduite des
   vagues et de la défense de l'ordinateur pour les deux camps : c'est une
   décision de conception, laissée au propriétaire.
4. *Économie* : collecte presque égale sur quatre cartes ; Cap-Morvent est
   l'exception (voir plus haut), non corrigée.

**Valeurs changées** (toutes commentées dans `jeu.js`) :

| Élément | Avant | Après | Raison |
|---|---|---|---|
| Opérateur : coût | 110 | 100 | Rapport force / coût très inférieur au Conscrit |
| Opérateur : dégâts | 15 | 17 | Idem |
| Opérateur : cadence (s entre deux tirs) | 0,9 | 0,8 | Idem ; PV inchangés (95), le Guetteur l'abat toujours d'un tir |
| Javelot : coût | 200 | 180 | Perdait contre les Grenadiers à budget égal |
| Javelot : dégâts | 60 | 66 | Idem |
| Bastion : PV | 720 | 820 | Perdait contre l'Ours à budget voisin (5 contre 5, 6 contre 6) |
| Bastion : dégâts | 72 | 80 | Idem |
| Essaim : dégâts par impact | 60 | 80 | Le Marteau faisait 1,3 à 2 fois plus de dégâts sur un même groupe |
| Plan de l'ordinateur Halden (Normal, Difficile, escarmouche seulement) | caserne, antenne, usine, antenne, … | caserne, dépôt, usine, antenne, … | Deux antennes près du QG (qui a déjà l'aura) ne servaient presque à rien ; Karsk ouvre par un dépôt (revenu) |

Essayés puis retirés : ravitaillement de Karsk 0,75 → 0,8 (affaiblir Karsk
plutôt que renforcer Halden ; une fois les unités de Halden renforcées, les
duels avec aura étaient déjà favorables à Halden, et le retour à 0,75 ne les
a presque pas changés) ; listes de production
de l'ordinateur Halden (moins de drones, moins de Javelots) : aucun effet
mesurable. Ultra n'a pas été touché.

**Mesures après (`?v=20`, version finale)**, même série que « avant »
(mêmes graines 1 à 3, mêmes côtés, `serieCourte`) :

| Carte | Normal contre Normal | Difficile contre Difficile |
|---|---|---|
| Port-Calmes | Halden 1, Karsk 4, nulle 1 | Karsk 6 |
| Gorges de Varsèche | Karsk 6 | Halden 2, Karsk 3, nulle 1 |
| Delta de l'Ombrine | Halden 3, Karsk 3 | Karsk 5, nulle 1 |
| Isthme de Cap-Morvent | Halden 1, Karsk 5 | Halden 2, Karsk 4 |
| Val des Brunelles | Halden 2, Karsk 4 | Halden 1, Karsk 3, nulles 2 |
| **Total** | **Halden 7, Karsk 22, nulle 1 (sur 30)** | **Halden 5, Karsk 21, nulles 4 (sur 30)** |

Soit 12 victoires de Halden sur 60 (20 %) contre 1 sur 60 avant : **loin de
la cible de 45 à 55 %**. Économie après : Port-Calmes Difficile, armée à
3 min Halden 840 / Karsk 313, à 6 min 1 167 / 1 402, à 9 min (5 parties)
360 / 2 332, collecte 2 255 / 2 312, 4 567 / 4 771, 6 678 / 6 977 ;
Cap-Morvent Difficile, collecte à 3 min **2 527 / 2 618** (avant 1 462 /
2 663 : l'ouverture par un dépôt a comblé l'écart de revenu sur cette carte).

Duels après (graine 5, `duelsEquilibre`, budgets H / K ; vainqueur et part
des PV restants, Halden attaquant puis Karsk attaquant) :

| Duel | Budgets | Sans aura | Avec les deux auras |
|---|---|---|---|
| 12 Opérateurs / 20 Conscrits | 1 200 / 1 300 | Halden 29 %, Halden 34 % | Halden 48 %, Halden 47 % |
| 6 Javelots / 8 Grenadiers | 1 080 / 1 200 | Karsk 23 %, Karsk 35 % | Karsk 24 %, Karsk 15 % |
| 7 Traqueurs / 9 Guetteurs | 1 260 / 1 260 | Halden 43 %, Halden 29 % | Karsk 11 %, Karsk 22 % |
| 5 Bastions / 5 Ours | 2 600 / 2 400 | Halden 15 %, Halden 9 % | Halden 27 %, Halden 36 % |
| 6 Bastions / 6 Ours | 3 120 / 2 880 | Karsk 0 % (dernier char), Halden 11 % | Halden 22 %, Halden 40 % |
| Infanterie de base | 1 160 / 1 210 | Halden 19 %, Halden 29 % | Halden 46 %, Halden 61 % |
| Infanterie et blindés | 2 480 / 2 670 | Halden 26 %, Halden 1 % | Halden 12 %, Halden 31 % |
| Blindés lourds et bazookas | 2 620 / 2 520 | Karsk 5 %, Halden 2 % | Halden 27 %, Halden 46 % |
| Artillerie et escorte (1) | 1 580 / 1 620 | Halden 4 %, Halden 6 % | Halden 28 %, Karsk 19 % |
| Artillerie et escorte (2) | 1 960 / 1 710 | Halden 35 %, Halden 35 % | Halden 35 %, Halden 30 % |

Défenses fixes après (graine 5, défenses posées finies) : Karsk (14 Consc.,
2 Gren., 2 Ours, 2 170) bat 4 Opérateurs et 2 Tourelles (1 200) avec 87 %
des PV ; Halden (6 Op., 2 Jav., 2 Lynx, 1 Bastion, 1 960) bat 6 Conscrits et
2 Bunkers (1 090) avec 70 % ; 3 Bastions battent 4 Bunkers (78 %) ; 4
Tourelles battent 3 Ours (30 %) et 20 Conscrits (45 %) ; 4 Bunkers battent
12 Opérateurs (84 %). Super-armes après (graines 3 et 4, même groupe espacé
de 70 px) : 16 Conscrits, Essaim 1 148 et 822, Marteau 1 109 et 1 195 ;
9 Ours, Essaim 1 665 et 1 549, Marteau 2 395 et 1 468.

Ultra contre Difficile, Val des Brunelles, graines 1 et 2, Ultra à gauche
puis à droite (`duelUltra`, 25 min au plus) : **après**, Ultra Halden 4 sur
4 (1 031, 639, 975, 457 s), Ultra Karsk 3 sur 4 (perdu en 552 s à gauche
avec la graine 1) ; **avant** (mêmes parties, valeurs d'origine remises dans
la console, ancien plan pour l'adversaire Halden Difficile), Ultra Halden 3
sur 4 (1 287, 843, 903 s ; perdu en 804 s à droite avec la graine 2), Ultra
Karsk 4 sur 4. Huit parties par mesure : l'écart s'est inversé sans qu'on
puisse en conclure davantage. Contrôle d'absence de triche sur les 8 parties
d'après : écarts inexpliqués 0, unités sans commande 0, 1 crédit par unité
de minerai pour Ultra.

Missions : les 8 missions tournent une minute (`demarrerMission();
simuler(60)`, page rechargée entre chaque) sans erreur. Rien n'a été laissé
dans le stockage du navigateur.

**Limites.**

- La cible n'est pas atteinte : 20 % de victoires pour Halden à niveau égal.
  La cause restante est la conduite de l'ordinateur (vagues au nombre
  d'unités, armée serrée qui attend au rassemblement, défense), pas les
  valeurs : la corriger touche les deux camps et la logique commune de
  l'ordinateur, à décider par le propriétaire.
- Les duels d'unités penchent désormais vers Halden (sauf les bazookas, et
  les tireurs avec aura) : un joueur humain avec Halden est sans doute plus
  fort qu'avant. Aucun duel entre unités comparables ne finit à plus de
  48 % des PV restants, mais l'infanterie de base avec aura atteint 61 %
  quand Karsk attaque.
- Les missions utilisent les mêmes unités : l'Essaim (mission `karsk-4`) et
  les Opérateurs, Javelots et Bastions de Halden sont plus forts. Seule
  l'absence d'erreur a été vérifiée, pas la difficulté des missions.
- Six parties par carte et par niveau : un écart de une ou deux victoires
  n'est pas significatif.
- Les descriptions des unités changées ne citent pas de chiffres et restent
  justes ; celles des auras sont inchangées (le ravitaillement est revenu à
  sa valeur d'origine).

### Barre de construction

En bas à droite, toujours visible en jeu : quatre onglets (Bâtiments,
Infanterie, Véhicules, Aviation ; touches F1 à F4). Un clic sur un bâtiment
lance son placement, et l'ouvrier libre le plus proche le construit. Un clic
sur une unité la met en file dans le bâtiment le moins chargé ; un clic droit
la retire.

Refaite le 13 novembre 2026 (l'aéroport était coupé à droite) : grille de
quatre colonnes sur deux rangées, huit boutons au plus par onglet, sans
défilement de 1280 à 1920 px de large (le plus chargé, Bâtiments de Halden,
en compte sept). Chaque bouton montre l'image du modèle 3D (`r3d-vignettes.js`
; un pictogramme neutre en attendant), le nom, le prix, la file et
l'avancement. Au survol, une infobulle donne l'image, le nom, le prix, la
durée, le bâtiment requis, les points de vie, la portée, les cibles (sol, air)
et la description ; grisé, elle donne aussi la raison. La fiche de la
sélection (en bas à gauche) montre la même image. Les descriptions ont été
réécrites pour un débutant : rôle, forces, faiblesses, particularité.
Vérifié par capture dans les deux camps à 1280 × 720 et 1920 × 1080.

### Défilement au bord

Quand le curseur touche un bord de la fenêtre (15 px), la vue se déplace dans
cette direction, diagonales comprises, à une vitesse proportionnelle au zoom
(la même que les flèches du clavier, qui restent actives). Pas de défilement
pendant une pause, un dialogue, une cinématique, quand la fenêtre n'a pas le
focus ou quand le curseur l'a quittée. Sur la barre du haut, le panneau du
bas et la minicarte, il ne se déclenche que dans les 3 derniers pixels du bord :
sans cela, ces bandes couvrant tout le haut et tout le bas, on ne pourrait
jamais défiler vers le haut ou le bas à la souris (choix à valider en jeu).
Option « Défilement au bord » dans les réglages du menu, activée par défaut,
mémorisée dans le navigateur.

### Économie

Les ressources sont des champs de minerai (cristaux de sel et de lithium).
Des collecteurs, produits au quartier général ou dans un dépôt, font seuls la
navette entre le champ et le dépôt ou le QG le plus proche. Chaque camp en
reçoit deux au départ. Les ouvriers ne récoltent plus : ils construisent et
réparent. Les deux camps peuvent construire un dépôt.

### Infanterie

| Rôle | Halden | Karsk | Emploi |
|---|---|---|---|
| Mitraillette | Opérateur | Conscrit | Polyvalent, tire aussi en l'air |
| Bazooka | Javelot | Grenadier | Chars, bâtiments, drones ; faible contre l'infanterie |
| Sniper | Traqueur | Guetteur | Très longue portée, un tir par fantassin ; inutile contre les blindés |

Bazookas et snipers n'existent qu'en escarmouche, comme l'aviation.

### Aviation

L'aéroport (4 × 4 cases, après l'usine) accueille 3 avions au plus.

- **F-15** : chasseur, le plus rapide, fait pour abattre ce qui vole.
- **F-35** : furtif, bombe guidée contre bâtiments et blindés, fragile.
- **Rafale** : polyvalent.

Un avion ne fait pas de surplace : il tourne en attente, attaque par passes,
puis rentre se réarmer ou se réparer. Parades : la Sentinelle pour Karsk, le
Rempart pour Halden (depuis le 13 novembre 2026 ; le Lynx a perdu son bonus
antiaérien et redevient un blindé léger qui tire en l'air sans plus), et la
batterie mixte pour les deux camps. L'aviation n'existe qu'en escarmouche.

### Nouveautés du 13 novembre 2026 (escarmouche seulement)

Toutes interdites par défaut en mission, comme l'aviation : les 8 missions ne
changent pas.

| Unité | Camp | Prix / durée | PV | Arme | Rôle |
|---|---|---|---|---|---|
| Rempart (usine) | Halden | 300 / 14 s | 320 | DCA, 28 dégâts toutes les 0,45 s, portée 330 | Abat ce qui vole, vaisseau-mère compris ; jamais au sol |
| Frelon (aéroport) | Halden | 450 / 18 s | 450 | Mitrailleuse 14 / 0,25 s, portée 230 | Hélicoptère contre infanterie et blindés légers |
| Busard (aéroport) | Halden | 600 / 22 s | 620 | Missiles 70 / 2,2 s, portée 290 | Hélicoptère contre chars et bâtiments |
| Taon (aéroport) | Karsk | 380 / 16 s | 480 | Mitrailleuse 12 / 0,25 s, portée 220 | Comme le Frelon, moins cher |
| Vautour (aéroport) | Karsk | 520 / 20 s | 680 | Missiles 62 / 2,2 s, portée 280 | Comme le Busard, plus blindé |
| Mécano (caserne) | Halden | 120 / 9 s | 80 | aucune | Soigne l'infanterie (14 PV/s), répare les bâtiments (12 PV/s) |
| Atelier mobile (usine) | Halden | 350 / 15 s | 380 | aucune | Répare véhicules et hélicoptères (28 PV/s), bâtiments (18 PV/s) |
| Infirmier (caserne) | Karsk | 90 / 8 s | 80 | aucune | Comme le Mécano (12 et 10 PV/s) |
| Dépanneuse (usine) | Karsk | 300 / 14 s | 420 | aucune | Comme l'Atelier (24 et 15 PV/s) |

- **Hélicoptères** : surplace, vol bas, ni piste ni réarmement ; quatre au plus
  par aéroport, en plus des trois places d'avions. Ils ne tirent pas en l'air
  et n'atteignent pas le vaisseau-mère. Vulnérables à la DCA, à la batterie,
  aux chasseurs, et un peu aux mitraillettes et bazookas.
- **Réparateurs** : sans arme. Sans ordre, ils soignent seuls les alliés
  blessés à moins de 320 px de leur point de repos, puis y reviennent ; clic
  droit sur un allié pour le soigner. Le fantassin ne soigne que
  l'infanterie ; le véhicule les véhicules et les hélicoptères. Tous deux
  réparent les bâtiments.
- **Batterie mixte** (après l'usine, 550, 22 s, 1 100 PV, portée 300) :
  canon de 26 dégâts par seconde au sol, lance-missiles de 34 dégâts toutes
  les 0,7 s en l'air ; atteint le vaisseau-mère.
- **Ordinateur** : une DCA par tranche de deux appareils adverses (quatre au
  plus), deux réparateurs fantassins et des véhicules de dépannage qui suivent
  l'armée, un à trois hélicoptères d'appui selon la difficulté ; il bâtit sa
  batterie juste après l'aéroport quand l'adversaire a un aéroport ou des
  appareils, sinon en fin de plan.

**Valeurs changées le 13 novembre 2026** (relevées dans `jeu.js`, où chaque
changement est commenté ; ces réglages ont été faits en parallèle des
corrections d'Ultra, par une autre passe de travail) :

- **DCA** (arme `aa`) : efficacité contre les avions 1,0 → 0,33 (trois
  avions tombaient sans infliger de dégât devant la DCA à budget égal) ;
  contre les hélicoptères 1,35 → 0,55. La batterie mixte garde son ancien
  effet sur les hélicoptères grâce à un bonus propre (`bonusHelico` 2,4,
  soit 2,4 × 0,55 ≈ 1,35 en dégâts).
- **Hélicoptères** : PV et portées relevés (tableau ci-dessus) ; avant :
  Frelon 380 PV / portée 210, Busard 420 / 260, Taon 420 / 200,
  Vautour 480 / 250. Les lance-missiles restent sous la portée de la
  batterie (300).
- **F-35** : 240 → 320 PV (abattu par la DCA avant son premier largage).
- **Bombe du Rafale** : 220 dégâts (240 à l'origine, 170 quand le Lynx était
  la parade antiaérienne de Halden, 220 depuis que le Rempart l'est).
- **Bazookas contre le Lynx** : le Lynx a perdu son bonus antiaérien ;
  l'arme des bazookas (`roquetteAT`) vaut 1,8 contre les blindés légers.
  L'ancienne valeur de cette case n'est pas notée dans le code : je ne peux
  pas la donner avec certitude.

Duels chiffrés du 13 novembre 2026, **avant** le second réglage des
hélicoptères et de la DCA ci-dessus (3 hélicoptères contre…) :

| Contre | Frelon | Busard | Taon | Vautour |
|---|---|---|---|---|
| 2 DCA | perdu en 12 s | gagné en 11 s, 1 survivant | perdu en 12 s | gagné en 11 s, 1 survivant |
| 2 batteries | perdu en 10 s | perdu en 19 s | perdu en 11 s | perdu en 20 s |
| 6 mitraillettes | gagné en 5 s, sans perte | gagné en 21 s, 1 perte | gagné en 5 s | gagné en 19 s |
| 2 chars | gagné en 70 s | gagné en 13 s | gagné en 110 s | gagné en 20 s |

Les chars ne tirant pas en l'air, ils perdent toujours contre des
hélicoptères : seule la durée compte. Réparation d'un char à 30 % : 19 s pour
l'Atelier (Bastion), 30 s pour la Dépanneuse (Ours) ; un fantassin à 30 % est
soigné en 6,5 s ; une caserne à 30 % par un Mécano en 66 s.

### Campagnes

« Le contrat de Varenne » (Halden) et « La marche du Nord » (Karsk) : quatre
missions chacune, la même guerre vue des deux camps, sur huit cartes propres.
Briefing, objectifs principaux et secondaires, radio, débriefing ; la
progression est mémorisée dans le navigateur.

### Mode Surprises

Case à cocher de l'escarmouche. Entre la 4e et la 7e minute, le ciel
s'assombrit, puis une cinématique montre l'arrivée d'un vaisseau colossal. Le
jeu propose alors une alliance avec l'adversaire ; refusée, elle reste
proposable depuis la barre du haut. Le vaisseau a un bouclier, un rayon
annoncé par un cercle au sol, une défense rapprochée, et il largue des dards
(chasseurs) et des rôdeurs (marcheurs). Il ne récupère ni bouclier ni points
de vie, et il vise les deux bases tour à tour. Avec l'alliance, la victoire
est commune quand il tombe ; sans elle, il faut aussi détruire la base
adverse.

À la demande du propriétaire, qui le trouvait trop fort, le vaisseau a été
nettement affaibli le 12 novembre 2026 : 7 000 points de vie et 2 000 de
bouclier en difficulté Normale, contre 25 000 et 6 000 avant.

### Galeries de tir (18 novembre 2026, `?v=34`, escarmouche solo seulement)

Demande du propriétaire : un abri fixe d'où sortent un ou deux lanceurs de
missiles, qui tirent n'importe où sur la carte puis rentrent ; on ne peut le
détruire que pendant qu'il tire. Option C retenue : une version par camp.

| | Halden : Galerie Aiguille (`aiguille`) | Karsk : Terrier des Brisants (`terrier`) |
|---|---|---|
| Lanceurs | 1 | 2 |
| Prix, chantier, PV | 1 200, 40 s, 1 500 | 1 000, 45 s, 1 900 |
| Missile : prix, fabrication | 400, 120 s | 220 pièce, 60 s pièce |
| Missile : dégâts, rayon | 600, rayon 70 | 330 chacun, rayon 95, dispersion jusqu'à 45 |

- **Activation** : case « Galeries de tir » de l'écran d'escarmouche, décochée
  par défaut (`?galeries=1` la coche). Décochée, rien ne change : le bâtiment
  n'existe dans aucune barre et les empreintes de référence du solo sont
  identiques. Jamais en mission, jamais en ligne avant `?v=44` (depuis : au choix de l'hôte, voir « Galeries
  de tir et défense antimissile en ligne »), ni dans la
  vitrine `?demo`. Une seule galerie par camp, après l'usine.
- **Fabrication** : bouton « Fabriquer un missile » de la fiche de la galerie ;
  payé à la commande, un missile à la fois, autant que de lanceurs ; elle
  n'avance que galerie fermée.
- **Tir** : bouton « Tirer », visée comme un pouvoir (clic sur la vue ou sur la
  minicarte). Cycle de 16 s, le même pour les deux camps : rideaux ouverts à
  3 s, lanceurs sortis à 6 s, missiles dressés à 8 s, départs à 8 s et 8,6 s,
  vol de 5 s quelle que soit la distance, lanceurs rentrés à 13,5 s, fermée à
  16 s. Les adversaires sont prévenus à l'ouverture (message, touche Espace,
  marque sur la minicarte), puis voient le point d'impact marqué au sol au
  départ du missile.
- **Intouchable fermée** : hors de ces 16 s (et hors chantier), aucun tir,
  aucune explosion de zone, aucun projectile ne l'entame, et rien ne la vise.
  Règle jugée au moment de l'impact. Elle n'est jamais réparée : les dégâts
  s'accumulent d'une ouverture à l'autre.
- **Garde-fous d'équilibre** : arme propre `missileGalerie`, demi-dégâts sur
  les véhicules légers (une salve ne tue pas un collecteur) ; aucune récompense
  en points de commandement pour ses destructions ; un camp réduit à sa galerie
  est éliminé et elle s'effondre (sinon il serait impossible à éliminer).
- **Ordinateur** (lot 2, 19 novembre 2026, `?v=35`, option cochée seulement) :
  Normale, Difficile et Ultra construisent leur galerie juste après l'aéroport
  (Facile jamais), fabriquent leurs missiles et tirent sur la zone adverse de
  plus grande valeur, bâtiments d'abord, sauf si des ennemis valant plus de 500
  sont à moins de 600 px de leur galerie. Riposte quand une galerie adverse
  s'ouvre : le petit pouvoir à cible dès Normale (la Frappe de Halden), la
  super-arme et un contre-tir de sa propre galerie pour Difficile et Ultra ;
  un pouvoir ne part que s'il tombe avant la fermeture. Difficile esquive le
  marqueur d'impact, comme Ultra. Sans triche : mêmes fonctions, mêmes prix et
  mêmes empêchements que le joueur ; il ne lit jamais le point visé par une
  galerie adverse. Seuils par niveau dans `IA_GALERIE` (`jeu.js`).
  Vérifié : deux étapes d'écriture puis deux relecteurs indépendants, aucun
  défaut bloquant ; option décochée, empreintes identiques (`7d442efb`,
  `8e338d28`, `6053f9be`) ; `testerGaleries()` 58 sur 58,
  `testerGaleries('parties')` 15 sur 15 ; environ 45 parties d'ordinateurs
  sans erreur, contrôle anti-triche à 0. **Réglages encore à faire** (constats
  des relecteurs) : mise au plan dès l'aéroport, la galerie fait mettre son
  prix de côté vers 6 minutes, au détriment des unités (une partie presque
  gagnée peut ne plus se terminer) ; Normale Halden en construit rarement ;
  Ultra gagne souvent avant d'avoir tiré ; la Frappe de riposte rend la galerie
  de Karsk coûteuse à ouvrir face à Halden ; la galerie de l'ordinateur est
  toujours posée au même endroit, près du bord de la carte. Écarts au cahier
  des charges choisis par les agents, à valider : galerie juste après
  l'aéroport (et non en fin de plan), l'attente du premier avion ne la bloque
  plus (ni la batterie qui la précède), le missile passe avant le prochain
  bâtiment, le petit pouvoir de riposte part même quand il garde ses points
  pour la super-arme.
- **Réglage de l'ordinateur** (lot 3, 19 novembre 2026, `?v=36`, option cochée
  seulement) : Normale et Difficile mettent le prix de la galerie de côté peu à
  peu (6 par seconde) une fois l'aéroport bâti, sans arrêter de produire, et
  pas quand ils sont en difficulté (armée sous 0,8 fois la plus forte armée
  adverse, ou ennemi près de la base depuis moins de 45 s) ; Ultra ne met plus
  la galerie à son plan quand son armée est en retard ; l'exception « attente
  du premier avion » ne profite plus qu'à la galerie (elle laissait passer
  batterie, caserne, usine : 19 parties sur 20) ; la galerie se pose dans la
  base, à au moins 3 cases du bord, 2 cases libres autour, sur une case tirée
  au hasard parmi les 4 meilleures. Objectifs fixés avant de régler, mesurés
  par `serieGaleries` (`verif-missions-moteur.js` : 9 affrontements, 90 parties
  de 900 s, chaque graine jouée option décochée puis cochée) et remesurés par
  un relecteur indépendant sur les graines 101 à 110. **Atteints** : emplacement
  (aucune galerie près du bord, contre toutes avant), aucune triche, réserves
  jamais négatives, temps de calcul inchangé. **Non atteints** : « ne pas
  affaiblir l'ordinateur » (77 % des parties se terminent encore, but 90 % ;
  75 % au même vainqueur, but 80 % ; durée médiane +5 %, dans le but de 15 % ;
  en `?v=35`, sur d'autres graines : 66 %, 66 % et +30 %) et « usage réel »
  (Normale bâtit une galerie dans 37 % des parties longues et tire dans 15 %,
  Difficile 35 % et 22 % ; buts 60 % et 50 % ; Halden est le plus bas). Les
  deux objectifs se contredisent : priorité donnée au premier. Cause repérée
  par le relecteur, pas encore corrigée : la galerie n'est bâtie que lorsque
  le compteur d'épargne atteint son prix, alors que les réserves suffisent
  souvent bien avant ; et l'épargne n'est jamais remise à zéro. Règle d'or
  vérifiée par deux relecteurs : `7d442efb`, `8e338d28`, `6053f9be` ;
  `testerGaleries()` 59 sur 59, `testerGaleries('parties')` 15 sur 15.
- **Code** : `jeu.js` (tables `BATIMENTS.aiguille` / `terrier`, `CYCLE_GALERIE`,
  `galeriesActives`, `galerieFermee`, `majGalerie`, ordres `fabriquerMissile` et
  `tirGalerie`, restés locaux), `r3d-batiments.js` (bloc « GALERIES DE TIR » :
  modèle par camp, réduit de 10 %, animation pilotée par `b.galT` et `b.galN`),
  `r3d-effets.js` (missile en cloche depuis le lanceur),
  `verif-missions-moteur.js` (`testerGaleries()`).
- **Chiffres** : points de départ, pas encore réglés par des parties. L'option C
  d'origine (un tir toutes les 72 s) a été jugée beaucoup trop forte par les
  relecteurs : une super-arme ne revient en pratique que toutes les 450 s (10
  points à 1 point par 45 s). La fabrication a donc été allongée (un tir
  complet toutes les 136 s au plus vite).
- **Vérifié le 18 novembre 2026** (volet du navigateur masqué, simulation
  avancée à la main) : quatre étapes de développement puis cinq relecteurs
  indépendants en lecture seule (règle « intouchable » et abus, solo inchangé,
  multijoueur intact, interface, rendu) : aucun défaut bloquant ; leurs
  constats importants (description trop longue qui cachait la ligne d'état,
  clic droit sur une galerie fermée qui laissait les unités sur place) sont
  corrigés. `avecGraine(7, () => testerGaleries())` : 51 verdicts sur 51, plus
  trois parties d'ordinateurs sans galerie fermée visée ni touchée. Vraie
  partie d'essai pour les deux camps : 597 points de dégâts sur le QG adverse
  pour l'Aiguille, 648 pour une salve de Brisants. Règle d'or, pages neuves,
  option décochée : duel `7d442efb`, mission `halden-1` `6053f9be` (victoire à
  549 s), `karsk-4` `b81d2921` ; partie à quatre camps `8e338d28`, identique
  à la référence v24 par le même appel :
  `avecGraine(12, () => { partieOrdinateurs([{id:'J',faction:'halden',equipe:'A',niveau:'ultra'},{id:'I',faction:'karsk',equipe:'B',niveau:'difficile'},{id:'K',faction:'halden',equipe:'C',niveau:'facile'},{id:'L',faction:'karsk',equipe:'D',niveau:'normal'}], 480); return empreinteEtat(); })`
  (l'ancienne valeur `22f9e99a` venait d'une composition qui n'a pas été
  notée : elle n'est pas recalculable). `reseau.js` n'est pas modifié.
- **Non vérifié** : le jeu à la souris ; l'image du bouton de construction
  (elle ne se fabrique pas quand le volet est masqué) ; l'allure de nuit et
  dans la brume.
- **Limites connues** : l'ordinateur peut gaspiller un pouvoir sur une galerie
  ouverte qui se referme avant l'impact ; l'effondrement d'une galerie à
  l'élimination de son camp compte comme une destruction dans les statistiques
  de fin ; les missiles en vol portent la couleur d'origine de leur faction
  (bleu ou rouge), pas celle du camp dans une partie à 3 ou 4 camps ; la visée
  d'une galerie s'annule si l'on sélectionne autre chose.
- **Outils de travail** (non publiés) : `travaux/galerie/` — cahier des
  charges, étude préalable, page d'aperçu `apercu.html` et son serveur
  (`serveur_apercu.py`, port 8768 : enregistre des images du rendu).

### Défense antimissile, lot A (20 novembre 2026, `?v=37`, escarmouche solo, case « Galeries de tir »)
Idée du propriétaire (19 novembre 2026) ; visuels validés par lui le même jour
(`travaux/galerie/images/defense-planche-*.jpg`, `maquette-defense.html`).
Règles complètes : `travaux/galerie/CAHIER-DES-CHARGES.md`, § 11.
- **Batterie Parasol** (600 réserves, 25 s, après l'usine, une par camp) : peut
  abattre en vol un missile de galerie qui vise sa zone (rayon de 14 cases,
  cercle en pointillés). Munitions à fabriquer d'avance dans sa fiche
  (120 réserves, 30 s, 4 au plus) ; une munition par tir, réussi ou non.
- **Radar de veille** (250 réserves, 14 s, trois au plus) : chances
  d'interception 25 % sans radar, puis 42, 58 et 75 %.
- **Fenêtre d'interception** (en haut à droite) : dès l'ordre de tir adverse,
  9,5 s avant le départ ; « Intercepter (I) », « Laisser passer (L) », puis
  « Annuler (L) ». Sans réponse, le missile passe. Le résultat s'affiche au
  même endroit, avec un petit écran radar, vers la 3e seconde du vol.
- **Ordinateur** (Normale et au-dessus, sans triche) : il bâtit sa propre
  galerie d'abord, puis batterie, radars (1, 2 ou 3 selon le niveau) et
  munitions dès qu'un adversaire a une galerie ; tout de suite s'il a déjà
  subi un tir. Il autorise l'interception quand il a une munition.
- **Corrections du 20 novembre 2026** (constats de trois relecteurs,
  `travaux/galerie/etude/controle-lot-a.txt`) : deux galeries adverses à la
  suite donnent une seule fenêtre qui dit « 2 galeries » et dont la réponse
  vaut pour toutes ; le caisson reste levé entre les deux tirs d'une salve ;
  entre alliés, le second défenseur ne tire qu'à la rencontre manquée du
  premier (son intercepteur ne trahit plus l'issue) ; l'ordinateur ne rebâtit
  plus sans fin un radar détruit (60 s d'attente, autre place, deux
  reconstructions au plus) ; il bâtit sa galerie avant sa défense ; petits
  textes (zone en cases, paliers des radars, phrase après l'impact). Puis un
  relecteur indépendant, en lecture seule, sur ces corrections : rien de
  bloquant, règle d'or confirmée, quatre constats corrigés (avec le pas de
  temps variable du jeu réel, l'allié ne tirait qu'une fois sur deux : essai
  à pas irrégulier ajouté ; accord de l'allié relu à son tour ; galerie de
  l'ordinateur détruite ; fiche de résultat effacée trop tôt). Ces quatre
  dernières corrections n'ont pas été relues par un tiers, seulement
  rejouées par les essais.
- **Vérifié le 20 novembre 2026** (volet masqué, simulation) : case décochée,
  pages neuves, premier appel : partie à quatre camps `8e338d28` (appel exact
  plus haut) et duel `7d442efb` par
  `avecGraine(4242, () => { partieOrdinateurs([{id:'J',faction:'halden',equipe:'A',niveau:'difficile'},{id:'I',faction:'karsk',equipe:'B',niveau:'normal'}], 300); return empreinteEtat(); })` ;
  `testerDefense()` 47 sur 47, `testerDefense('parties')` 6 sur 6,
  `avecGraine(7, () => testerGaleries())` 59 sur 59,
  `testerGaleries('parties')` 15 sur 15 (la 3e partie se joue de nouveau avec
  la défense de l'ordinateur, graine 24) ; console sans erreur. Vraie partie
  d'escarmouche lancée par l'écran : batterie, trois radars, deux munitions
  par les vrais ordres, salve adverse de deux missiles, clic sur
  « Intercepter » : deux missiles abattus, QG intact (réserves gonflées et
  assaut de l'ordinateur retenu pour l'essai ; au premier essai, son armée
  avait rasé la batterie avant le départ).
- **Non vérifié** : le jeu à la souris ; les missions `halden-1` et `karsk-4`
  n'ont pas été rejouées après les corrections (elles l'avaient été la veille,
  aucune galerie n'y existe) ; l'allure des deux intercepteurs d'une salve vue
  de près.
- **Choix faits sans le propriétaire, à valider** : fenêtre complète plutôt
  que ligne compacte ; sans réponse, le missile passe ; « Laisser passer » est
  définitif pour le cycle ; une réponse vaut pour toutes les galeries
  ouvertes ; une munition par missile ; touches I et L ; noms « Batterie
  Parasol » et « Radar de veille » ; une batterie par camp ; radars sans
  portée ; chiffres ci-dessus ; cycle de la galerie porté de 16 à 17,5 s ;
  l'ordinateur bâtit sa galerie avant sa défense ; la fenêtre reste affichée
  pendant un dialogue du mode Surprises ; une batterie finie pendant
  l'ouverture d'une galerie ne reçoit pas de proposition pour ce cycle.
- **Limites connues** : entre alliés, l'intercepteur du second défenseur
  n'a que 1,5 s de vol (il apparaît au bout de sa course pendant que le
  caisson se lève encore), et la rencontre a lieu environ 0,5 s avant
  l'impact ; un ordinateur sans galerie qui subit un tir en
  fin de partie n'a pas toujours le temps de bâtir sa batterie (relevé :
  NH-NK graines 7 et 8, DH-DK 22) ; Ultra n'est couvert par aucune partie
  d'essai de la défense.
- **Lot B, pas commencé** : missile lourd dans la même galerie, Batterie
  Zénith (haute altitude), écran radar d'altitude. Modèles prêts dans
  `travaux/galerie/r3d-batiments-d.js`.

### Réglages de l'escarmouche : réserves de départ, charge des collecteurs (20 novembre 2026, `?v=38`)
Demandes du propriétaire. Deux listes sur l'écran d'escarmouche, sous
« Galeries de tir » ; aucune mémorisation dans le navigateur, gardées d'une
carte à l'autre par l'adresse (`?reserves=`, `?collecte=100`).
- **Réserves de départ** : 0 à 2 400 par paliers de 200, puis 2 500 (qui
  n'est pas un multiple de 200) ; 1 000 par défaut, comme avant. La même
  somme pour tous les camps, ordinateurs compris. Les missions gardent leurs
  propres réserves. En ligne, le choix de l'hôte s'applique (même fonction de
  lancement) : non essayé.
- **Charge des collecteurs** : 50 (habituel) ou 100 par voyage. À 100, le
  chargement par seconde double aussi (25 au lieu de 12,5) : la navette garde
  son rythme, le revenu de tous les camps double. Escarmouche solo
  seulement (en ligne aussi depuis le 29 novembre 2026, `?v=53`, au choix de l'hôte) : campagnes et, jusqu'à la version 52, parties en ligne restent à 50 (décision du
  propriétaire pour les campagnes ; choix fait sans lui pour le jeu en ligne).
- **Mesuré à 100** (duels d'ordinateurs, 900 s, 42 parties) : Difficile bat
  Normale en 4 à 7 minutes au lieu de 10 à 15 ; les galeries sont rarement
  utilisées (16 duels Difficile contre Difficile : Halden n'en bâtit aucune ;
  14 parties Ultra contre Difficile : aucun tir). L'ordinateur n'est réglé
  que pour 50 ; à 100, les parties d'essai ne sont pas jouées.
- **Vérifié** (volet masqué, simulation) : à 50, pages neuves, duel
  `7d442efb` et quatre camps `8e338d28`, `testerDefense()` 47 sur 47 et
  6 sur 6 en parties, `testerGaleries()` 59 sur 59 et 15 sur 15 en parties ;
  parties lancées à 0, 600, 1 400 et 2 500 de réserves ; à 100, charge et
  chargement doublés dans la partie, puis retour à 50 ; lancement d'hôte et
  mission `halden-1` avec `?collecte=100&reserves=2500` dans l'adresse :
  collecteurs à 50, réserves de la mission ; console sans erreur.
- **Non vérifié** : à la souris ; en ligne entre deux postes ; une partie
  entière jouée à 100 par un humain.
- **Code** : `jeu.js`, `RESERVES_DEPART_CHOIX`, `reservesDepart`,
  `chargeCollecteurs`, `appliquerChargeCollecteurs` (appelée au lancement de
  chaque partie : escarmouche, mission, invité), `initInterfaceReserves`.

### Nom du jeu (20 novembre 2026, `?v=39`)
Le propriétaire a renommé le jeu « Ordre and Command : IA RISE » (il
s'appelait « Front de Sel »). Sa première idée, « Conquer and Command IA
RISE », a été écartée : c'était le nom d'une série existante, mots inversés.
- **Changé** : titre de l'onglet, titre du menu (sur deux lignes), bandeau en
  partie (« ORDRE AND COMMAND », faute de place), phrase d'erreur de
  chargement, page d'entrée `index.html`, titre de l'onglet d'une partie
  hébergée, titre du `README.md`.
- **Gardé sous l'ancien nom, exprès** : l'adresse de la page et le dépôt
  (`front-de-sel`), le fichier `front-de-sel.html`, les clés de mémoire du
  navigateur (`frontDeSel.*` : progression des campagnes, réglages, siège en
  ligne), le sel des salons en ligne (`reseau.js`), les titres des morceaux
  de musique, les commentaires du code et ces notes. Les changer casserait
  les liens partagés, la progression enregistrée et la compatibilité des
  parties en ligne.
- **Vérifié** : menu affiché (le titre tient dans la boîte), duel de
  référence `7d442efb` inchangé, console sans erreur. Non vérifié : à la
  souris ; le bandeau en partie sur un écran large.

### Galeries de tir et défense antimissile en ligne (20 novembre 2026, `?v=44`)
Demande du propriétaire : jouer en multijoueur les galeries de tir, la Batterie
Parasol et les radars de veille, jusque-là réservés au jeu contre l'ordinateur.
Cahier des charges : `travaux/multijoueur/CAHIER-GALERIES-EN-LIGNE.md`. Rien du
« lot B » (missile lourd, Batterie Zénith), qui n'est pas développé.
- **Réglage** : case « Galeries de tir » sur l'écran du salon de l'hôte,
  décochée par défaut (`?galeries=1` la pré-coche). Le choix part avec les
  données de lancement ; il vaut pour tous les camps, ordinateurs compris.
  L'invité ne le voit qu'au début de la partie (message à l'écran), pas dans
  le salon. Décochée : la partie en ligne se déroule comme en version 43.
- **Comment** : l'hôte simule tout, comme avant. Les instantanés portent en
  plus l'état des galeries (stock, fabrication, heure de l'ordre de tir) et des
  batteries (munitions, fabrication, heure du dernier tir) ; les missiles,
  marqueurs d'impact et intercepteurs passent par les effets ; les quatre
  ordres (`fabriquerMissile`, `tirGalerie`, `fabriquerMunition`,
  `repondreInterception`) sont envoyés par l'invité et validés par l'hôte
  (bâtiment du bon camp, réserves, stock) ; l'état de la fenêtre
  d'interception d'un joueur distant lui arrive par un message fiable
  (`interception`).
- **Fenêtre d'interception chez l'invité** : son affichage a 0,15 s de retard
  et sa réponse met un aller jusqu'à l'hôte. Son décompte est donc raccourci de
  0,35 s : à zéro, il est trop tard pour être sûr. Une réponse « Intercepter »
  arrivée après le départ est refusée et l'hôte le dit (« Réponse arrivée trop
  tard : le missile était déjà parti. »).
- **Versions** : le numéro de protocole reste 2 (il nomme les sujets du
  serveur). Deux joueurs de versions différentes restent séparés par le
  contrôle de version existant (`?v=` comparé strictement à l'arrivée : « Votre
  version du jeu diffère de celle de l'hôte »). Le format des instantanés a
  changé : une version 43 ne peut pas jouer avec une version 44, et ne le
  tente pas.
- **Vérifié** (volet masqué, sans souris). Par l'orchestrateur : pages neuves,
  duel `7d442efb`, quatre camps `d9afd39c` ; `testerDefenseEnLigne()` 16 sur 16
  et `testerGaleriesEnLigne()` 15 sur 15 (hôte et invité dans la même page, mode
  `?echo&galeries=1`, réseau simulé), rejoués après les corrections de la
  relecture. Par l'agent qui a écrit le code (rapports dans le dossier de notes
  de la session) : `avecGraine(7, () => testerGaleries())` 59 sur 59,
  `testerDefense()` 47 sur 47 ; `essai-codec.html?essai=tout` 95 sur 96 (le
  seul échec est une mesure de durée du sceau, 0,36 ms pour 0,25 exigé, page
  chargée en même temps que d'autres ; relancée seule, 13 sur 13 ; ce code
  n'est pas touché) ; vrai salon HiveMQ à deux onglets, case cochée : les deux
  camps bâtissent galerie, batterie et trois radars par leurs ordres,
  fabriquent, tirent et interceptent dans les deux sens, mêmes états des deux
  côtés, consoles sans erreur (chantiers et fabrications raccourcis à la main
  chez l'hôte) ; salon case décochée : ni galerie ni batterie dans les barres,
  les quatre ordres refusés. Puis un relecteur indépendant en lecture seule :
  rien de bloquant ; trois constats corrigés (l'effacement d'un missile abattu
  choisit maintenant le bon camp ; « trop tard » n'est plus dit pour un
  « Laisser passer » ; nombre de missiles reçu borné au nombre de lanceurs).
  Le vrai salon n'a pas été rejoué après ces trois corrections.
- **Non vérifié** : entre deux ordinateurs ; à la souris ; l'allure du missile
  et de l'intercepteur à l'écran d'un invité ; le retour d'un invité (page
  rechargée) au milieu d'une proposition d'interception ; un camp d'invité
  confié à l'ordinateur pendant une proposition (relu dans le code seulement) ;
  une longue partie (poids des messages `interception` dans la mémoire de
  rattrapage, non mesuré).
- **Limites acceptées** (toutes liées à L1, messages non chiffrés) : le stock
  et la fabrication des galeries et des batteries adverses voyagent dans les
  instantanés ; l'issue d'une interception voyage dès le tir de l'intercepteur
  (le rendu en a besoin), soit environ 3 s avant d'être affichée ; la réponse
  d'un défenseur est diffusée à tous. Un navigateur modifié pourrait les lire ;
  le jeu normal ne les montre pas. Le point visé par une galerie, lui, n'est
  jamais transmis avant le départ du missile.
- **Restes connus** : si l'hôte refuse une réponse sans que rien ne change chez
  lui, la fenêtre de l'invité peut garder « interception ordonnée » jusqu'à sa
  fermeture (le message « trop tard » arrive quand même) ; avec deux galeries
  ouvertes, « trop tard » peut être dit deux fois ; la case du salon garde sa
  dernière valeur tant que la page n'est pas rechargée.
- **Choix faits sans le propriétaire, à valider** : case décochée par défaut ;
  l'invité n'est prévenu qu'au lancement ; marge de 0,35 s ; la charge des
  collecteurs à 100 reste réservée au jeu contre l'ordinateur (plus depuis le
  29 novembre 2026, `?v=53` : au choix de l'hôte dans le salon). (Le changement
  de difficulté en cours de partie, d'abord réservé au solo, est possible
  pour l'hôte depuis le 21 novembre 2026 : décision du propriétaire, voir
  « Choix faits sans le propriétaire, à valider », `?v=42`.)
- **Trouvé en passant, pas corrigé** : `testerGaleries('parties')` donne 11 sur
  15 et `testerDefense('parties')` 3 sur 6, sur la version 43 d'origine comme
  sur celle-ci (relevé par l'agent). Ces parties d'essai n'ont sans doute pas
  été rejouées depuis le passage des missiles à 1 200 de dégâts (`?v=40`) :
  leurs graines sont à rechoisir.
- **Code** : `jeu.js` (`galeriesEnLigne`, `galeriesActives`, section 11 ter :
  `tablesReseau`, `effetVersReseau`, `fabriquerInstantane`, `galerieRecue`,
  `batterieRecue`, `interceptionPourReseau`, `interceptionRecue`,
  `majGaleriesInvite`, `envoyerOrdreInvite`), `reseau.js` (extension du
  bâtiment dans le codec, format en commentaire au-dessus de `qBatiment` ;
  quatre codes d'ordres), `verif-missions-moteur.js` (les deux essais en ligne).

### Ordinateur Ultra : chars qui rebroussent chemin, collecteurs coincés (21 novembre 2026, `?v=45`)

Demande du propriétaire : « Il faut améliorer l'intelligence de l'IA ultra. Elle n'est pas forte. Il y a des
bugs (comme les chars qui rebroussent chemin lors d'une attaque ». Ce lot corrige les défauts ; il **ne rend pas
Ultra plus fort** (mesuré, voir plus bas). Le renforcement par la stratégie est un lot suivant, à part.
Documents de travail (non publiés) : `travaux/ia-ultra/` (`CAHIER.md`, `DIAGNOSTIC.md`, `MESURES-AVANT.md`,
`MESURES-APRES.md`).

- **Mesure** (`mesureUltra`, `verif-missions-moteur.js`) : chaque changement d'ordre d'une unité d'Ultra est
  attribué à la fonction qui l'a donné. « Va-et-vient » : la même unité fait deux demi-tours ou plus en 20 s.
  Série de référence : 80 parties de 25 min au plus (Port-Calmes et Gorges de Varsèche, Ultra en Halden et en
  Karsk, des deux côtés, case « Galeries de tir » décochée puis cochée ; moitié à pas fixe de 1/30 s, moitié à
  pas irrégulier entre 1/60 et 1/20 s).
- **Causes trouvées**, toutes dans le code réservé à Ultra (section 7 ter de `jeu.js`) :
  1. le recul des unités à longue portée et la marche groupée se contredisaient toutes les 1,5 s, y compris pour
     le Rempart (antiaérien), qui « reculait » devant des chars qui ne le visaient pas (43 % des va-et-vient à pas
     fixe, 68 % à pas irrégulier) ;
  2. à la mort de sa cible, une unité repartait vers un vieux point d'étape resté derrière elle ;
  3. bascule entre deux cibles situées de part et d'autre de l'unité ;
  4. un harceleur recevait dans la même réflexion l'ordre de se replier et celui d'attaquer ;
  5. seuil de regroupement sans marge, qui renvoyait aussi en arrière les unités en avance.
- **Corrections** (`attaquerUltra`, `combattreUltra`, `harcelerUltra`, réglages dans `ULTRA`) : seules les unités
  à longue portée qui tirent au sol gardent leurs distances, devant une menace qui peut les toucher, et tiennent
  ensuite leur position de tir ; l'antiaérien suit derrière le groupe ; un ordre dépassé est remplacé ; seuils à
  deux valeurs (380 / 250 px) ; une unité en avance attend au lieu de revenir.
- **Collecteurs coincés** (`degagerCollecteursUltra`) : sur Gorges de Varsèche, six collecteurs d'Ultra restaient
  face à face dans un passage d'une case, revenu nul jusqu'à la fin (cause de 5 des 9 défaites contre Difficile).
  Ultra les dégage par des ordres ordinaires, comme un joueur. La racine est dans le moteur commun (croisement
  dans un passage étroit) : elle n'est pas corrigée, car cela changerait les autres niveaux ; choix laissé au
  propriétaire.
- **Assaut retenu** quand une armée ennemie d'au moins la moitié de la sienne marche sur sa base.
- **Résultats vus passer** (avant → après, mêmes parties) : va-et-vient 91 → 15 à pas fixe (−84 %),
  195 → 9 à pas irrégulier (−95 %) ; plus long blocage de collecteurs 256 s → 36 s (mesure de la phase 2).
  Contre Difficile : 27 sur 32 → 28 sur 32 à pas fixe, 28 sur 32 → 28 sur 32 à pas irrégulier ; sur des graines
  neuves (3 à 6), 54 sur 64 avant comme après. Nouvel Ultra contre ancien Ultra, 96 parties : 49 %. **Ultra n'est
  donc pas plus fort qu'avant, seulement débarrassé de ces défauts.**
- **Objectifs du cahier non atteints** : nouvel Ultra à 60 % contre l'ancien (49 %) ; zéro va-et-vient de cause
  « défaut » (il en reste 3 à pas fixe et 1 à pas irrégulier sur 40 parties) ; durée médiane des victoires (584 s
  contre 557 s à pas fixe) ; l'objectif « assauts avortés » était sans objet (0 avant, 2 après).
- **Coût de calcul** : une réflexion d'Ultra coûte 0,2 à 0,3 ms en moyenne, 3,8 ms au plus ; rien dans Ultra
  n'explique les ralentissements signalés par le propriétaire (le rendu 3D n'a pas été mesuré).
- **Références** : duel `7d442efb` inchangé (Facile, Normale et Difficile ne passent pas par ce code) ; la partie
  à quatre camps, qui contient un camp Ultra, passe de `d9afd39c` à **`69b4664e`** parce que le comportement
  d'Ultra a changé. `testerDefense()` 47 sur 47, `avecGraine(7, () => testerGaleries())` 59 sur 59,
  `testerGaleriesEnLigne()` 15 sur 15, `testerDefenseEnLigne()` 16 sur 16. Nouvel essai rejouable :
  `testerUltra()` (3 parties à Port-Calmes, 4 sur `?carte=gorgesVarseche`, dont une à pas irrégulier sur chaque
  carte). Outil modifié : `partieOrdinateurs` accepte `opts.pas` ; `reinitialiserPartie` remet `verifT` à zéro.
- **Relecture** (un agent en lecture seule, rien de bloquant) et trois corrections faites ensuite par
  l'orchestrateur, non relues par un tiers : la retenue d'assaut est limitée à 45 s, puis levée 90 s (sinon une
  armée garée à mi-chemin empêchait Ultra d'attaquer pour toujours) ; la marque « position de tir » expire seule ;
  un camp passé d'Ultra à un autre niveau en cours de partie ne garde plus les règles d'Ultra sur le choix des
  champs (`champPour`). Après ces trois corrections, rejoué : les deux empreintes, `testerUltra()` sur les deux
  cartes (mêmes empreintes de parties qu'avant elles) et 20 parties de la série à Port-Calmes (13 sur 16 contre
  Difficile, 6 va-et-vient) ; les séries complètes ci-dessus datent d'avant ces trois corrections.
- **Outils** (25 novembre 2026) : une partie rejouée après une autre dans la même page donnait une autre
  empreinte, parce que les numéros d'entités ne repartaient pas de 1 ; `partieOrdinateurs` les remet à 1. Vu
  passer : duel `7d442efb` et quatre camps `69b4664e`, deux fois chacun dans la même page.
- **Lot « stratégie » : essayé, rien retenu (25 novembre 2026, sur la version 46).** Demande du propriétaire :
  « essaye encore d'augmenter la difficulté de l'IA ultra (intelligence, stratégie etc) ». Quatre idées ont été
  programmées et mesurées une à une contre l'Ultra actuel (graines 1 à 6, Port-Calmes et Gorges, parties en
  miroir, et 48 parties contre Difficile ; référence : 42 sur 48) : attendre puis contre-attaquer après une vague
  repoussée (44 sur 48 contre Difficile, mais perd en miroir à Gorges) ; contre-attaque seule (aucune issue
  changée) ; retraite jugée sur les pertes échangées (ne se déclenche presque jamais) ; nouvelle ouverture de
  Halden contre Karsk (36 sur 48 : nettement pire) ; viser l'économie adverse (40 sur 48, rien de mesurable).
  **Aucune ne gagne nettement : `jeu.js` n'a pas été modifié**, et aucun objectif du cahier
  (`travaux/ia-ultra/CAHIER-STRATEGIE.md`) n'est atteint, sauf « toutes les parties gagnées contre le robot
  joueur » (16 sur 16). Ce que les mesures montrent : entre deux Ultra, le camp et le côté décident presque tout
  (à Port-Calmes le camp de gauche gagne 10 fois sur 12, à Gorges Karsk 11 fois sur 12), si bien que « plus fort
  que lui-même » ne se mesure pas tant que l'écart Halden / Karsk et l'asymétrie de Port-Calmes ne sont pas
  tranchés. Les six défaites contre Difficile sont toutes Halden Ultra contre Karsk. Détail :
  `travaux/ia-ultra/ANALYSE-STRATEGIE.md` et `MESURES-STRATEGIE.md` ; le code des idées essayées est gardé dans
  `travaux/ia-ultra/jeu-strategie-avec-interrupteur.js`. Les duels d'ordinateurs ne disent pas comment un humain
  bat Ultra : c'est l'information qui manque.
- **Pas vérifié** : le jeu à l'écran et à la souris ; les trois autres cartes ; trois ou quatre camps (hors
  l'empreinte) ; le mode Surprises ; les missions (elles n'utilisent pas ce code).
- **Faiblesses relevées, non traitées** : Halden Ultra reste le plus fragile (toutes les défaites contre
  Difficile sont Halden contre Karsk) ; premiers assauts parfois à trois unités (un seuil plus haut n'a rien
  changé aux mesures) ; sur Port-Calmes, le côté droit collecte moins à tous les niveaux, ce qui fausse les
  séries ; les séries `testerGaleries('parties')` et `testerDefense('parties')` n'ont pas été rechoisies.

### Défense antimissile, lot B : missile lourd, Batterie Zénith, écran d'altitude (22 novembre 2026, `?v=46`)
Règles validées par le propriétaire le 21 novembre 2026 (« Je valide toutes tes recommandations », puis « Sans
radar, il faut pouvoir tenter une interception, mais avec un taux de réussite faible comme 15 % ») ; écran
d'altitude validé sur `travaux/galerie/maquette-altitude.html`. Règles complètes :
`travaux/galerie/CAHIER-DES-CHARGES.md`, § 12. Derrière la case « Galeries de tir », en solo et en ligne.
- **Missile lourd** : fabriqué par la même galerie (second bouton de sa fiche). Il prend toute la place : la
  galerie contient soit ses missiles légers, soit un lourd. Halden : 900 réserves, 240 s, 2 000 de dégâts, rayon
  130. Karsk : 800, 220 s, 1 800, rayon 160, dispersion 30 px, un seul lanceur. Vol de 8 s en haute altitude.
  L'alerte d'ouverture dit à tous « missile lourd » ; le point visé reste caché jusqu'au départ.
- **Batterie Zénith** (900 réserves, 35 s, 1 100 PV, une par camp, après l'usine) : zone de 900 px (22 cases),
  munition à 300 fabriquée en 60 s, 2 au plus. Chances : 15 % sans radar, puis 42, 58 et 75 %. Rencontre à la 5e
  seconde du vol.
- **Partage strict** : la Parasol ne tire que sur le missile léger, la Zénith que sur le lourd. Sans la bonne
  batterie : pas de fenêtre, un message court.
- **Fenêtre d'interception** : la même pour les deux batteries, touches I et L ; deux galeries ouvertes, l'une en
  léger, l'autre en lourd : une ligne par batterie, une seule réponse.
- **Écran radar d'altitude** : il remplace le demi-disque du lot A dans la fenêtre de résultat, pour le léger
  comme pour le lourd : vue de profil à deux étages (basse altitude, Parasol ; haute altitude, Zénith).
- **Ordinateur** : Facile rien ; Normale reste au léger et ne bâtit pas de Zénith ; Difficile et Ultra commandent
  un lourd quand leurs réserves dépassent son prix + 300 et qu'une cible le justifie (zone valant 1,5 fois celle
  du léger, ou Parasol adverse sans Zénith), et bâtissent une Zénith après une ouverture adverse en tir lourd
  (Ultra aussi quand sa défense légère est complète). Réglages : `LOURD_IA`, `IA_GALERIE`, `IA_DEFENSE`.
  **Mesuré : sur 17 parties d'ordinateurs de 900 s, case cochée, aucun lourd commandé ni tiré, aucune Zénith
  bâtie** (galeries tardives, réserves rarement au-dessus de 1 100 quand la galerie est vide). Les règles ne sont
  prouvées que par des situations posées à la main. Réglage à faire, non traité.
- **En ligne** : la case du salon couvre le lot B. Codec : bits 4, 5 et 6 de l'octet d'extension du bâtiment
  (lourd prêt, lourd commandé, cycle lourd) ; missile lourd = `p2 + 16`, intercepteur de Zénith = `p2 + 2` ;
  ordre `fabriquerMissileLourd` (code `fabLourd`) ; événement `interception` avec `lourd` et `genre`. `PROTO`
  reste 2 ; une version 46 ne joue pas avec une 45 (contrôle de `?v=` existant).
- **Vérifié par l'orchestrateur** (volet masqué, sans souris), sur le code final avant la dernière correction,
  empreintes rejouées après : case décochée, pages neuves, premier appel : duel `7d442efb`, quatre camps
  `69b4664e` ; `testerDefense()`, `avecGraine(7, () => testerGaleries())`, `testerDefenseEnLigne()`,
  `testerGaleriesEnLigne()` tous bons (comptes dans le message de publication) ; console sans erreur ; images du
  rendu et de l'interface regardées (`travaux/galerie/images/lotb-*`).
- **Rapporté par les agents, non rejoué par l'orchestrateur** : `essai-codec.html?essai=tout` 100 sur 100 ; vrai
  salon HiveMQ à deux onglets, case cochée (Zénith, lourd et interception dans les deux sens, mêmes états des
  deux côtés) puis décochée (ni Zénith ni lourd, ordres refusés) ; 17 parties d'ordinateurs sans erreur,
  contrôle anti-triche à 0.
- **Relecture indépendante** (lecture seule) : rien de bloquant ; un défaut important corrigé (avec deux
  batteries, la fenêtre disparaissait quand la batterie de la proposition la plus pressante était détruite :
  `propositionEnCours` écarte maintenant les propositions sans batterie), deux verdicts ajoutés.
- **Non vérifié** : le jeu à la souris ; entre deux ordinateurs ; la 3D chez un invité, à l'œil ; le retour d'un
  invité au milieu d'un cycle lourd ; l'allure de nuit ; la vignette de la Zénith dans la barre (volet masqué :
  dessin générique) ; un lourd ou une Zénith de l'ordinateur dans une vraie partie.
- **Limites connues** : la rencontre en haute altitude sort de l'écran au zoom normal (l'écran d'altitude la
  montre) ; le cadre de couleur d'un allié flotte autour des tubes de la Zénith (comme la Parasol) ; chez
  l'invité, l'écran d'altitude est une vue approchée ; l'ordinateur rebâtit sa Zénith sans frein (comme sa
  Parasol) ; le type de missile en stock et l'issue d'une interception voyagent en clair (limite L1).
- **Choix faits sans le propriétaire, à valider** : vol de 8 s ; rencontre à la 5e seconde ; un seul lourd par
  tir pour Karsk ; une seule réponse pour les deux batteries ; message court sans la bonne batterie ; 42, 58 et
  75 % gardés avec radars ; réserve de sécurité de 300 pour le lourd de l'ordinateur ; barre de construction à 6
  colonnes au-delà de 10 boutons ; l'écran d'altitude remplace aussi le demi-disque du missile léger.

#### Réglage du 25 novembre 2026 (`?v=47`) : l'ordinateur tire des missiles lourds

Lot B publié le 25 novembre 2026 (`?v=46`). Constat : sur 17 parties, aucun lourd commandé par l'ordinateur.
Demande du propriétaire : « À partir du mode difficile, si la partie dure suffisamment ».

- **Règle** (`LOURD_IA`, `projetLourdIA` dans `jeu.js`) : Difficile et Ultra seulement, case cochée, après 480 s
  de jeu (8 minutes). Galerie fermée et vide, cible justifiée (règles du § 12.6, inchangées) : l'ordinateur ouvre
  un « projet lourd » : il ne commande plus de léger et met de côté 8 crédits par seconde (rien tant qu'il est en
  difficulté), jusqu'au prix du lourd + 100 ; il commande alors le lourd. Sans la somme après 240 s : projet
  abandonné, retour au léger. Après chaque lourd tiré (ou projet abandonné), 180 s de légers avant le projet
  suivant. Avant 480 s : aucun lourd, même riche.
- **Mesure** (`partieDefense`, graines fixes, parties de 1 500 s au plus) : seuil à 600 s, 4 lourds commandés et
  2 tirés sur 10 parties ; seuil à 480 s sans alternance, 10 commandés et 5 tirés sur 14 parties, plus aucun
  léger après 480 s ; réglage retenu (480 s, alternance), 7 commandés, 4 tirés et 2 légers sur 8 parties. Aucune
  erreur, contrôle anti-triche à 0 (l'outil compte maintenant le prix du lourd).
- **Vérifié par l'orchestrateur** (volet masqué) : case décochée, pages neuves, premier appel : duel `7d442efb`,
  quatre camps `69b4664e`, inchangés ; `testerDefense()` 83 sur 83 (trois verdicts ajoutés) ;
  `avecGraine(7, () => testerGaleries())` 72 sur 72 ; `testerDefenseEnLigne()` 21 sur 21, `testerGaleriesEnLigne()` 19 sur 19 ; console sans erreur.
- **Ce qui change** : seulement les parties case cochée avec un ordinateur Difficile ou Ultra, après 480 s. Case
  décochée, Normale et Facile : rien.
- **Non vérifié, limites** : aucun ordinateur Ultra n'a bâti de galerie dans les parties mesurées (il gagne avant
  ou s'en passe) : son projet lourd n'est prouvé que par une situation posée à la main. Aucune Zénith bâtie par
  un ordinateur en réponse dans ces parties. Pas de relecture indépendante de ce réglage. Pas d'essai à la souris.
- **Choix faits sans le propriétaire, à valider** : seuil de 8 minutes ; épargne de 8 par seconde ; réserve de
  sécurité du lourd ramenée de 300 à 100 ; abandon après 4 minutes ; 3 minutes de légers entre deux lourds.

### Carte à huit camps « Couronne de Varenne », lot 1 (25 novembre 2026, `?v=48`, escarmouche hors ligne)

Demande du propriétaire : une carte bien plus grande, pour 8 camps, avec les 8 bases autour, une ville au milieu
et des champs de ressources en ville. Il a décidé : escarmouche hors ligne seulement dans un premier temps ;
30 unités au plus par camp à 8. Ce lot est le premier de quatre ; les suivants ne sont **pas faits** : champs au
contenu doublé (lot 2, fait depuis : voir plus bas), extracteurs à capturer par un technicien (lot 3), bâtiments de la ville à occuper par
l'infanterie (lot 4).

- **Taille de carte variable.** Elle était fixée à 80 × 56 cases. Une carte peut porter un champ `taille` ; la
  taille se lit une seule fois, dans l'adresse (`tailleCarteDepuisAdresse`, `jeu.js`, section 1), puisque changer
  de carte recharge la page. Les cinq autres cartes et les missions restent en 80 × 56. La grande carte fait
  140 × 98 cases (5 600 × 3 920 px, environ trois fois la surface), au même rapport 10 : 7, ce qui laisse la
  minicarte telle quelle.
- **Huit camps hors ligne.** `CAMPS_JOUEURS` : J, I, K, L, M, O, P, Q (N et X restent les neutres et les
  envahisseurs) ; couleurs orange, violet, turquoise et rose en plus ; huit équipes hors ligne (`EQUIPES_SOLO`).
  Le jeu en ligne reste à quatre camps et quatre équipes (`CAMPS_EN_LIGNE`, `EQUIPES`).
- **Écran d'escarmouche.** Sur une carte de plus de quatre emplacements : sept ordinateurs, huit équipes, deux
  raccourcis en plus (« Chacun pour soi à 8 », « 4 contre 4 »), configuration mémorisée sous sa propre clé
  (`frontDeSel.camps8`) ; par défaut, chacun pour soi à huit. L'écran des autres cartes est inchangé.
- **Hors ligne seulement** (`carteHorsLigne`) : le bouton « Héberger » est absent sur cette carte, l'ouverture
  d'un salon et le mode `?echo` la refusent, un invité la refuse. Raison technique : le transport des positions du
  jeu en ligne plafonne vers 3 700 px et ne connaît que quatre camps.
- **Rendu** (`dimensionnerTerrain`, `r3d-scene.js`) : le maillage du sol et sa texture détaillée suivent la taille
  de la carte. La texture reste large de 4 096 points : sur la grande carte le sol est un peu moins fin (0,64
  point par px contre 0,82). Valeurs d'origine gardées pour 80 × 56.
- **Recherche de chemin** : le plafond d'itérations (7 000) croît en proportion de la grille (21 438 sur la
  grande carte) ; inchangé en 80 × 56.
- **La carte** (`cartes.js`, bloc fabriqué par `travaux/carte8/fabrique_carte.py`, non publié) : huit bases en
  couronne (1 270 à 1 720 px entre voisines), crêtes entre bases voisines, ville de dix pâtés de maisons autour
  d'une place, grand-rue et boulevard de ceinture, huit faubourgs (hameaux et fermes) au bord des routes ; par
  base, deux champs de 3 000 et un de 2 500 ; en ville, un champ de 6 000 sur la place et quatre de 5 000 aux
  portes. Le décor n'utilise que les types existants (`village`, `ferme`).
- **Mesures** (volet masqué du navigateur d'essai ; les temps d'image y sont peu fiables) : calcul du jeu à huit
  ordinateurs Difficile, 0,27 à 0,44 ms par pas entre 5 et 15 min ; une image vue sur une base 17 à 20 ms sur le
  brouillon de 128 × 112 (9 ms sur Gorges à quatre camps), 370 000 à 400 000 triangles (390 000 sur Gorges) ;
  chargement de la page 9 s (11 s pour Gorges).
- **Vu passer par l'orchestrateur**, code final : case décochée, pages neuves, premier appel : duel `7d442efb`,
  quatre camps `69b4664e`, inchangés ; `testerDefense()` 83 sur 83 ; `avecGraine(7, () => testerGaleries())`
  72 sur 72 ; `testerDefenseEnLigne()` 21 sur 21 ; mission `halden-1` une minute sans erreur, en 80 × 56 même
  avec `&carte=couronneVarenne` ; sur la grande carte : toutes les cases libres reliées (12 895 sur 12 896 sur le
  premier tracé de 140 × 98), huit bases et 29 champs accessibles, 56 trajets de base à base trouvés, aucune
  recherche de chemin en échec sur 12 952 pendant une partie de 15 min ; parties à huit ordinateurs sans erreur
  ni écart de réserves (Difficile 15 min ; niveaux mélangés avec Ultra, case « Galeries de tir » cochée, pas
  irrégulier, 20 min) ; partie « 4 contre 4 » lancée depuis l'écran, deux minutes ; mode Surprises à deux camps,
  10 min, sans erreur ; images regardées : ville, bord sud, écran d'escarmouche, vignettes des six cartes.
  `testerGaleriesEnLigne()` 19 sur 19 a été vu avant les corrections de relecture, pas rejoué après.
- **Relecture indépendante** (un agent en lecture seule) : rien de bloquant. Corrigés ensuite par l'orchestrateur,
  non relus par un tiers : vignettes des cartes à la mauvaise échelle ; `?echo` sur la grande carte ; invité déjà
  sur la grande carte qui pouvait entrer en ligne ; plafond de la recherche de chemin ; camps M à Q admis chez
  l'invité ; camp du joueur non repris sur la grande carte.
- **Non vérifié** : le jeu à la souris et la fluidité réelle à l'écran ; une grosse bataille à huit (armées de 9
  à 17 unités dans les parties mesurées) ; le mode Surprises à huit camps ; l'équité des huit emplacements ;
  les missions autres que `halden-1`.
- **Limites connues** : à huit ordinateurs chacun pour soi, des camps tombent tôt sous l'attaque d'un voisin ;
  l'ordinateur n'est réglé pour aucune carte de cette taille (seuils de distance d'Ultra pensés pour 3 200 px) ;
  la vignette de la carte ne marque en plein que les bases 0 et 1 ; en mode Surprises le vaisseau arrive par le
  milieu d'un bord, donc presque sur une base (à décider) ; les outils `configTest` et `?demo` ne connaissent
  que quatre camps.
- **Choix faits sans le propriétaire, à valider** : la taille de 140 × 98 (le brouillon qu'il a vu mesurer
  faisait 128 × 112 ; changé pour garder la minicarte) ; le nom « Couronne de Varenne » et ceux des quartiers et
  faubourgs ; les quatre couleurs ; la disposition (crêtes, routes, quantités des champs) ; les raccourcis
  « Chacun pour soi à 8 » et « 4 contre 4 » ; chacun pour soi par défaut ; « Rejoindre une partie » reste
  visible sur cette carte.

#### Lot 2 (25 novembre 2026, `?v=49`) : champs au contenu doublé sur cette carte

Demande du propriétaire : « les points de ressources actuels sont trop vite épuisés », contenu doublé. Convenu
avec lui : sur cette carte seulement ; les autres cartes et les campagnes ne changent pas.

- **Changement** : données de la carte seulement (`cartes.js`, `CONTENU = 2` dans le fabricant) : 6 000 et 5 000
  par base, 12 000 sur la place, 10 000 aux portes de la ville. Aucune ligne du moteur n'a changé ; le revenu par
  voyage reste le même, les champs durent plus longtemps.
- **Mesure** (huit ordinateurs chacun pour soi, graines fixes, mêmes parties avant et après) : premier champ vide
  vers 6 min avant (369 s, 375 s, 370 s), vers 12 min après (aucun en 710 s, puis 734 s et 732 s) ; champs vides
  à 10 min : 5, 5 et 6 avant, 0, 0 et 0 après. Partie à niveaux mélangés avec Ultra, après : premier champ vide à
  723 s. Aucune erreur, écart de réserves nul. Ces parties s'arrêtent quand le camp J est éliminé : elles ne
  disent rien de la durée d'une vraie partie.
- **Vu passer** : duel `7d442efb` et quatre camps `69b4664e`, inchangés.
- **Non vérifié** : l'effet sur une partie jouée à la souris ; la fin de partie (au-delà de 20 min) ; pas de
  relecture indépendante (changement de données seulement).

#### Lot 3 (25 novembre 2026, `?v=50`) : extracteurs à capturer

Demande du propriétaire : des bâtiments « style extracteur » disséminés sur la carte, en nombre raisonnable, au
moins un par camp, capturés par un technicien resté plusieurs secondes à côté. Décidé par lui : c'est l'ouvrier
existant qui capture. Présents seulement sur la Couronne de Varenne (champ `extracteurs` de la carte), en
escarmouche hors ligne.

- **Règles** (`EXTRACTEUR`, `jeu.js`) : 10 extracteurs neutres, un à environ 620 px de chaque QG et deux près de
  la ville ; 1 200 PV. Clic droit d'un ouvrier sur un extracteur neutre ou ennemi : ordre `capturer`. La capture
  dure 10 s à côté du bâtiment ; elle repart de zéro si l'ouvrier s'éloigne, meurt ou reçoit un autre ordre ;
  plusieurs ouvriers ne vont pas plus vite ; deux équipes ennemies en même temps : rien n'avance. Capturé, il
  rapporte 10 réserves toutes les 5 s, sans multiplicateur de difficulté. Un ennemi le reprend par capture, ou le
  détruit (perdu pour la partie). Neutre, il ne reçoit aucun dégât. Jamais réparé ; ne compte pas pour rester en
  vie ; redevient neutre quand son propriétaire est éliminé.
- **Jamais visé d'office** (`chercherCible`, `chercherCibleAvion`) : aucune unité ne tire d'elle-même sur un
  extracteur ; on le détruit sur ordre (clic droit d'unités armées) ou par une arme de zone. Raison mesurée : avec
  le tir d'office, 4 à 6 extracteurs sur 10 étaient détruits en 12 à 15 min de partie à huit ordinateurs ; sans
  lui, il en reste 9 et 10.
- **Ordinateur** (`captureIA`, `IA_CAPTURE`) : même ordre que le joueur. Facile ne capture pas ; Normale,
  Difficile et Ultra envoient un seul ouvrier libre, s'ils en ont au moins deux, vers l'extracteur le plus proche
  du QG (1 000 px ; Difficile et Ultra jusqu'à 2 600 px) ; jamais base menacée, jamais vers une cible gardée
  (unité ou défense armée hostile à moins de 700 px) ; abandon après 15 s de capture contestée ; 120 s d'attente
  avant de retourner là où un ouvrier est mort ou a renoncé. Il ne prend jamais un extracteur pour objectif
  d'attaque (vagues, frappes aériennes, Ultra, vaisseau du mode Surprises) : il le reprend par capture.
- **Interface et rendu** : fiche (propriétaire, revenu, capture en cours), anneau de progression au sol, rond sur
  la minicarte, curseur des ouvriers, ligne dans la fenêtre « Commandes » ; modèle 3D original
  (`extracteurPompage`, `r3d-batiments.js` : chevalet à balancier, deux cuves, dalle), gris quand il est neutre.
- **Technique** : `BATIMENTS.extracteur` est déclaré non énumérable, pour que les tables du jeu en ligne et la
  barre de construction ne le voient pas. Une zone de 150 px sans rochers entoure chaque extracteur : la
  disposition des rochers de cette carte a changé par rapport à `?v=49`.
- **Vu passer par l'orchestrateur**, code final : duel `7d442efb`, quatre camps `69b4664e`, inchangés ;
  `testerDefense()` 83 sur 83 ; `avecGraine(7, () => testerGaleries())` 72 sur 72 ; `testerExtracteurs()` 29 sur
  29 sur la grande carte, 2 sur 2 sur Port-Calmes (aucun extracteur créé) ; mission `karsk-2` une minute, aucun
  extracteur ; deux parties à huit ordinateurs à pas irrégulier (niveaux mélangés avec Ultra, 700 s ; Difficile
  et Normale, 900 s) : aucune erreur, écart de réserves 0, 9 puis 10 extracteurs restants, passés entre plusieurs
  mains ; images regardées : modèle capturé et fiche. `testerDefenseEnLigne()` rejoué trois fois sur le code final : 19 sur 20 la première fois (« proposition lourde jamais reçue par l'invité », déroulé arrêté), puis 21 sur 21 deux fois. Échec non expliqué ; il n'a pas été reproduit, le lot ne touche ni `reseau.js` ni ce déroulé, et l'essai dépend du temps réel dans un volet masqué. À surveiller : s'il revient, le chercher avant tout autre lot. `testerGaleriesEnLigne()` pas rejoué.
- **Rapporté par l'agent qui a programmé, non rejoué** : captures à 10,013 et 10,028 s à pas irrégulier, revenu
  de 120 en 60 s, images du modèle neutre et de l'anneau de capture.
- **Relecture indépendante** (lecture seule) : rien de bloquant. Corrigés ensuite par l'orchestrateur, non relus
  par un tiers : ouvrier d'un camp éliminé qui capturait encore ; ordinateur qui sacrifiait ses ouvriers sur une
  cible gardée ; deux ordinateurs bloqués sur la même capture ; extracteurs pris pour objectifs d'attaque ;
  points de commandement d'un extracteur détruit (valeur 300 au lieu de 800).
- **Non vérifié** : le jeu à la souris (clic droit, curseur, anneau en mouvement, balancier animé) ; les cas de
  l'ordinateur corrigés après relecture n'ont pas d'essai propre (seulement les deux parties à huit) ; une partie
  de plus de 15 min.
- **Limites connues** : la ligne d'aide de la fenêtre « Commandes » apparaît aussi là où il n'y a pas
  d'extracteur ; pendant la trêve du mode Surprises, deux alliés de circonstance se gênent encore sur une
  capture ; l'ordinateur ne rappelle pas un ouvrier parti capturer quand sa base est attaquée ensuite ; les
  bases nord-ouest et sud-est sont un peu plus près d'un extracteur de la ville (1 274 px contre 1 460 à 1 605).
- **Choix faits sans le propriétaire, à valider** : 10 extracteurs et leurs places ; 10 s de capture ; revenu de
  10 toutes les 5 s ; 1 200 PV ; jamais réparé ; détruit = perdu pour la partie ; neutre intouchable ; aucun tir
  d'office sur un extracteur ; capture contestée figée plutôt que remise à zéro ; retour au neutre à
  l'élimination du propriétaire ; le nom « Extracteur » et son allure (pompe à saumure) ; les seuils de
  l'ordinateur.

#### Grande carte en ligne (26 novembre 2026, `?v=51`)

Demande du propriétaire : « mettre ces nouveautés pour le mode multijoueur ». Décidé par lui : quatre joueurs
humains au plus ; sur la Couronne de Varenne, des ordinateurs complètent jusqu'à huit camps ; le jeu en ligne est
fait avant le lot 4 (bâtiments à occuper), qui sera fait d'emblée pour le solo et le jeu en ligne. Les cinq autres
cartes gardent le jeu en ligne à quatre camps.

- **Carte admise en ligne** : `horsLigne` retiré de la carte ; `carteHorsLigne` reste pour une future carte
  (champ `horsLigne`, ou carte de plus de 5 750 px). L'hôte l'héberge, l'invité recharge sur elle, `?echo` y
  fonctionne (`&camps=5` à `8`).
- **Positions** (`reseau.js`, codec) : toujours 2 octets par coordonnée ; sur la grande carte, au 1/10 de px (de
  −400 à 6 153 px) au lieu du 1/16, annoncé par le bit 3 de l'octet de drapeaux de l'en-tête. Sur les cartes de
  80 × 56, les octets sont ceux d'avant.
- **Camps, équipes, sièges** : camps M, O, P, Q et bâtiment `extracteur` ajoutés en fin des tables du codec ;
  `reseau.js` admet 8 sièges et 8 équipes, mais 4 humains au plus (`humainsMax`), aux quatre premières places ;
  `jeu.js` ramène à 4 et 4 sur les autres cartes (`campsMaxEnLigne`, `equipesEnLigne`). Salon de la grande
  carte : sept autres emplacements, les trois premiers humain, ordinateur ou fermé, les quatre suivants ordinateur
  ou fermé. 30 unités par camp de 5 à 8 camps.
- **Extracteurs en ligne** : posés par l'hôte ; état transmis dans l'extension du bâtiment (propriétaire, camp
  qui capture, contestée, avancement, heure du dernier versement) ; ordre `capturer` envoyé par l'invité et
  validé par l'hôte ; revenu calculé chez l'hôte seulement.
- **Versions** : `PROTO` reste 2 ; c'est le numéro `?v=` qui sépare les versions. Le contrôle de version passe
  maintenant avant celui du reste de la description du salon (`validerDescription`, `o.versionJeu`), pour qu'un
  joueur resté sur une autre version lise « version différente ». Limite : un joueur resté en version 50 ou
  avant, devant un salon de la grande carte, lit encore « aucun salon ne répond » (son ancien code rejette le
  salon à huit places) ; il doit recharger la page.
- **Débit mesuré par l'agent qui a programmé** (non rejoué par l'orchestrateur) : Gorges à 4 camps, 303 octets
  par instantané en médiane, 3 344 octets/s ; Couronne à 8 camps en début de partie, 628 et 6 944 ; Couronne à
  8 × 30 unités en marche vers le centre, 635 en médiane, 2 759 au plus, 11 329 octets/s, pire fenêtre de 5 s à
  27 508 octets/s ; vrai salon HiveMQ à deux onglets : 4 191 octets au plus par instantané (limite 256 Ko),
  aucun instantané perdu ni tronqué sur 1 007, retard d'affichage médian 0,13 s, 0,77 s au pire. Aucune parade
  n'a été jugée nécessaire.
- **Vu passer par l'orchestrateur**, code final : duel `7d442efb`, quatre camps `69b4664e` ; `testerDefense()`
  83 sur 83 ; `avecGraine(7, () => testerGaleries())` 72 sur 72 ; `testerExtracteurs()` 29 sur 29 et 2 sur 2
  (ces quatre suites avant les deux corrections de relecture, d'une ligne chacune) ;
  `testerGrandeCarteEnLigne()` 19 sur 19 (page `?echo&carte=couronneVarenne&camps=8&perte=0&verif`) ;
  `testerGaleriesEnLigne()` 19 sur 19 ; `testerDefenseEnLigne()` 21 sur 21 ; contrôle de version : une
  description d'une autre version est rendue pour le refus « version », la même description sans cette option
  reste invalide.
- **Rapporté par l'agent, non rejoué** : vrai salon HiveMQ à deux onglets sur la Couronne (8 emplacements vus
  par l'invité, capture ordonnée par l'invité, revenu crédité, modèle à la couleur du camp) ;
  `essai-codec.html?essai=codec` 26 sur 26 ; positions au-delà de 3 700 px égales à 0,05 px près.
- **Échec isolé de `testerDefenseEnLigne()`** (voir lot 3) : l'agent l'a reproduit une fois sur dix sous une
  autre forme (« chantier de la Zénith jamais ouvert ») et l'attribue à l'essai lui-même, pas au réseau : ses
  délais sont comptés en temps réel et un missile de l'essai peut tuer l'ouvrier dont il a besoin. L'essai n'a
  pas été corrigé ; l'échec « proposition lourde jamais reçue » n'a pas été reproduit.
- **Relecture indépendante** (lecture seule) : rien de bloquant. Corrigés ensuite par l'orchestrateur, non relus
  par un tiers : contrôle de version avant le reste de la description ; un extracteur reçu du réseau est refusé
  sur une carte qui n'en a pas.
- **Non vérifié** : le jeu à la souris dans un vrai salon ; plus de deux humains ; une partie longue ; un vrai
  retour d'invité par rechargement de page sur le serveur public (simulé en `?echo` seulement) ; le serveur de
  secours Mosquitto ; la fluidité chez un invité.
- **Limites connues** : chez l'invité, la fiche d'un ouvrier distant n'affiche pas « Capture : en route » ; un
  joueur qui a le code du salon peut toujours forger des instantanés (limite déjà admise) ; `CAMPS_EN_LIGNE`
  n'est plus utilisé.
- **Choix faits sans le propriétaire, à valider** : précision au 1/10 de px sur la grande carte ; salon de la
  grande carte par défaut en chacun pour soi à huit, places 3 à 8 en « ordinateur aléatoire » ; raccourcis à
  huit dans le salon ; pas de baisse d'effectif en ligne à huit camps.

#### Lot 4 (29 novembre 2026, `?v=52`) : immeubles de la ville à occuper, hors ligne et en ligne

Demande du propriétaire : l'infanterie entre dans les bâtiments de la ville, tire de l'intérieur, cinq au plus, un
bouton pour sortir ; bâtiment détruit, les occupants sortent blessés et il reste en ruine. Décidé par lui : fait
d'emblée pour le solo et le jeu en ligne ; les règles 1 à 6 ci-dessous (28 novembre 2026) ; puis « Oui, tes
choix » (29 novembre 2026) pour les choix complémentaires présentés ce jour-là. Présents seulement sur la Couronne
de Varenne (champ `immeubles` de la carte). Cahier des charges : `travaux/carte8/CAHIER-LOT4.md` (non publié).

- **Règles décidées par le propriétaire** (`IMMEUBLE`, `jeu.js`) : les dix pâtés de maisons de la ville
  deviennent dix immeubles de 1 500 PV (les huit faubourgs restent des décors) ; vide, l'immeuble est neutre et ne
  reçoit aucun dégât ; occupé, il est visé d'office ; il peut être réparé ; tant qu'il tient, les occupants ne
  perdent rien ; détruit, chaque occupant sort avec la moitié de ses PV du moment, personne ne meurt, et il reste
  une ruine (obstacle, plus jamais occupable) ; n'entre que l'infanterie de combat (mitraillette, bazooka, tireur
  d'élite ; ni ouvrier, ni soigneur), par clic droit sur un immeuble vide ou déjà à soi, jamais chez un
  coéquipier ; cinq occupants au plus ; un bouton « Faire sortir » vide l'immeuble d'un coup ; vidé, il redevient
  neutre ; fanion et liseré à la couleur du camp.
- **Choix complémentaires approuvés par lui le 29 novembre** : réparation par les moyens habituels (ouvriers,
  soigneurs), seulement tant que l'immeuble est occupé ; vide, il garde ses dégâts ; une ruine ne se relève pas ;
  portée comptée depuis le bord du bâtiment ; à l'élimination d'un camp, ses occupants sortent sans dégât et ses
  immeubles redeviennent neutres ; seuls Difficile et Ultra occupent, 3 fantassins par immeuble et 2 immeubles par
  camp au plus, sortie après 90 s sans ennemi ; les pâtés de maisons (180 × 120 px) sont remplacés par des
  immeubles de 120 × 120 px.
- **Moteur** : `BATIMENTS.immeuble` non énumérable, comme l'extracteur. Les occupants sont retirés de `ents` et
  rangés dans `b.occupants` (`u.dans`) ; ils comptent dans l'effectif ; ils tirent par `tirOccupants` (leur arme,
  leur cadence, leurs règles de cible) ; la riposte vise l'immeuble. La ruine est une entité vivante, neutre, à
  0 PV (`effondrerImmeuble` ; `tuer` y renvoie). Ordres `occuper` et `sortir`, les mêmes pour le joueur, l'invité
  et l'ordinateur. Comme l'extracteur, l'immeuble ne compte pas pour rester en vie, n'est jamais un objectif
  d'attaque de l'ordinateur et ne reçoit pas de ralliement (`estAnnexe`).
- **Ordinateur** (`immeublesIA`, `LOT_IA.immeubles`, derrière `lotIA` : Difficile et Ultra) : un fantassin de
  vague ou d'assaut qui passe à moins de 800 px d'un immeuble occupable y entre ; sortie après 90 s sans unité
  ennemie à moins de 600 px ni coup reçu, ou dès que la base est menacée ; 120 s avant de revenir dans le même
  immeuble, et 120 s avant qu'un fantassin sorti rentre où que ce soit. Facile et Normale ne font rien des
  immeubles. Les unités de l'ordinateur ripostent d'elles-mêmes contre un immeuble qui les touche.
- **En ligne** (`reseau.js`, `INTERFACE-RESEAU.md` § 5.6) : `immeuble` en fin de table des bâtiments ; bit 7 de
  l'octet de drapeaux du bâtiment = état d'immeuble (un octet : ruine et nombre d'occupants, puis 4 octets par
  occupant) ; octets inchangés pour tout autre bâtiment. Chez l'invité, une unité entrée disparaît sans effet de
  mort et revient à la sortie (`occupantsInvite`) ; ordres `occuper` et `sortir` validés par l'hôte. `PROTO`
  reste 2.
- **Vu passer par l'orchestrateur**, pages neuves, premier appel (avant l'agrandissement du fanion et le passage à
  `?v=52` ; `testerImmeubles()` et l'empreinte à quatre camps rejoués après, sur le code commité) : duel `7d442efb`,
  quatre camps `2f6c871f`, Normale contre Facile `4864d7fc`, inchangés ; `avecGraine(7, () => testerGaleries())` 72 sur 72 ;
  `testerExtracteurs()` 29 sur 29 ; `testerImmeubles()` 46 sur 46 sur la grande carte, 2 sur 2 sur Port-Calmes
  (aucun immeuble créé) ; `testerImmeubles('partie', 900, graine)`, huit ordinateurs, pas irrégulier, graines 12,
  808 et 31 : aucune erreur, écart de réserves 0, 12, 11 et 13 entrées dans des immeubles, 4, 3 et 2 immeubles
  tenus au plus (parties arrêtées à 617, 503 et 644 s, quand le camp J tombe) ; en ligne :
  `testerImmeublesEnLigne()` 17 sur 17, `testerGrandeCarteEnLigne()` 19 sur 19 (sur page neuve ; 17 sur 19 quand
  il est lancé à la suite de l'essai des immeubles sur la même page, ses compteurs de messages étant alors
  faussés) ; `essai-codec.html?essai=codec` 28 sur 28 ; les deux verdicts « pas de rafale » échouent bien quand
  la correction est retirée (81 et 250 tirs en 4 s) ; nouvelle référence sur la Couronne, appel n° 4 de
  `travaux/ia-ultra/EMPREINTES-FACILE-NORMALE.md` : `7eed3271` (avant : `af5d81c4`, la carte a changé) ; images
  regardées : immeubles occupés par le bleu et le rouge, ruine.
- **Trois échecs isolés d'essais anciens, non reproduits** : `testerDefense()` 83 sur 84 une fois (« le second
  radar (Difficile) arrive après la Zénith »), puis 84 sur 84 six fois (deux pages neuves, puis quatre appels à la suite) : ce verdict de la version 51 dépend du
  hasard de la scène, l'essai n'a pas de graine. `testerGaleriesEnLigne()` 18 sur 19 une fois (« hôte payé 800 » :
  750 mesurés), puis 19 sur 19 : le verdict compare les réserves avant et après, un collecteur a déchargé 50
  entre les deux. `testerDefenseEnLigne()` 17 sur 18 une fois (« chantier de la Zénith jamais ouvert », la forme
  déjà décrite pour la version 51 et attribuée à l'essai), puis 21 sur 21 ; il avait donné 21 sur 21 sur la
  version 51 juste avant le lot. La forme « proposition lourde jamais reçue » n'a pas été revue. Aucun des trois
  ne passe par le code du lot (cartes sans immeuble) ; leurs causes n'ont pas été cherchées plus loin.
- **Rapporté par l'agent qui a programmé, non rejoué** : même partie
  rejouée deux fois à l'identique (graine 12, avant les corrections de relecture) ; duels Difficile contre Ultra :
  28 et 48 entrées, 4 et 7 immeubles sur 10 en ruine en un quart d'heure (rayon de 320 px) ; instantané complet à
  huit camps : 1 627 octets avec trois immeubles occupés, 1 465 sans immeuble.
- **Relecture indépendante** (lecture seule) : un défaut bloquant et deux importants, corrigés ensuite par
  l'orchestrateur, non relus par un tiers : rafale de tirs à l'entrée (une unité restée longtemps sans tirer
  tirait à chaque pas ; deux verdicts ajoutés) ; ordre « occuper » qui tombait après 30 s de marche, donc toujours
  depuis les bases ouest et est (le délai ne court plus qu'à moins de 150 px du mur) ; garnisons de l'ordinateur
  bloquées par un extracteur ennemi proche (le calme n'est plus rompu que par une unité ennemie ou un coup
  reçu) ; effondrement sans effet visible chez l'invité.
- **Non vérifié** : le jeu à la souris (clic droit, curseur, bouton cliqué à la main, éclairs de tir aux
  fenêtres) ; un vrai salon entre deux ordinateurs ; le fanion dans une autre couleur que le bleu ; les avions et
  le mode Surprises face aux immeubles ; un soigneur qui répare un immeuble ; une partie de plus de 15 min ; la
  force de l'ordinateur avec et sans immeubles (aucun miroir joué) ; `testerUltra()` pas rejoué.
- **Limites connues** : deux immeubles voisins tenus par des ennemis se tirent dessus d'office jusqu'à
  l'effondrement de l'un (160 à 200 px de mur à mur sur une rangée, portées de 165 à 340 px) ; l'hôte accepte un ordre « occuper » de plus de cinq fantassins, les derniers restent
  dehors sans message ; un camp repris par l'ordinateur en Facile ou Normale laisse ses occupants dedans ; les
  occupants ne transmettent pas leur grade à un invité qui arrive ; la galerie de tir de l'ordinateur évite la
  ville (immeubles neutres et ruines comptés comme neutres) ; le rayon du vaisseau du mode Surprises peut tomber
  sur un immeuble occupé ; les verdicts de `testerImmeubles('partie')` sur les relevés sont toujours vrais (ils
  rapportent des chiffres) ; le verdict « effectif égal chez l'invité » de l'essai en ligne ne prouve pas que les
  occupants sont comptés (le verdict solo le prouve) ; la ville n'a plus de décor entre les immeubles ; en
  vitrine (`?demo`) la ville de cette carte est vide.
- **À savoir pour la suite** : le propriétaire prévoit des missiles de galerie à 1 700 et 2 500 de dégâts : un
  seul détruirait un immeuble occupé (1 500 PV). Il prévoit aussi que les unités d'un joueur éliminé meurent :
  à l'élimination, les occupants sont déjà ressortis dans `ents`, rien de spécial à faire.
- **Choix faits sans le propriétaire, à valider** : rayon de 800 px pour l'ordinateur (320 au cahier : à huit
  camps il n'entrait presque jamais) ; 120 s avant qu'un fantassin sorti rentre ; ordre « occuper » qui tombe
  après 30 s au pied du mur sans pouvoir entrer ; base menacée = unité armée ennemie à moins de 600 px d'un
  bâtiment ; 800 points de valeur pour la destruction ; le nom « Immeuble » et son allure ; deux immeubles posés
  sur la grand-rue, comme l'étaient les pâtés ; les occupants gardent le bonus d'aura.

### Lot « confort » (29 novembre 2026, `?v=53`) : pointeur rouge, clic plus large, avions, groupes, réglages en ligne

Cinq des onze demandes du propriétaire du 28 novembre 2026 (ses mots entre guillemets), premier des quatre lots
qu'il a approuvés ce jour-là. Rien ici ne change le déroulement d'une partie aux réglages habituels. Publié le
29 novembre 2026 sur l'accord du propriétaire ; il joue en ligne avec des amis, chacun doit recharger la page.

- **Pointeur rouge** (« quand on vise un ennemi le pointeur devient rouge pour marquer l'attaque ») : un viseur
  rouge remplace la croix fine du navigateur quand un clic donnerait un ordre d'attaque, c'est-à-dire quand au
  moins une unité armée de la sélection peut viser ce qui est sous le pointeur (`cleCurseur`, règle `peutCibler`
  du moteur). Vaut aussi en attaque-déplacement (touche A). Image dessinée dans le code (`CURSEUR_ATTAQUE`).
- **Clic plus large** (« augmenter la zone hit box des unités pour la sélection (comme les avions) ») : une unité
  au sol est désignée quand le pointeur est à moins de 26 pixels d'écran de son image (`RAYON_CLIC_SOL`,
  `entiteSousEcran`), comme les appareils en vol l'étaient déjà à 22. La tolérance ne joue qu'en dernier, là où
  il n'y avait rien avant : un modèle touché exactement, puis un bâtiment sous le pointeur, gardent la priorité.
  Mesuré dans une fenêtre de 1280 × 800, pour un ouvrier : avant, la zone faisait 9 pixels autour de l'unité en
  vue la plus éloignée, 19 en vue habituelle et 40 en vue la plus proche (où l'ancienne règle joue toujours).
- **Avions avec plusieurs aéroports** (« je dois pouvoir construire autant d'avions qu'il n'y a de places
  disponibles ») : le moteur comptait déjà trois avions par aéroport. Le défaut, reproduit sur la version 52,
  était sur la fiche de l'aéroport sélectionné : son bouton se grisait dès que CET aéroport était plein, et le
  clic ne commandait rien. Désormais le bouton reste utilisable tant qu'un autre aéroport du camp a une place :
  l'appareil y est commandé et un message le dit (`aeroportDeRechange`, `commanderDepuisPanneau`). Même
  correction pour les hélicoptères (quatre par aéroport) et pour une file pleine (cinq commandes). Le clic droit
  sur la même fiche retire aussi une commande passée ailleurs.
- **Groupes d'unités** (« uniquement le pavé, 2 secondes ») : une touche 0 à 9 du pavé numérique tenue
  2 secondes enregistre la sélection (le message arrive à 2 secondes, sans attendre de relâcher) ; un appui
  court la rappelle, au relâchement de la touche. L'ancien Ctrl + chiffre et la rangée de chiffres du haut sont
  supprimés, comme il l'a demandé : un clavier sans pavé numérique n'a plus de groupes. Fenêtre « Commandes »
  mise à jour.
- **Réglages en ligne** (« en mode multijoueurs, pouvoir également modifier le nombre de ressources de départ et
  ressources des collecteurs ») : deux listes dans le salon de l'hôte, réserves de départ (0 à 2 500) et charge
  des collecteurs (50 ou 100 ; jusque-là 50 d'office en ligne). À 100, un avertissement s'affiche chez l'hôte et
  chez les invités. Les réglages partent deux fois : dans la description du salon (champ `extra`, les invités les
  lisent avant de se dire prêts) et dans les données de lancement, qui seules font foi (`reglagesDuDebut`, liste
  blanche : toute valeur inattendue est ramenée à l'habituelle). Les propres réglages d'un invité pour ses
  parties en solo ne sont jamais touchés. `reseau.js` : nouvelle commande `definirExtra` ; `PROTO` reste 2.
- **Vu passer par l'orchestrateur**, code final, pages neuves, premier appel : duel `7d442efb`, quatre camps
  `2f6c871f`, Normale contre Facile `4864d7fc`, Couronne n° 4 `7eed3271`, inchangés ; `testerDefense()` 84 sur
  84 ; `avecGraine(7, () => testerGaleries())` 72 sur 72 ; `testerExtracteurs()` 29 sur 29 ; `testerImmeubles()`
  46 sur 46 ; en ligne `testerGrandeCarteEnLigne()` 19 sur 19 (voir l'échec isolé plus bas),
  `testerImmeublesEnLigne()` 17 sur 17, `testerGaleriesEnLigne()` 19 sur 19, `testerDefenseEnLigne()` 21 sur 21 ;
  nouveaux essais `testerConfort()` 69 sur 69 et `testerConfortEnLigne()` 12 sur 12 (page `?verif`, fenêtre de
  1280 × 800 : dans un volet sans taille, les verdicts de clic ne peuvent pas se mesurer et l'essai le dit) ;
  console sans erreur ; image regardée : le salon de l'hôte avec les deux listes et l'avertissement.
- **Prouvé par mutation** (le nouvel essai échoue quand on retire la correction, puis repasse) : ancien grisé du
  bouton d'avion, commande jamais renvoyée ailleurs, autre aéroport plein accepté à tort, file pleine, retrait
  depuis la fiche ; charge forcée à 50 chez l'hôte en ligne, puis chez l'invité, réglage non envoyé, valeur reçue
  non contrôlée ; tolérance de clic à zéro, unité morte désignée, visée exacte de l'attaque-déplacement,
  priorité du bâtiment ; appui long jamais enregistré, appui court sans rappel, touches du pavé non écoutées,
  unité ennemie ou morte dans un groupe ; viseur rouge absent, cible que personne ne peut viser (ouvrier seul compris) ;
  « prêt » des invités non retiré. Non prouvé par mutation : le bouton « Lancer la partie » appelle bien la
  fonction essayée (`donneesLancementSalon`, lu dans le code) ; la republication immédiate de la description
  (elle finit par partir de toute façon).
- **Relecture indépendante** (lecture seule) : aucun défaut sur la simulation ni sur la confiance accordée aux
  valeurs reçues ; trois défauts importants et huit mineurs. Corrigés ensuite par l'orchestrateur, non relus par
  un tiers : viseur rouge affiché alors qu'aucune unité ne pouvait viser la cible ; attaque-déplacement qui, avec
  le clic élargi, désignait une cible et laissait sur place les unités incapables de la viser (la visée y reste
  exacte, comme avant) ; un invité déjà « prêt » pouvait être lancé dans une partie dont l'hôte venait de changer
  les réglages (tout changement retire maintenant le « prêt » des invités) ; file pleine ; retrait depuis la
  fiche ; groupe enregistré pendant la cinématique du mode Surprises ; ouvrier voisin qui passait devant un
  chantier ; description du salon mal formée ; remise en place incomplète après l'essai.
- **Un échec isolé d'un essai ancien, non reproduit** : `testerGrandeCarteEnLigne()` 18 sur 19 au premier
  passage (« retour d'un invité : mêmes propriétaires d'extracteurs » : l'extracteur 73 au camp J chez l'hôte,
  encore neutre chez l'invité), puis 19 sur 19 sur page neuve. Forme nouvelle pour cet essai ; cause non
  cherchée (un ordinateur a sans doute capturé cet extracteur au moment de la comparaison) ; pendant ce
  passage, le volet était visible et neuf clics de souris y ont été relevés. Un verdict de `testerImmeubles()`
  rappelait un groupe par la touche « 1 » de la rangée du haut, supprimée : il passe maintenant par les
  fonctions du pavé numérique, sans changer ce qu'il vérifie.
- **Non vérifié** : tout ce qui demande une vraie souris ou un vrai clavier (la couleur et la lisibilité du
  viseur à l'écran, le confort du clic élargi, un vrai appui de 2 secondes : seules des touches fabriquées ont
  été essayées) ; un clavier de portable ; un vrai salon entre deux ordinateurs ; une partie en ligne jouée avec
  des collecteurs à 100 (l'essai vérifie qu'un collecteur de l'hôte charge 100 et que l'invité reçoit le
  réglage, pas une partie entière) ; `testerUltra()` pas rejoué.
- **Limites connues** : le viseur ne se met à jour que quand la souris bouge (un ennemi qui passe sous un
  pointeur immobile ne le fait pas rougir) ; le compteur du bouton d'avion de la fiche ne compte que la file de
  l'aéroport sélectionné ; chez un invité, le message « commande passée à un autre aéroport » s'affiche à
  l'envoi, avant la réponse de l'hôte ; verrouillage numérique éteint, les touches du pavé servent quand même
  aux groupes, donc plus au défilement ni au zoom pendant une partie ; un appui long sans unité sélectionnée
  laisse le groupe tel quel (pas de moyen de vider un groupe) ; l'ordinateur n'est réglé que pour des
  collecteurs à 50 ; dans l'écran « Héberger », changer une liste efface un pseudonyme tapé mais pas encore
  validé (défaut plus ancien, non corrigé).
- **Choix faits sans le propriétaire, à valider** : 26 pixels pour le clic élargi ; le clic élargi vaut aussi
  pour le clic droit (un clic droit à moins de 26 pixels d'un ennemi l'attaque, le viseur rouge le montre) mais
  pas pour l'attaque-déplacement ; le viseur ne rougit que si une unité sélectionnée peut vraiment attaquer la
  cible (plus pour un ouvrier seul) ; l'allure du viseur ; un dixième groupe sur la touche 0 ; le rappel au
  relâchement de la touche ; le pavé numérique pris même verrouillage éteint ; l'appareil commandé d'office dans
  l'aéroport le moins chargé, avec un message ; hélicoptères traités comme les avions ; réglages montrés aux
  invités dans le salon ; « prêt » retiré à chaque changement de réglage ; le texte de l'avertissement ; les listes du salon règlent les mêmes valeurs que l'écran d'escarmouche (un
  hôte qui avait choisi 100 pour ses parties en solo retrouve 100 dans son salon, et l'inverse).

### Lot « règles » (2 décembre 2026, `?v=54`) : unités d'un éliminé, riposte en route, dégâts des missiles

Trois des onze demandes du propriétaire du 28 novembre 2026 (ses mots entre guillemets), deuxième des quatre lots
qu'il a approuvés. **Ces règles changent le moteur à tous les niveaux.** Cahier des charges, relevé d'avant et
rapport de programmation (non publiés) : `travaux/regles/CAHIER-REGLES.md`, `MESURES-AVANT.md`,
`RAPPORT-PROGRAMMATION.md`. Publié le 2 décembre 2026 sur l'accord exprès du propriétaire (« Oui, publie »), après
le compte rendu des mesures et des choix à valider ; il joue en ligne avec des amis, chacun doit recharger la page.

- **Règle 1** (« lorsqu'un joueur perd (tous ses bâtiments sont détruits), ses unités meurent » ; cadrage approuvé :
  escarmouche et jeu en ligne, pas les missions) : à l'élimination d'un camp (`verifierEliminations`), après
  l'effondrement de ses galeries et le retour au neutre de ses extracteurs et immeubles, toutes ses unités meurent
  au même contrôle : fantassins, véhicules, ouvriers, collecteurs, réparateurs, hélicoptères, avions en vol,
  occupants d'immeuble (ressortis juste avant). Sans auteur : aucun point de commandement, aucune promotion ; ces
  morts n'entrent ni dans les « pertes » du camp ni dans les « ennemis détruits » des autres (`tuer(u, null,
  true)`). L'annonce d'élimination ajoute « Ses unités sont détruites. ». Jamais en mission (garde `!MISSION`, en
  plus du fait que la fonction n'y est pas appelée).
- **Règle 2** (« quand une unité se fait attaquer, elle défend automatiquement puis reprend son ordre » ; cadrage
  approuvé : seulement si l'agresseur est à sa portée, sans le poursuivre, y compris pendant un déplacement ou un
  repli ordonné) : une unité armée sous ordre de pur déplacement (`aller`, `occuper`) garde en mémoire, 4 secondes
  après son dernier coup, l'agresseur qui l'a touchée (`noterAgresseur`) ; tant qu'il est vivant, hostile, visable
  et à portée réelle, elle **tire en marchant** (`riposteEnRoute`) : même route, même vitesse, même cadence, jamais
  d'arrêt ni de poursuite. Hélicoptères compris. Ne changent pas : unité sans ordre (riposte et poursuite sous
  laisse, comme avant), ordre « attaquer » (elle garde la cible désignée), attaque-déplacement et chemins de
  mission (ils prenaient déjà des cibles), avions, ouvriers, collecteurs, réparateurs, unités sans arme, occupants.
  Vaut pour le joueur, l'invité (l'hôte simule) et l'ordinateur à tous les niveaux, missions comprises.
- **Règle 3** (« pour les missiles moyens, augmenter les dégâts à 1700 et pour le gros 2500 » ; puis « augmente
  dégât à 900 par missiles » pour Karsk) : Galerie Aiguille 1 200 → **1 700** ; Terrier des Brisants 600 → **900**
  par missile, donc 1 800 la salve ; missile lourd 2 000 et 1 800 → **2 500** pour les deux camps. Prix, durées,
  rayons et dispersion inchangés.
- **Ce qu'un missile détruit d'un coup** (mesuré par `testerRegles()`, tir au centre, cible à pleins PV) : le léger
  de l'Aiguille et la salve du Terrier détruisent caserne, usine (1 600), relais, dépôt, tourelle, bunker (1 300),
  batterie mixte, Parasol, radar, Zénith (1 100), extracteur tenu (1 200), immeuble occupé (1 500 ; les occupants
  sortent à la moitié de leurs PV) et une Galerie Aiguille ouverte (1 500). Survivent à un léger : l'aéroport
  (reste 200 à 300 PV), le QG (reste 1 200 à 1 300), le Terrier ouvert (reste 105 à 200). Le lourd détruit tout
  sauf le QG (reste 500). Avant le lot, un léger laissait 400 PV à l'usine, 100 au bunker, 300 à l'immeuble.
  **Asymétrie** : une Aiguille ouverte meurt d'une salve du Terrier, un Terrier ouvert survit au léger de
  l'Aiguille. Le propriétaire avait été prévenu le 28 novembre que les galeries deviendraient l'arme dominante ; à
  redire avec ce tableau.
- **Interrupteurs d'essai** (`REGLES`, `jeu.js` ; `avecRegles`, `reglesAnciennes` dans les outils) : toujours
  allumés en jeu, hors de portée du réseau et de l'adresse de la page. Éteints, avec les anciens dégâts, le moteur
  rejoue exactement la version 53.
- **Références** (vues par l'orchestrateur, code final, pages neuves, premier appel) : règles éteintes, les six
  références sont identiques à la version 53 (`7d442efb`, `2f6c871f`, `4864d7fc`, `e9dcb24e`, `a83f12c2`,
  `7eed3271`) : rien d'autre n'a bougé. Règles allumées : **une seule change, la partie à quatre camps,
  `2f6c871f` → `8677a6d5`** (vue deux fois), à cause de la règle 2 (règle 2 seule éteinte : `2f6c871f`, vu par
  l'orchestrateur). Les cinq autres restent. Explication, en partie déduite : dans le duel, un compteur posé dans la
  page relève 0 pas de riposte en route (vu) ; pour les quatre autres, l'empreinte égale le laisse déduire ; aucun
  camp n'y est éliminé avec des unités vivantes (0 mort de règle 1, rapporté par l'agent) et aucun missile ne part
  (la règle 3 n'y joue pas). Elles ne prouvent donc rien sur les règles 1 et 3 : seuls les essais le font.
- **Missions** : les huit empreintes à 60 s sans joueur (graine 7) sont identiques à la version 53, règles
  allumées (vues par l'orchestrateur) ; `testerMission(60)` identique sur les huit (rapporté par l'agent). Le
  début des missions ne change donc pas ; la suite d'une mission peut changer dès qu'une unité en déplacement
  riposte (non mesuré au-delà d'une minute).
- **Pourquoi une partie entière diverge** : la riposte ne change ni la route ni la vitesse de l'unité qui tire
  (verdicts, Grêle comprise), mais un tir de roquette consomme des tirages au hasard, ce qui décale les recalculs
  de chemin des autres unités. Trouvé par le relecteur ; accepté.
- **Mesures sur des séries à graine fixe** (rapportées par l'agent, non rejouées par l'orchestrateur) :
  - Ultra, seize parties `mesureAssauts` (Port-Calmes et Gorges, graines 1 à 4), avant → après : replis **sans
    motif 1 → 1** ; replis 13 → 23 ; va-et-vient 41 → 64 (surtout deux parties Ultra contre Ultra devenues plus
    longues) ; Ultra contre Difficile : 7 victoires sur 8 → 5 sur 8 (deux défaites sur Gorges, graines 3 et 4).
    Huit parties ne permettent pas de conclure sur la force ; à surveiller.
  - Variante « l'unité s'arrête pour tirer » (`REGLES.riposteArret`, gardée comme variante d'essai) : replis 5,
    va-et-vient 30, mêmes deux défaites, et `testerUltra()` 5 cas sur 7 contre 6 sur 7 : non retenue.
  - Missiles : les parties ordinaires d'ordinateurs ne tirent presque jamais (0 missile sur six parties, 3 sur six
    autres). Sur douze parties où chaque camp reçoit sa galerie au départ : anciens dégâts 97 légers et 26
    bâtiments détruits par missile ; nouveaux dégâts 91 légers et **41** bâtiments (0,27 → 0,45 par missile), dont
    4 Aiguilles détruites par une salve (0 avant). Aucun lourd tiré : rien de mesuré en partie sur le 2 500.
    Contrôle anti-triche `inexplique` : 0 partout. Durées et vainqueurs changent sans tendance lisible.
- **Verdicts d'essai adaptés** (cinq, tous confirmés par le relecteur comme les seuls changés) : trois échanges de
  chiffres (lourd 2 500 des deux camps, étiquette « lourd, 2500 dégâts ») ; `testerImmeubles`, « camp éliminé » :
  les occupants sortent puis meurent, immeuble neutre à PV gardés (l'ancien verdict reste joué règle éteinte) ;
  `testerGaleries`, contre-tir de Difficile : la galerie visée (Aiguille, 1 500 PV) est maintenant détruite par la
  salve (900 + 600) au lieu de se refermer ; la destruction n'est acceptée que si elle vient des seuls impacts du
  contre-tir, tous datés avant la fermeture prévue, dégâts égaux aux PV d'avant (`critereContreTir`, avec neuf
  mutations qui doivent échouer). Rien d'autre n'est assoupli.
- **Échec assumé** : `testerUltra()` sur Port-Calmes, 2 sur 3 : le cas « UU H(J) g1 » échoue (2 va-et-vient,
  collecteur bloqué 286 s d'affilée). Diagnostic de l'agent : deux collecteurs du camp I coincés l'un contre
  l'autre au pied de leur dépôt, sans unité armée ni agresseur autour ; le blocage tient encore quand on coupe la
  règle 2 en cours de route (278 s) et existe sans elle sur d'autres graines (37 et 62 s). C'est un défaut d'Ultra
  déjà présent, sur lequel la partie, devenue différente, retombe. Non corrigé (hors lot). Sur Gorges, 4 sur 4 : le
  cas « pas irrégulier 101 », en échec depuis la version 51, passe. Bilan 6 cas sur 7, comme avant, pas les mêmes.
- **Vu passer par l'orchestrateur**, code final, pages neuves : `testerRegles()` 28 sur 28 (page
  `?verif&carte=couronneVarenne`) ; `testerDefense()` 84 sur 84 ; `avecGraine(7, () => testerGaleries())` 73 sur
  73 (un verdict de mutations ajouté) ; `testerExtracteurs()` 29 sur 29 ; `testerImmeubles()` 47 sur 47 ;
  `testerConfort()` 69 sur 69 ; `testerUltra()` 2 sur 3 et 4 sur 4 ; en ligne `testerReglesEnLigne()` 7 sur 7
  (`?echo&perte=0&verif`) et 8 sur 8 sur la Couronne (avec un occupant d'immeuble), `testerGaleriesEnLigne()` 19
  sur 19, `testerDefenseEnLigne()` 21 sur 21, `testerGrandeCarteEnLigne()` 19 sur 19, `testerImmeublesEnLigne()`
  17 sur 17, `testerConfortEnLigne()` 12 sur 12 ; console lue sans erreur sur deux de ces pages seulement
  (`testerConfort`, grande carte en ligne) ; rendu de la vitrine sans erreur avec la
  visée de riposte forcée sur toutes les unités.
- **En ligne** : `reseau.js` inchangé, `PROTO` reste 2. L'hôte applique les trois règles ; chez l'invité, les
  unités d'un éliminé tombent à 0 en deux instantanés (12 unités, rapporté), effectifs égaux hôte et invité
  pendant tout l'essai, camp repris par l'ordinateur compris ; un invité éliminé devient spectateur. Chaque
  joueur doit recharger la page : un invité resté en version 53 afficherait les anciens dégâts sur ses fiches.
- **Relecture indépendante** (lecture seule) : aucun défaut bloquant. Corrigé ensuite par l'agent, non relu par
  un tiers : à l'image, fantassin, hélicoptère et drone tiraient de côté en marchant (`viseActif`,
  `r3d-unites.js`, `u.riposteT`) ; chez l'invité, les occupants d'un éliminé disparaissaient sans effet de mort ;
  agresseur oublié à l'entrée et à la sortie d'un immeuble ; deux verdicts toujours vrais ; outils de mesure qui
  comptaient les morts de la règle 1 comme des pertes ; commentaires devenus faux. Cette troisième passe n'est pas
  écrite dans `RAPPORT-PROGRAMMATION.md` (il s'arrête à la seconde, § 13 : l'agent a été interrompu) ; les chiffres
  des séries d'Ultra ci-dessus datent d'avant la correction des outils de mesure et n'ont pas été rejoués après.
- **Statistiques de fin chez l'invité** : lu dans le code, pas joué : elles viennent de l'hôte dans le message de
  fin, l'invité ne compte rien lui-même quand une unité disparaît.
- **Non vérifié** : le jeu à la souris et à l'œil (allure du tir en marchant, des dizaines d'explosions à
  l'élimination) ; un vrai salon entre deux ordinateurs ; un joueur humain face à ces règles ; le missile lourd en
  partie ; la force d'Ultra sur un grand nombre de parties ; les missions au-delà d'une minute ; chez l'invité,
  l'orientation du tireur en marche (elle suit ce que l'hôte envoie, rien n'a été ajouté) ; le mode Surprises
  au-delà d'un verdict (alliance en cours, un camp éliminé perd ses unités, pas les envahisseurs).
- **Limites connues** : avec une arme rapide et un pas de temps irrégulier, la riposte perd quelques tirs, comme
  le tir à l'arrêt (mesuré seulement avec le Bastion) ; une unité sous ordre « attaquer » ne riposte pas à un autre
  agresseur ; la Grêle riposte mais ses roquettes ne touchent pas une cible qui bouge ; les deux collecteurs
  d'Ultra qui se coincent au dépôt.
- **Choix faits sans le propriétaire, à valider** : tir en marchant plutôt qu'arrêt pour tirer (un repli ordonné
  ne reste pas cloué devant un bunker) ; mémoire de 4 secondes ; riposte aussi pendant l'ordre « occuper » ; pas
  de riposte sous l'ordre « attaquer » ; la règle 1 vaut même si un coéquipier est encore en vie (lecture
  littérale de sa phrase) ; les avions en vol, collecteurs, ouvriers et occupants d'immeuble meurent aussi ; ces
  morts hors statistiques de fin et sans points ; le texte ajouté à l'annonce ; 2 500 pour le lourd des deux
  camps ; publier malgré l'échec assumé du cas d'Ultra.
- **À savoir pour la suite** : le lot suivant (allure des galeries) portera la durée du tir d'une galerie de 17,5
  à 19,5 s ; rien n'a été touché à cette durée ici. Pistes : le blocage de collecteurs d'Ultra au dépôt ; un
  miroir Ultra contre Difficile sur plus de parties.

### Lot « allure des galeries » (2 décembre 2026, `?v=55`) : galeries enterrées sous une trappe, cycle de 19,5 s

Huitième des onze demandes du propriétaire du 28 novembre 2026, troisième des quatre lots qu'il a approuvés : « Pour
les bâtiments lanceurs de missiles, ceux-ci doivent être cachés dans le sol. Une fois que tu lances, une trappe
s'ouvre en deux et se déploie à 180 degrés. Il tire puis le bâtiment rentre dans le sol. Lorsque la trappe s'ouvre,
mettre un petit effet de fumée. Aussi un peu de fumée avant que le missile décolle. Ce bâtiment peut uniquement être
attaqué quand il sort du sol. » Ses décisions du 2 décembre (dessin en quatre étapes et animation en coupe
approuvés) : fermée, une trace discrète au sol aux couleurs du camp ; Karsk, trappe plus large et deux lanceurs côte
à côte ; « on peut ajouter 1 seconde pour l'ouverture et une seconde pour la fermeture », « 19.5 de vulnérabilité ».
Cahier des charges, relevé d'avant et rapport de programmation (non publiés) : `travaux/galeries-allure/`
(`CAHIER-ALLURE.md`, `MESURES-AVANT.md`, `RAPPORT-PROGRAMMATION.md`) ; images : `travaux/galerie/images/final-*`.
**Ce lot change une règle** (la durée du cycle de tir), pas seulement l'image.

- **Le cycle de tir passe de 17,5 à 19,5 s** (`CYCLE_GALERIE`, `jeu.js` ; copie dans `r3d-batiments.js`, un verdict
  vérifie que les deux tables sont égales). Jalons, avant → après : ouverture de la trappe 0 → 3 devient 0 → 4 ;
  sortie des lanceurs finie à 6 → 7,5 ; verrouillage 8 → 8,5 ; **départs 9,5 et 10,1 → 10,5 et 11,1** (écart de
  0,6 s gardé) ; attente du lanceur vide jusqu'à 12 → 12,5 ; rentrée finie à 15 → 16 ; **fermeture 17,5 → 19,5**.
  Vol inchangé (5 s, lourd 8 s). L'animation montrée au propriétaire disait « tir à 9 s » parce qu'elle partait d'un
  tir à 8 s ; le vrai cycle tirait à 9,5 s : retenu, une seconde de plus avant le départ et une après.
- **Ce qui bouge pour le joueur** : le missile part une seconde plus tard (10,5 s après l'ordre) ; la galerie reste
  exposée deux secondes de plus ; impacts à 15,5 / 16,1 s (lourd 18,5 s) ; la fenêtre d'interception (de l'ordre de
  tir au départ) dure 10,5 s au lieu de 9,5 ; l'ordinateur peut contre-tirer sur une galerie ouverte s'il donne
  l'ordre dans les 3,5 s (un missile) ou 2,9 s (deux), au lieu de 2,5 et 1,9 ; ses ripostes par pouvoir ont 2 s de
  plus. Nouveau et non compensé : un missile lourd ordonné dans la première demi-seconde d'une ouverture adverse
  atteint la galerie encore ouverte (18,5 + 0,5 < 19,5 ; avant, 17,5 = 17,5 : impossible). Le contre-tir de
  l'ordinateur n'emploie que des légers ; son tir ordinaire au lourd peut, lui, tomber sur ce cas (lu par le
  relecteur, pas vu en partie).
- **Moteur** : seuls les nombres de `CYCLE_GALERIE` et des textes changent (fiches « vulnérable 19,5 s »,
  commentaires). Tout le reste en dérive déjà (`delaiTirGalerie`, `resteOuvertureGalerie`, propositions
  d'interception, fiche, infobulle « Tirer », notification « départ dans 10,5 s »). `galerieFermee` n'est pas
  touchée. `reseau.js` : un commentaire (l'âge du cycle, u16 en 1/50 s, contient 19,5 s = 975) ; `PROTO` reste 2.
- **Image** (`r3d-batiments.js`) : l'ancien abri (butte, portail, rideaux, rails, chariots) est supprimé. Les deux
  galeries sont une dalle basse au ras du sol, liserée à la couleur du camp, avec deux vantaux blindés, joint
  central sombre, bandes de danger, grilles d'aération, emblème. À l'ordre de tir les vantaux pivotent de 180°
  autour de leur charnière extérieure et se couchent à plat ; une table élévatrice monte de la fosse (4 → 8,5 s)
  avec le missile déjà en position de tir (léger penché vers le nord, lourd vertical) ; elle redescend (12,5 → 16 s)
  et la trappe se referme (16 → 19,5 s). Terrier des Brisants : trappe plus large, deux tables côte à côte ; un
  léger seul part du rang 0 ; le lourd, des deux camps, d'une table unique (au centre chez Karsk). Le terrain n'a
  pas de trou : la fosse est un bloc sombre au niveau de la margelle, les pièces sous le sol sont cachées par le
  terrain. Emprise 3 × 3 et réduction de 10 % inchangées. Missiles (léger et lourd) repris tels quels.
- **Image et règle coïncident** : la pose est une fonction pure, `R3D.Batiments.poseTrappe(galT, galN)`. Elle n'est
  « fermée » que si `galT` est nul, donc exactement quand `galerieFermee` est vraie ; dès que `galT` est un nombre
  (0 compris, et au-delà de 19,5 chez l'invité qui attend l'annonce de l'hôte) les vantaux sont entrouverts d'au
  moins 3 % (environ 5°). Ouverture qui démarre vite, fermeture qui finit vite. Deux verdicts nouveaux, à pas de
  temps irrégulier : chez l'hôte (`testerGaleries`) et chez l'invité (`testerGaleriesEnLigne`, 1 766 poses
  comparées, 0 désaccord). Preuve par retrait : plancher mis à 0, seuls ces verdicts échouent (vu par l'agent et
  par le relecteur). Limite : ils vérifient la fonction de pose, pas le dessin qui s'en sert.
- **Fumées** (`r3d-effets.js`, système de particules existant, `emettreFumeeGrise`) : nuage à l'ouverture de la
  trappe, fumée au pied du lanceur de 8,5 s au départ, souffle léger à la fermeture. Déclenchées par franchissement
  de seuil, état par bâtiment côté rendu (`s.galPrec`) : rien à `dt = 0`, rien si le temps saute de plus de 0,5 s
  ou recule, rien en chantier ni en vignette ; densité selon la qualité. Rien ne passe par le moteur ni le réseau.
- **Départ du missile en vol** : `nouveauMissile` prend son point de départ dans le modèle
  (`R3D.Batiments.departGalerie`), plus dans des nombres écrits en dur ; les anciens points (au sud de l'ancien
  abri) ont été retirés après la relecture. Sans saut de position entre le missile posé et le missile en vol (vu
  par l'agent à 0,002 s du départ).
- **Poids** (appels de dessin / triangles, relevés par l'agent) : Aiguille fermée 4 / 1 992 → 4 / 798, à 9 s
  7 / 2 894 → 7 / 1 368 ; Terrier fermé 4 / 2 510 → 4 / 934, à 9 s 10 / 4 202 → 10 / 1 962. Mêmes appels, environ
  moitié moins de triangles.
- **Références** (vues par l'orchestrateur, code final, pages neuves, serveur sans cache) : les six empreintes
  sont identiques à la version 54 (`7d442efb`, `8677a6d5`, `4864d7fc`, `e9dcb24e`, `a83f12c2`, `7eed3271`). Celle
  qui joue avec la case cochée (`e9dcb24e`) ne change pas parce qu'aucun missile n'y est tiré : **elle ne prouve
  rien sur les 19,5 s**. Case décochée, rien ne s'exécute du changement.
- **Série « missiles »** (douze parties d'ordinateurs avec galeries données au départ, 900 s ; rapportée par
  l'agent, cinq parties sur douze rejouées par l'orchestrateur avec les mêmes empreintes : `42d4e7f7`, `24d42fed`,
  `4d2f152c`, puis `4a5d8d28` et `507e2c68` après la retouche de la fumée) : avant → après, **91 → 86 missiles légers partis, 41 → 33 bâtiments détruits par missile**, aucun
  lourd, contrôle anti-triche à 0. Les douze empreintes changent toutes (attendu : chaque tir part une seconde plus
  tard) et sont identiques avant et après le changement d'image (le rendu ne touche pas au moteur). Douze parties
  ne permettent pas de dire si les galeries sont devenues moins fortes.
- **Verdicts d'essai adaptés** : seuls les chiffres du cycle sont échangés (départs, impacts, fermeture, bornes
  +1 ou +2 s selon le jalon) ; les essais de limite du contre-tir sont déplacés à la nouvelle limite (3,3 / 3,7 s
  et 2,8 / 3,2 s, même écart qu'avant), aucun n'est supprimé. Tableau complet dans le rapport de programmation. Le
  relecteur les a relus un à un : aucun assouplissement. Un cas à connaître : les boucles de `testerDefense`
  passent de 17,6 à 18,6 s (et non 19,6) parce que le résultat d'interception n'est lisible que 6 s ; aucun de ces
  verdicts ne lit la fermeture.
- **Vu passer par l'orchestrateur**, code final, pages neuves : `avecGraine(7, () => testerGaleries())` 75 sur 75
  (73 + tables du cycle + image ⇔ règle) ; `avecGraine(7, () => testerDefense())` 84 sur 84 ; `testerRegles()` 28
  sur 28 ; `testerImmeubles()` 47 sur 47 ; `testerExtracteurs()` 29 sur 29 ; en ligne `testerGaleriesEnLigne()` 20
  sur 20 (19 + image ⇔ règle chez l'invité) et `testerDefenseEnLigne()` 21 sur 21, console sans erreur sur la
  première ; puis, après la retouche de la fumée au pied : `testerGaleries()` 75 sur 75 de nouveau,
  `testerConfort()` 69 sur 69 (fenêtre 1280 × 800), `testerUltra()` sur Port-Calmes 2 sur 3 (même échec assumé
  « UU H(J) g1 », mêmes empreintes `7b67691c`, `3f999e8d`, `c01d130b`), en ligne grande carte 19 sur 19,
  immeubles 17 sur 17, règles 7 sur 7, confort 12 sur 12 (ce dernier à la suite de `testerConfort()` sur la même
  page). **Rapporté par l'agent, non rejoué par l'orchestrateur** : `testerUltra()` sur Gorges, 4 sur 4.
- **Vu en image par l'orchestrateur** (captures dans le jeu, Port-Calmes, 1280 × 800 ; celles marquées `v2-`
  refaites par lui sur le code final, avec un vrai ordre de tir) : tir du léger de Halden et départ de son lourd,
  lourd de Karsk sorti, vignettes des deux camps, nuit (Halden fermée), décombres (Karsk), qualité Basse (Halden),
  Aiguille et Terrier
  fermés à la caméra habituelle, ouverture avec fumée, lanceurs sortis, chantier (grue et échafaudage). Vus par
  l'agent seulement : tir, salve, lourd, fermeture, états abîmé et critique, décombres, nuit, qualité Basse,
  fantôme de placement, vignette, clic réel sur la galerie fermée, terrain en pente.
- **Relecture indépendante** (lecture seule) : aucun défaut bloquant. Corrigé ensuite par l'orchestrateur : accents
  encodés deux fois dans neuf lignes de commentaires neufs ; anciennes branches de `nouveauMissile` devenues
  fausses, retirées. Laissé tel quel : `R3D.Batiments.reglageTrappe` (crochet d'essai qui donne l'objet de réglage
  de la pose, modifiable depuis la console ; il ne change que l'image).
- **En ligne** : l'hôte applique la durée ; un invité resté en version 54 verrait la trappe fermée deux secondes
  trop tôt et des décomptes faux : chaque joueur doit recharger la page. Jamais essayé entre deux versions.
- **Limites connues** : au départ, le missile léger bascule d'un coup de « penché vers le nord » à « vers la
  cible » (le vol existant n'est pas modifié ; visible de près, à peine à la caméra habituelle) ; la fumée au pied
  du lanceur de Halden se voyait à peine : retouchée par l'orchestrateur après la relecture (émise au bord
  extérieur de la table, plus haut, plus fournie chez Halden ; rendu seul), vue ensuite en image pour le léger et
  le lourd des deux camps (`travaux/galerie/images/v2-*`), console sans erreur ; le volume
  de clic est bas (3,6 de haut) : on clique la dalle, pas le missile dressé ; à l'état abîmé, feu et fumée partent
  du centre de la trappe ; la galerie n'a aucun feu de nuit (le liseré de camp suffit, d'après les captures de
  l'agent).
- **Non vérifié** : le jeu à la souris et à l'œil par un humain ; d'autres cartes que Port-Calmes à l'image ; un
  écran plus petit que 1280 × 800 ; un vrai salon entre deux ordinateurs ; le missile lourd en partie
  d'ordinateurs ; l'effet des 19,5 s sur la force des galeries au-delà de douze parties.
- **Choix faits sans le propriétaire, à valider** : le minutage détaillé (départ à 10,5 s plutôt que 9 s) ; l'écart
  de 0,6 s gardé entre les deux missiles de Karsk (l'animation montrée disait 1 s) ; vantaux gris moyen ; parvis
  de béton réduit et terni ; missile léger penché vers le nord ; lourd de Karsk au centre ; pas de feu de
  balisage ; plancher de 3 % sur les vantaux ; fumées (quantité, couleur) ; `PROTO` inchangé ; ne rien compenser
  pour le cas du lourd dans la première demi-seconde.
- **Publication** : le 2 décembre 2026, sur l'accord exprès du propriétaire (« Oui, publie »), après qu'il a reçu
  les captures ; commits `4f8b90d` et `65c0c63`. Vu après l'envoi : la page en ligne porte 21 balises `?v=55` et
  plus aucune `?v=54`, et le `jeu.js` servi est identique au fichier du dépôt. Aucun essai n'a été rejoué sur le
  site lui-même. Chaque joueur doit recharger la page : un invité resté en version 54 voit la trappe se fermer
  2 secondes trop tôt.

### Guide du jeu (9 décembre 2026, `?v=62`)

Demande du propriétaire, mot pour mot : « Je souhaite aussi un bon guide illustré qui explique toutes les
possibilités, usages des bâtiments et interactions, téléchargeable depuis le menu principal ».

- **Fichier** : `guide-du-jeu.html` à la racine (environ 2 Mo), une seule page HTML autonome, images intégrées.
  Choix du format (fait sans le propriétaire, à valider) : HTML plutôt que PDF, parce qu'il s'ouvre dans tout
  navigateur sans Internet, se lit aussi sur un téléphone, et s'imprime en PDF depuis le navigateur (une mise en page
  d'impression est prévue) ; et parce que le poste n'a aucun outil pour fabriquer un PDF.
- **Bouton** : « Guide du jeu » dans le menu d'accueil (`front-de-sel.html`, sous les trois cartes Campagne /
  Escarmouche) : un lien `download` vers `guide-du-jeu.html` (nom proposé : `Guide-Ordre-and-Command.html`). Tous les
  `?v=` passés de 61 à 62. **Conséquence** : les sauvegardes faites en version 61 (jamais publiée) s'affichent
  « ancienne version, non reprenable ».
- **Contenu** (18 chapitres) : menu et cartes, écran de jeu, les deux camps, ressources (réserves, points, pétrole,
  électricité, données), tous les bâtiments et toutes les unités avec chiffres et image 3D, qui bat qui, réparation et
  ravitaillement, pouvoirs et mode Surprises, galeries et défense antimissile, brouillard et satellites, pompes et
  immeubles, bâtiments d'IA, réglages d'escarmouche, commandes, sauvegarde, jeu en ligne, limites.
- **Fabrication** (outils de travail, non publiés : `travaux/` est ignoré par git) : texte dans
  `travaux/guide/guide-source.html`, images dans `travaux/guide/captures/` (21 captures) et `travaux/guide/vignettes/`
  (84 vignettes), puis `python travaux/guide/fabrique_guide.py` (variable `REGLE_LABO` : la phrase sur les centres
  de données sans laboratoire, voir plus bas) refait `guide-du-jeu.html` et y écrit le numéro de version.
- **Images** : captures réelles du jeu, prises avec le navigateur intégré sur le serveur local sans cache (port 8768),
  fenêtre 1280 × 800 réduite à 800 × 500 par l'outil de capture. Les scènes ont été **montées par script** pour aller
  vite (bâtiments posés finis par `creerBatiment`, réserves portées à 30 000, unités placées par `creerUnite`, horloge
  avancée à la main) ; le guide le dit. Les images des tableaux sont les vignettes que le jeu fabrique lui-même
  (`R3D.Vignettes`), envoyées au serveur d'aperçu (`POST /capture`). Aucune image d'un autre jeu.

**Vérifié** (9 décembre 2026) :
- Les chiffres du guide relus dans `jeu.js` (`UNITES`, `BATIMENTS`, `FACTIONS`, `POUVOIRS`, `DIFFICULTES`,
  `CYCLE_GALERIE`, `EXTRACTEUR`, `IMMEUBLE`, `BROUILLARD`, `CALCUL`, `POP_PAR_CAMPS`, `TEXTE_COMMANDES`, aura, points de
  commandement, électricité, paiement à la commande, rangs vétéran / élite, durée de vol du missile lourd, cibles des
  fantassins) et les réglages de `front-de-sel.html` ; le jeu en ligne d'après le salon (`jeu.js`, cases de l'hôte)
  et `reseau.js`.
- **Repris des notes, non relus dans le code** : règles détaillées des immeubles (réparation seulement occupé,
  sortie à mi-PV, occupation par Difficile et Ultra), règles de la sauvegarde (emplacement automatique toutes les
  5 minutes : constante lue dans `sauvegarde.js`, le reste non), 10 000 par champ de minerai, rayon de 320 px des
  réparateurs sans ordre, délais de reconnexion en ligne, instant d'arrivée du vaisseau (4e à 7e minute).
- Page `front-de-sel.html` rechargée en v62 : toutes les balises en `?v=62` (`VERSION_FICHIERS` = 62), bouton présent
  dans l'écran d'accueil, attribut `download`, adresse servie (200, 2 Mo), un clic ne quitte pas le menu, **aucune
  erreur dans la console**.
- `guide-du-jeu.html` ouvert dans le navigateur intégré : 63 images toutes chargées, 18 chapitres, aucun lien du
  sommaire cassé ; tableau des bâtiments vu à l'écran.

**Non vérifié** :
- Le téléchargement dans un vrai navigateur (Chrome, Edge), en local et sur GitHub Pages. (Dans le navigateur
  intégré, **vérifié** : un clic sur le bouton envoie `GET guide-du-jeu.html` (200), la page reste sur le menu, et le
  fichier `Guide-Ordre-and-Command.html` est arrivé dans le dossier du jeu, identique octet pour octet à
  `guide-du-jeu.html` ; cette copie d'essai a ensuite été supprimée.)
- Relecture après le premier commit : cinq phrases corrigées d'après le code (les mitraillettes tirent sur les
  avions, seuls les bazookas ne les visent pas ; rangs vétéran / élite ; vol de 8 s du missile lourd ; légende des
  images des bâtiments).
- L'impression en PDF ; l'affichage sur téléphone ; une relecture complète par un joueur.
- Les captures ne montrent pas une partie jouée à la souris.

**Règle « centres de données sans laboratoire »** : absente du code lors des deux premiers commits du guide (v62) ;
ajoutée ensuite en v63 (voir « Règle du laboratoire » ci-dessous), et le guide refait avec elle.

### Lot IA 6 : l’ordinateur se sert des bâtiments d’IA (12 décembre 2026, `?v=70`, non publié)

Sixième lot des « bâtiments d’IA », programmé après le lot IA 7 (accord du propriétaire : « Oui, après le lot 7 »).
Cahier `lot-ia-6-cahier.md` (dossier de notes des sessions) ; les douze recommandations du cahier acceptées le
11 décembre 2026 (« ok pour tes proposition »). Réglage « Bâtiments d’IA » coché seulement : décoché, rien ne change
(duel de référence `30e17252` identique).

- **Où** : `modelesIA(id)` est appelée par `majIACamp` **après** la réflexion ordinaire de l’ordinateur, sur le vrai
  tableau des entités, même pour un ordinateur aveugle (brouillard) : un black-out de zone, le pare-feu et « Couper un
  vol » lisent `ents` ; décider pendant la réflexion aveugle aurait changé leurs effets. Ce que l’ordinateur aveugle ne
  voit pas, il ne le vise pas (règle des attaques, `empechementCibleAttaque`).
- **Par les ordres du joueur** : tout passe par `executerOrdre` (`construire`, `rechercherModele`, `gardeFou`,
  `attaqueModele`, `defenseModele`) ; l’ordinateur interroge d’abord les fonctions pures (`empechement…`) et ne donne
  pas d’ordre refusé. Mêmes prix, mêmes recharges, mêmes règles. Aucun tirage au hasard (choix par score, puis dans
  l’ordre du tableau des entités).
- **Par niveau** (`IA_MODELES` ; niveaux, plafonds, rythmes et délais du cahier ; début et épargne choisis au lot, le
  cahier ne les fixant pas ; épargne réglée le 17 décembre 2026, voir « Ordinateur plus agressif » dans « Reste à faire, phase B ») :
  - Facile : ni bâtiment, ni recherche, ni attaque ; s’il tient un laboratoire (camp confié en ligne), il pose ses
    garde-fous (à 50) et se défend.
  - Normale : à partir de 300 s (480 s jusqu’au 16 décembre 2026) ; centrale(s), laboratoire, un centre, jusqu’à G2 ; Black-out seulement, au plus une
    attaque toutes les 180 s, plafond de dérive 70 ; un garde-fou à 50 ; « Redémarrer » au bout de 10 s (laboratoire,
    défense retournée, usine, caserne, aéroport seulement), « Couper un vol » au bout de 15 s.
  - Difficile : à partir de 300 s (420 s jusqu’au 16 décembre 2026) ; deux centres, jusqu’à G3 ; les cinq attaques, au plus une par 60 s, plafond 80
    (70 pendant un assaut) ; trois garde-fous, le premier avant G3, puis à 40 ; « Redémarrer » au bout de 4 s,
    « Couper » tout de suite.
  - Ultra : comme Difficile, garde-fous à 30, attaques au rythme des seules recharges, « Redémarrer » tout de suite ;
    jamais de chantier sous la menace (`batimentPermisUltra`).
  - Pas de délégués pour l’ordinateur.
- **Étapes** (`etapeModelesIA`, lecture seule) : garde-fou dû ; sinon centrale, laboratoire, puis G1, centre 1, G2,
  centre 2, G3 selon le niveau, chacune seulement avec le courant qu’elle demande (`2 + MODELES[g].elec + 3 × centres`
  contre la production des centrales, chantiers compris) ; sinon une centrale d’abord. Le courant de ce qui est déjà
  acquis est contrôlé aussi : une centrale perdue est rebâtie, même le programme fini. Un bâtiment dont la condition
  manque (la centrale demande une usine) n’est pas une étape : ni ordre refusé, ni épargne. Une construction à la fois
  (aucun autre chantier du camp), par un ouvrier libre ; la centrale près de l’eau si une place existe à moins de
  600 px du QG (`placeCentraleEauIA`, +3).
- **Épargne** (`epargneModelesIA`, appelée par `economieIA`) : 8 (Normale), 16 (Difficile), 12 (Ultra) crédits par seconde (2 à 4 avant le 17 décembre 2026) mis de côté pour la prochaine
  étape (au plus son prix et ce que les réserves couvrent), gardés avec les épargnes d’avant (collecteur, galerie,
  défense, projet lourd). Rien n’est retenu quand l’armée de l’ordinateur est en retard (`enRetardIA`), sauf pour un garde-fou dû, ni quand
  l’étape attend autre chose que l’argent (ses données, un autre chantier du camp, un ouvrier libre, Ultra sous la
  menace).
- **Achats** (cahier § 2.2) : l’ordinateur n’achète une étape, et ne lance une attaque, que sur les réserves au-delà de
  ce que gardent les autres épargnes (collecteur, galerie, défense, projet lourd : `M.garde`, relevé par
  `epargneModelesIA`). Porte « armée » du cahier (§ 2.1, « Quand », `IA_MODELES[…].armee`) : Difficile n’achète que
  ses garde-fous quand son armée est en retard ; Ultra, quand il est menacé ; Normale, jamais bloquée. Quand
  `economieIA` s’arrête faute de collecteur (aucune dépense permise), ni étape ni attaque de modèle pour cette
  réflexion (`modelesBloquesIA`). Les défenses de modèle (« Redémarrer », « Couper un vol ») restent sur les réserves
  entières, sans garde : le cahier (§ 2.6) ne leur met aucune condition (choix gardé à la seconde relecture de Fable).
- **Attaques** (`attaquesModelesIA`, une au plus par réflexion) : 1) parade, Black-out sur le laboratoire d’un camp
  qui nous attaque ; 2) en assaut (trois unités armées au moins à moins de 700 px d’un bâtiment ennemi connu) :
  Black-out de zone (trois bâtiments touchés au moins), prise de contrôle de la défense la plus proche de nos unités,
  brouillage d’un camp au contact (radar ou lanceur), Black-out d’une défense ; 3) sinon : Vol de ressources contre le
  camp qui a le plus de collecteurs connus (deux au moins), puis Black-out d’une usine, caserne ou aéroport qui produit
  (le camp visé par nos vagues d’abord). Jamais pendant son incident, ni laboratoire à l’arrêt, ni au-delà du plafond
  de dérive.
- **Défenses** (`defensesModelesIA`) : « Redémarrer » le bâtiment arrêté (jamais par son propre incident) ou retourné
  le plus urgent (laboratoire, défense retournée, usine, caserne, aéroport, centrale, le reste) au bout du délai du
  niveau ; « Couper un vol » au bout du délai du niveau.
- **Dérive** (question 6) : le gel du lot IA 7 est **levé** (`majDerive`) ; la dérive d’un camp de l’ordinateur monte
  par la même règle que celle d’un joueur. Les incidents de l’ordinateur sont acceptés (question 9).
- **Trêve du mode Surprises** (question 8) : `arreterAttaquesModeleTreve`, appelée par `conclureAlliance` réglage
  coché : arrêts, défenses retournées, vols et brouillages en cours entre camps devenus alliés s’arrêtent (jamais un
  arrêt d’incident).
- **Infobulle** (question 10) : « laboratoire à l’arrêt : incident du modèle » seulement si le laboratoire est arrêté
  par l’incident (`laboArretIncident`), plus seulement parce qu’un incident est en cours.
- **État** : `etatIA(id).modeles = {ep, epT, attT, arrets, volT, garde, retard}` (nombres, numéros et un booléen), créé à la première
  réflexion réglage coché ; sauvegardé avec `etatsIA`, contrôlé à la reprise (`sauvegarde.js` : « état de l’ordinateur
  illisible »).
- **Interrupteur d’essai** `etatIA(id).sansModeles` (posé par les outils de mesure seulement) : le camp joue comme
  avant le lot.
- **Textes** : case du menu (« L’ordinateur s’en sert aussi (sauf en Facile)… »), phrase du salon
  (`PHRASE_CALCUL_SALON`), guide illustré (§ des bâtiments d’IA, de la dérive et des délégués). « Le camp Bleu » dans
  les messages : c’était déjà le cas (`nomAttaquant`), rien à changer (question 11).

**Attentes retournées** (accord du propriétaire, questions 1 et 6 ; aucune relâchée) :
- `testerBatimentsIA` § 9 : à 300 s, réglage coché, toujours aucun bâtiment d’IA et l’empreinte `30e17252` (l’ordinateur
  ne commence qu’à 300 s, 420 s avant le 16 décembre 2026 : la partie s’arrête juste avant sa première étape) ; l’inverse, une partie de 900 s où il bâtit, est au § 17.
- `testerBatimentsIA` § 16 et `testerBatimentsIAEnLigne` § 9 : la dérive d’un camp de l’ordinateur **monte** par la même
  règle que celle du joueur ; mutations « gel remis », « gel remis hors ligne » et « dérive de l’ordinateur de nouveau
  gelée » (en ligne).

**Essais ajoutés** (`testerBatimentsIA` § 17, 64 attentes dont 27 mutations, après les deux relectures de Fable 5.2) : porte du réglage ; Facile ; programme
complet à Difficile et à Normale avec le vrai courant des centrales ; centrale près de l’eau ; garde-fou au seuil et
avant G3 (premier garde-fou posé avant la recherche de G3) ; centrale détruite rebâtie quand le garde-fou dû manque de
données ; centrale perdue rebâtie le programme fini ; usine détruite (aucune centrale commandée, rien d’épargné) ;
épargne (rythme, borne, rien pendant un chantier, en retard ou sans les données) ; achats et attaques au-delà des
autres épargnes ; porte « armée » par niveau (Difficile bloqué sauf garde-fou, Normale non) ; partie de 600 s
réglage décoché identique à la même partie sans les fonctions du lot ; plafond de dérive ; une scène par attaque (cible,
y compris celles du vol et de la zone, prix, recharge, dérive, alerte propre à l’attaque) ; zone de l’ordinateur
aveugle identique à celle du voyant ; parade ;
ordinateur aveugle (rien sur ce qu’il ne voit pas ; réflexion sur le vrai tableau) ; rythme ; « Redémarrer » (délai,
jamais un arrêt d’incident) ; « Couper un vol » (délai, minerai rendu) ; sauvegarde en pleine attaque et en plein
garde-fou, et onze sauvegardes abîmées refusées ; trêve (défense retournée comprise) ; infobulle ; partie de 900 s
réglage coché, vraies centrales, jouée deux fois (une centrale et un laboratoire au moins, autres épargnes recalculées
avant chaque réflexion des bâtiments d’IA, aucune erreur, réserves jamais négatives, triche 0, aucun ordre refusé par l’un ou l’autre
ordinateur, même empreinte).
Mutations : porte retirée, Facile non exclu, second laboratoire voulu, plafond de Normale relevé à G3, seuil de dérive
ignoré, garde-fou attendu sans ses données, courant de l’acquis non contrôlé, condition du bâtiment ignorée, épargne
pendant un chantier, épargne sans les données, autres épargnes ignorées (achats, attaques), armée en retard ignorée à
l’achat, armée en retard pour tous les niveaux, trêve sans arrêt des effets, porte du lot ouverte réglage décoché, plafond de dérive retiré, assaut
jamais reconnu, bâtiments d’IA pendant la réflexion aveugle, arrêt d’incident redémarré.

**Outils** : `partieOrdinateurs` compte maintenant les recherches, garde-fous, attaques et défenses de modèle (minerai
rendu compris) et le minerai volé, comme recettes ou dépenses expliquées (champ `modeles`) : la triche reste à 0
réglage coché. `modelesIA` ajoutée aux listes `FONCTIONS_ORDRES_*` des outils de mesure.

**Vérifié** (12 décembre 2026, navigateur intégré caché, serveur local sans cache du port 8768, pages neuves, `?v=70`) :
- `testerBatimentsIA()` : **420 / 420** à Port-Calmes (384 avant), **419 / 419** sur la Couronne de Varenne et sur les
  Gorges de Varsèche (383 avant) ; duel de référence, réglage décoché, **`30e17252`** inchangé.
- `testerBatimentsIAEnLigne('bia')` : **42 / 42**.
- `testerSauvegarde` **33** ; `testerCollecteurs` 14 / 14 ; `testerDeuxCibles` 18 / 18 ; `testerSatellites` 29 / 29.
- Duel de référence réglage décoché rejoué sur le code commité : **`30e17252`**.
- Aucun texte verrouillé par les essais n'a dû changer (question 11).
- Suites qui passent par les outils modifiés (`partieOrdinateurs`, listes `FONCTIONS_ORDRES_*`) : `testerUltra` 2 / 3,
  `testerGaleries('parties')` 10 / 15, `testerDefense('parties')` 3 / 6 (échecs connus d’avant ce lot, inchangés) ;
  `testerEscarmouche` sans erreur. Non rejouées : les autres suites en ligne (le réglage y est décoché : `modelesIA` et
  l’épargne ne font rien).
- **Après la relecture de Fable 5.2** (même jour, pages neuves `?v=70n`) : `testerBatimentsIA()` **439 / 439** à
  Port-Calmes, **438 / 438** sur la Couronne et les Gorges ; en ligne **42 / 42** ; `testerSauvegarde` 33 ;
  collecteurs, deux cibles, satellites inchangés ; Ultra 2 / 3, galeries 10 / 15, défense 3 / 6 (échecs connus) ;
  escarmouche sans erreur ; duel décoché **`30e17252`**.

**Mesures en miroir** (cahier § 10, question 7 ; 12 décembre 2026 ; rejouées après la relecture de Fable 5.2, voir
plus bas). Pour chaque carte (Port-Calmes, Gorges de Varsèche,
Couronne de Varenne), chaque niveau (Difficile contre Difficile, Ultra contre Ultra) et chaque graine (1 à 5), trois
parties de 900 s, Halden (J) contre Karsk (I), réglage coché : sans modèles des deux côtés (base), avec modèles pour J
seulement, avec modèles pour I seulement (`etatIA(id).sansModeles` pour l'autre). 90 parties, 60 comparaisons.
- **Aucune erreur, réserves jamais négatives, triche 0** dans les 90 parties ; aucun incident (aucune dérive au-delà
  de quelques points en 900 s).
- **Victoires** (gagné, ou en tête en valeur à 900 s) du camp avec modèles contre le camp sans : **29 / 60 (48 %)**
  (Port-Calmes 11 / 20, Gorges 8 / 20, Couronne 10 / 20). Le hasard de la faction pèse plus : à Port-Calmes, Karsk gagne
  presque toujours avant 650 s, avec ou sans modèles. Objectif « au moins la moitié » : **manqué d'une partie** (écart
  dans le bruit d'une série de cette taille).
- **Les duels sont courts** : 19 parties de base sur 30 finissent avant 900 s (Port-Calmes 9 / 10, entre 457 et 788 s ;
  Gorges 7 / 10, entre 404 et 622 s ; Couronne 3 / 10). Avant 420 s, l'ordinateur n'a encore rien fait : ces parties
  sont alors identiques à la base, ou presque.
- **Laboratoire** posé entre 541 et 897 s quand il l'est ; génération G1 le plus souvent, G2 trois fois, **jamais G3**
  en 900 s ; 1 à 3 attaques par partie (Black-out surtout, Vol trois fois). Raison relevée toutes les 5 s sur une
  partie Difficile contre Difficile (finie vers 870 s) :
  l'ordinateur attend presque toujours l'argent, souvent parce que son armée est en retard et passe d'abord.
- **Laboratoire dans les parties de 900 s où le camp avec modèles mène** : **8 / 12 (67 %)** ; objectif « trois
  quarts » **pas tenu** (10 / 14 en comptant deux parties à égalité aux Gorges).
- **Effet partie par partie** : très dispersé (gros gains et grosses pertes, parfois sans laboratoire : l'épargne seule
  déplace le moment des achats, et la partie part autrement). Pas de tendance nette.
- **Non réglé** (épargne réglée le 17 décembre 2026, phase B) : les chiffres d'`IA_MODELES` (début 420 / 480 s au lot, 300 s depuis le 16 décembre 2026 ; épargne 2 à 4 par s) ont été choisis au lot. Pistes à
  décider avec le propriétaire : commencer plus tôt ou épargner plus vite pour atteindre le laboratoire plus souvent
  (un début à 300 s ou avant obligerait à retoucher l'attente du § 9, partie cochée de 300 s à `30e17252` : finalement
  non, voir « Début avancé à 300 s ») ; ou garder
  tel quel (effet à peu près neutre).
- **Pistes relevées alors, corrigées depuis** : achats sans tenir compte des autres épargnes (corrigé après la
  relecture de Fable 5.2) ; garde-fou dû sans données qui bloquait une centrale (corrigé, scène écrite).

**Relecture de Fable 5.2** (12 décembre 2026, `lot-ia-6-relecture-fable.md` dans le dossier de notes ; « Oui, corrige
tout ») : aucun défaut bloquant, sept points corrigés :
1. centrale perdue jamais rebâtie une fois le programme fini ; 2. centrale commandée sans usine (ordre refusé, épargne
bloquée) ; 3. épargne retenue pour une étape que l'argent ne débloque pas ; 4. achats et attaques sans tenir compte des
autres épargnes (cahier § 2.2) ; 5. la partie entière du § 17 jouait avec un courant fixe, sans vraies centrales ;
6. pas de partie décochée au-delà de 420 s ; 7. essais trop lâches (cibles du vol et de la zone, alerte, aveugle contre
voyant, garde-fou avant G3, trêve, sauvegardes). Trouvé en corrigeant : quand `economieIA` s’arrêtait faute de
collecteur, les bâtiments d’IA achetaient sur une garde périmée (vu par la partie entière, 46 réflexions) : corrigé.
Mineurs : commentaire de `PHRASE_CALCUL_SALON` et note des chiffres
remis à jour. Non corrigés (notés) : placement d'une centrale par l'ordinateur aveugle (`emplacementVu` non consulté ;
l'ordre peut alors être refusé par la règle, et l'ordinateur réessayer) [**corrigé le 18 décembre 2026**, phase C, point 9] ; recherche de la place près de l'eau sommaire ; l'interrupteur
d'essai `sansModeles` est sauvegardé tel quel (posé par les outils de mesure seulement) ; écarts de moment avec le
cahier (Normale à une heure fixe, 300 s, plutôt qu'« après le plan de base » ; Ultra ne vérifie pas `S.domine`) ; le brouillage
n'est calé que sur l'assaut. Essais non écrits : mutations de la parade, de l'ordre de priorité de « Redémarrer », de
`productionSeule` et du rythme de Normale et d'Ultra ; sauvegarde d'un camp inconnu dans `etatsIA` (tous écrits le
17 décembre 2026, voir « Reste à faire, phase A »).

**Mesures en miroir rejouées après les corrections** (même série de 90 parties, `?v=70k` puis `?v=70p` après la porte
« armée » par niveau et `modelesBloquesIA` : chiffres identiques ; compte fait par un script) :
- **Victoires** du camp avec modèles : **30 / 60 (50 %)** (Port-Calmes 10 / 20, Gorges 8 / 20, Couronne 12 / 20) :
  l'objectif « au moins la moitié » est tout juste atteint.
- **Laboratoire** dans 11 parties sur 60 (Couronne 7, Port-Calmes 2, Gorges 2), entre 551 et 789 s ; G2 deux fois,
  jamais G3 ; 14 attaques en tout ; dans les parties de 900 s où le camp avec modèles mène : **7 / 13** (objectif
  « trois quarts » pas tenu).
- Aucune erreur, réserves jamais négatives, triche 0, aucun incident. Bases finies avant 900 s : 19 / 30, comme avant.
- Le nombre total de laboratoires n'avait pas été compté avant les corrections : pas de comparaison possible. Les
  duels restent trop courts pour que les modèles comptent.

**Seconde relecture de Fable 5.2** (16 décembre 2026, après le début à 300 s ; `lot-ia-6-relecture-fable-2.md` dans
le dossier de notes ; « Oui, corrige tout ») : aucun défaut bloquant, aucune attente relâchée. Corrigé :
- essais : la soustraction de `reservesModelesIA` est maintenant vérifiée avec la vraie fonction (`M.garde` posé), avec
  deux mutations ; scène de l'économie bloquée (`modelesBloquesIA`) et sa mutation ; porte d'Ultra « sous la menace »
  (retard sans menace : il recherche ; menacé : non) et deux mutations ; épargne d'un garde-fou dû en retard ; début à
  300 s borné des deux côtés (299 s : rien ; 300 s : centrale, aux trois niveaux) ; partie décochée exigée entière
  (600 s, sans erreur) ; épargne relue après 2 s dans la scène sans usine ;
- textes : commentaires de `jeu.js` (champ `armee`, garde-fou en retard, `M.garde`, défenses hors de la porte), marge
  d'un pas du § 9 documentée, guide (« en Difficile et en Ultra, pas quand son armée est en retard (Difficile) ou sa base menacée (Ultra) »), présentes notes ;
- choix gardé : les défenses de modèle hors de la porte de réserves (voir « Achats »).
Vérifié (pages neuves `?v=71j`) : `testerBatimentsIA()` **449 / 449** à Port-Calmes, **448 / 448** aux Gorges et sur la
Couronne ; voir plus bas pour le reste.

**Début avancé à 300 s** (décision du propriétaire, 16 décembre 2026, « Commencer à 5 min » ; Normale, Difficile et
Ultra ; `?v=70`, non publié). Section 9 inchangée et toujours vraie (titre et commentaire mis à jour) ; guide : « Pas
avant 5 minutes de jeu ». Vérifié (pages neuves, serveur local sans cache relancé sur 127.0.0.1:8768) :
`testerBatimentsIA()` **439 / 439** à Port-Calmes, **438 / 438** aux Gorges et sur la Couronne ; en ligne **42 / 42** ;
`testerSauvegarde` 33 ; collecteurs, deux cibles, satellites inchangés ; Ultra 2 / 3, galeries 10 / 15, défense 3 / 6
(échecs connus) ; escarmouche sans erreur ; duel décoché **`30e17252`**.

Mesures en miroir rejouées (même série de 90 parties, `?v=71f`, compte fait par un script) :
- **Victoires** du camp avec modèles : **32 / 60 (53 %)** (Port-Calmes 10 / 20, Gorges 9 / 20, Couronne 13 / 20) ;
  30 / 60 avec le début à 420 / 480 s.
- **Laboratoire** dans **21 parties sur 60** (Couronne 13, Port-Calmes 5, Gorges 3), dès 480 s ; 11 avant. G2 quatre
  fois (Couronne), jamais G3 ; 22 attaques en tout (14 avant).
- **Laboratoire dans les parties de 900 s où le camp avec modèles mène** : **9 / 13 (69 %)** (7 / 13 avant) ; objectif
  « trois quarts » encore manqué de justesse.
- Aucune erreur, réserves jamais négatives, triche 0, aucun incident ; bases finies avant 900 s : 19 / 30.

**Non fait / limites** :
- Les chiffres d’`IA_MODELES` ne sont pas réglés (épargne réglée le 17 décembre 2026, phase B ; le reste inchangé) : réglage à décider avec le propriétaire, au vu des mesures
  ci-dessus. **[tranché le 18 décembre 2026 pour le début, les prix et la porte de l’armée : « On laisse ainsi » ; les
  autres chiffres n’ont pas été discutés]**
- En ligne : pas d’essai d’un ordinateur actif chez l’hôte qui bâtit et attaque (les essais hors ligne couvrent sa
  réflexion ; le lot IA 7 couvre le passage des effets à l’invité). **[fait le 17 décembre 2026, phase A : essai 10 ter de
  `testerBatimentsIAEnLigne`]**
- Pas de capture d’écran d’une attaque de l’ordinateur (fiche « À l’arrêt (camp Rouge) », alertes du joueur) : les
  textes sont ceux des lots IA 3 et 4, vérifiés par les essais. **[fait le 17 décembre 2026, phase A : captures
  `capture-attaque-ordinateur-*.jpg`]**
- Relu par Fable 5.2 (question 12) ; corrections ci-dessus, relues une seconde fois (voir « Seconde relecture de Fable 5.2 »).

### Immeuble pris hors de vue (18 décembre 2026, `?v=70`, non publié)
Réponse du propriétaire au défaut noté plus bas (« Trois choix du propriétaire ») : « Oui, corriger ». Décision telle que
présentée : « le corriger comme pour la pompe : ils iraient jusqu'à l'immeuble et découvriraient la prise en arrivant ».
Aucun `Math.random` ajouté au jeu ; aucune attente existante retournée ni assouplie. Fichiers : `jeu.js`,
`verif-missions-moteur.js`, `guide-du-jeu.html` et sa source, ces notes. `sauvegarde.js` : rien à changer, aucun champ
nouveau (l'ordre « occuper » et la mémoire du brouillard étaient déjà sauvegardés).

**Règle** : `immeubleCru` (jeu.js) rend l'immeuble tel que l'équipe d'un camp tenu par un joueur le connaît : son souvenir
(`vueOrdre`) tant qu'elle ne voit pas l'endroit, sinon l'immeuble réel ; toujours le réel sans brouillard et pour un camp de
l'ordinateur, même aveugle. Trois endroits s'en servent :
- `appliquerOrdreDroit` : clic droit et minicarte ; les fantassins reçoivent « occuper », les autres unités du groupe se
  déplacent, marques d'un immeuble vide ;
- `validerOrdre`, ordre « occuper » : accepté au lieu du refus qui disait la prise (pas de bouton ni de raccourci : le clic
  droit, l'ordinateur et le réseau seulement) ;
- `marcherVersImmeuble` : le fantassin en route continue. L'endroit vu par son équipe, l'ordre tombe comme avant, sans
  message ni attaque ajoutée ; la riposte reste celle d'avant.
L'entrée elle-même (`traiterEntreesImmeubles`) est toujours jugée sur l'immeuble réel : personne n'entre chez l'adversaire.

**Où les fantassins s'arrêtent** (à confirmer par le propriétaire) : une unité voit à 400 px ; ils découvrent donc la prise vers 400 px du mur et s'arrêtent là,
pas au pied. C'est la règle demandée (« la prise se découvre en voyant l'endroit »). Différence avec la pompe détruite, où
l'unité va jusqu'au centre même après avoir vu l'endroit vide ; l'autre choix serait d'aller ici aussi jusqu'au mur. Le délai d'entrée (30 s, à moins de 150 px du mur) ne court
donc jamais sans que l'endroit soit vu ; il est tout de même essayé, vue réduite.

**Complet, en ruine, détruit** : un immeuble vide, en ruine, à nous ou à un allié est toujours vu (`entiteVue`), et un immeuble
n'est jamais détruit (il devient une ruine neutre). La seule chose que le joueur peut ignorer est la prise par un
adversaire, complet ou non. En ruine, l'écran le montre aussitôt et l'ordre tombe : rien de trahi.

**Le miroir** (attaque d'un immeuble ennemi vidé ou effondré hors de vue) : **rien à changer**. Redevenu neutre, il est toujours
vu : l'écran le montre neutre avant même que l'ordre tombe. Essayé, avec une mutation.

**En ligne** : l'hôte juge sur la mémoire de l'équipe de l'invité ; chez l'invité, même curseur, même marque
(`retourOrdreLocal`, inchangé), aucun message. Codec et instantané : non touchés.

**Essais** : `testerBatimentsIA`, huit verdicts de plus : le même immeuble resté vide puis pris, même départ, tirages figés,
unités étrangères ôtées, comparé tous les 0,2 s (places à 0,01 px) jusqu'à ce que l'endroit soit vu (clic droit, minicarte,
« occuper », groupe mixte, pris en route, complet) ; au pied du mur sans rien voir ; dix témoins ; le miroir ; douze mutations. `testerBrouillard` : partie sauvegardée et relue pendant la
marche, deux mutations (immeuble réel lu en route ; souvenir perdu à la relecture). `testerBatimentsIAEnLigne` : un contrôle et quatre mutations (Port-Calmes n'a pas d'immeuble : réel chez
l'hôte, forgé chez l'invité le temps du clic) ; cibles fabriquées essayées tant que la prise est cachée, le vrai numéro accepté
juste après. Les scènes « groupe mixte » et « complet en route » n'ont pas de mutation à elles.

**Relecture Fable** (même jour) : deux constats, vérifiés ; aucun ne touche `jeu.js`.
1. Notes : `testerCollecteurs` à Port-Calmes était rangé parmi les défauts « présents avant » sans les chiffres qui en
   faisaient douter : **corrigé**, et départagé graine par graine (voir les points notés) : le lot n'y change rien.
2. `testerBrouillard` : la mutation échouait avant la relecture ; rien ne prouvait la clause « partie relue » :
   **corrigé**, une mutation de plus (souvenir perdu à la relecture : ordre juste avant, tombé après).

**Résultats** (code final, page neuve par suite, après la relecture) : `testerBatimentsIA` **597/597** (Port-Calmes),
**596/596** (Gorges), **596/596** (Couronne) ; référence `30e17252` ; `testerSauvegarde` 36, 36 et 37 ; `testerUltra` 3/3 et
4/4 (Gorges) ; `testerVaEtVientUltra` 15/15 ; `testerGaleries()` 84/84 ; `avecGraine(7, testerDefense)` 84/84 ;
`testerBrouillard` **66/66** (63 avant) ; `testerRelectureBrouillard` 21/21 ; `testerConfort` 69/69 ; `testerCollecteurs` 14/14 à
Port-Calmes (variable, voir les points notés) ; à Couronne, `testerImmeubles` 47/47, `testerRegles` 28/28,
`testerExtracteurs` 29/29 ; en ligne, seuls, `testerBatimentsIAEnLigne` **80/80** (75 avant), `testerImmeublesEnLigne` 17/17,
`testerBrouillardEnLigne` 20/20. Avant la relecture, même `jeu.js`, pas rejoués : à Couronne, `testerSatellites` 29/29 et
`testerCollecteurs` **13/14**. Pas joués : `testerGaleries('parties')`, `testerDefense('parties')`, les autres essais en ligne,
le jeu à la souris.

**Guide** : § 11, la phrase sur l'immeuble pris hors de vue. Reconstruit, seule cette phrase change.

**Notés, non corrigés** (présents avant ; la pompe passe par le même code). Les trois premiers disent encore la prise à l'écran
au moment où elle a lieu ; lus dans le code, sauf la perte de la sélection et du souvenir, constatée dans la page :
- Minicarte : un immeuble neutre y est `#9ea6ab`, un bâtiment gardé en mémoire `#8b8f94`. Pris hors de vue, l'immeuble
  change donc de gris, ce qui dit la prise (dessin de la minicarte, `e.souvenir`). Pour la pompe, la forme change aussi
  (rond, puis carré).
- Sélection : on peut sélectionner un immeuble neutre au loin, pas un bâtiment seulement mémorisé ; déjà sélectionné, il quitte
  la sélection à la prise (`vueLocale`). Sa fiche qui disparaît dit donc la prise.
- Barre de vie : un immeuble neutre abîmé la montre au loin, un bâtiment seulement mémorisé jamais (`e.souvenir`). Elle
  disparaît donc à la prise.
- Essai en ligne : `testerBatimentsIAEnLigne` a rendu une fois 79/80, « Cannot set properties of null » : l'unité de I dont se
  sert le contrôle de la galerie n'existait plus chez l'hôte. Cause probable, non prouvée pour cette fois-là : le camp L, à
  l'ordinateur, attaque la base de I (relevé à l'essai suivant : trois unités tuées). Le nouveau contrôle passait alors
  avant ceux de la galerie ; il passe maintenant après eux, et l'essai a rendu 80/80 (deux fois).
- `testerCollecteurs` à Couronne, « la même scène sans la règle montre le défaut » : échoue pareil sur le code d'avant
  (1 250 contre 1 250).

**`testerCollecteurs` à Port-Calmes, essai sans graine qui échoue de temps en temps.** Première série, sans graine : 5 échecs sur
35 passages avec ce code, 0 sur 34 avec celui d'avant. Presque toujours le même verdict (850 contre 1 200, seuil 840) ; une
fois aussi « deux collecteurs : pas moins de récolte qu'avant » (2 300 contre 2 350). Départagé à la relecture : graines 1 à
40, chacune jouée avec ce code puis avec les trois fonctions changées remises comme avant. **40 sur 40 identiques** (verdicts,
mesures, nombre de tirages, empreinte finale). La graine 17 échoue des deux côtés : 2 300 contre 2 350. Le lot ne change donc
rien à cet essai, à tirages égaux. L'échec « 850 contre 1 200 » n'est pas sorti dans ces 40 graines (jouées 20 par page, dans deux
pages) : sa cause n'est pas établie ; hasard des tirages ou conditions de la première série. `immeubleCru` et `marcherVersImmeuble` n'y sont jamais appelées (0 appel en 25 passages, dont 3 en échec) ; les
lignes changées de `validerOrdre` et d'`appliquerOrdreDroit` ne font rien de neuf sans `immeubleCru`. Essai laissé tel quel :
une graine fixe le rendrait stable.

### Trois choix du propriétaire (18 décembre 2026, `?v=70`, non publié)
Réponse du propriétaire aux constats 1, 2 et 4 de la relecture ci-dessous : « Oui, les trois ». Aucun `Math.random`
ajouté au jeu ; référence `30e17252` inchangée ; aucune attente existante retournée ni assouplie (trois mutations
existantes visent le nouveau texte des mêmes lignes). Fichiers : `jeu.js`, `verif-missions-moteur.js`, `guide-du-jeu.html`
et sa source, ces notes. `sauvegarde.js` : rien à changer, aucun champ nouveau (les ordres produits sont « aller » marqué
`combat` ou `capture`, déjà sauvegardés et contrôlés).

1. **Cible perdue hors de vue : « elles continuent jusqu'à l'endroit »** (constat 2) : **fait**. `continuerVersSouvenir`
   (jeu.js) : une unité dont l'ordre « attaquer » (bâtiment détruit, galerie refermée) ou « capturer » (pompe détruite)
   vient de perdre sa cible garde son chemin tant que son équipe a le souvenir et ne voit pas l'endroit (`souvenirPerdu`).
   L'ordre devient celui donné sur un souvenir : « aller » au centre, en formation avec les unités du camp qui avaient le
   même ordre, marque `combat` ou `capture`, même fiche que devant un bâtiment debout, ni message ni son. Appelée par
   `majUnite`, `majOuvrier`, `avionAuSol`, `avionEnVol`, `majAvion`. Endroit vu (par un allié aussi), brouillard décoché ou
   camp de l'ordinateur : l'ordre tombe, comme avant. Chez l'hôte, l'unité d'un invité est jugée sur la mémoire de SON
   équipe.
   - Avion : munitions vides, il garde l'ordre jusqu'au réarmement puis repart vers l'endroit ; aéroport à l'arrêt, il attend
     comme devant un bâtiment debout (condition des armes coupées : l'« aller » marqué `combat` attend aussi). C'est aussi
     vrai maintenant de l'ordre donné après coup sur un souvenir : il partait tout de suite, ce qui trahissait la perte.
   - Ordre d'un invité parti avant que son poste sache la destruction : il était refusé (« Cible inconnue ou détruite. ») et
     rien ne bougeait ; `validerOrdre` et `appliquerOrdreSurSouvenir` l'appliquent maintenant comme sur le souvenir
     (pompe : ouvriers au centre, marque jaune ; bâtiments seuls : ralliement au point cliqué). Sans souvenir, l'endroit
     vu, ou un numéro de cible qui n'est pas un entier : refusé comme avant.
   - Pas de file d'ordres dans le jeu. « Arrêt » efface l'ordre comme avant ; un délégué ne prend pas l'unité en route.
   - Suites assumées : l'unité va jusqu'au centre même après avoir vu l'endroit vide, et un avion y tourne au lieu de rentrer
     (comme l'ordre donné sur un souvenir) ; une artillerie qui détruit un bâtiment au-delà de sa vue (roquette de
     Karsk : portée 440, vue 400) avance jusqu'à l'endroit.
2. **Pompe prise par l'adversaire hors de vue : « elles s'y déplacent simplement, tant que vous ne l'avez pas revue »**
   (constat 4) : **fait**. `appliquerOrdreDroit` et l'attaque-déplacement d'`appliquerOrdre` lisent le camp que l'équipe
   connaît (`vueOrdre`), `retourOrdreLocal` (marque chez l'invité) celui du souvenir (`pourCurseur`). Clic droit, minicarte
   et attaque-déplacement : mêmes curseur, marques, ordres et fiches que sur une pompe restée neutre ; ouvriers : capture,
   comme avant. Revue : attaque, marque rouge. **Immeubles** : même ligne, donc corrigés du même coup (un véhicule se
   déplace vers un immeuble affiché vide).
   - **Cas inverse** (souvenir hostile, pompe redevenue neutre ou à nous) : il ne dure pas, un bâtiment neutre ou à nous
     est toujours vu (`entiteVue`) ; l'ordre y est un déplacement, rien n'est trahi. Essayé, rien à coder.
3. **Difficile à plusieurs camps : « il se compare au camp qu'il attaque »** (constat 1) : **fait**. `epargneModelesIA`,
   pour Difficile seulement : la porte compare son armée à celle de `armeeViseeIA`, le camp visé par ses vagues
   (`etatsIA[id].campCible`, choisi par `choisirCampCible` à chaque vague et quand la cible tombe ; lu, jamais choisi ici,
   donc aucun tirage). **Repli** : la plus forte armée hostile, comme avant, quand il ne vise encore personne (première
   réflexion) ou que le camp visé est éliminé ou n'est plus hostile (jusqu'au choix suivant). Si une vague partie poursuit
   encore l'ancien camp, c'est le nouveau qui compte. Épargne ordinaire (`releveRetardIA`), Normale, Ultra et galeries :
   inchangées. **Duel** : strictement identique, six duels de 900 s au plus (Difficile contre Normale, Difficile et
   Ultra, les deux factions) : mêmes empreintes avant et après (`882fc885`, `6999adb7`, `8b0949ad`, `d32c80ab`, `37567c4b`, `4a99d3cf`).

**Mesures avant / après** (mêmes graines, mêmes listes, 1 300 s au plus, bâtiments d'IA et galeries cochés, chacun pour
soi, tous les camps à l'ordinateur ; « en retard » : part des réflexions après 300 s où la porte des bâtiments d'IA est
fermée, selon la règle de la colonne : avant, face à la plus forte armée ; après, face au camp visé. Cette baisse mesure
donc d'abord le changement de règle, pas une armée devenue plus forte ; moyennes par camp Difficile) :

| | 8 camps (Couronne) avant | après | 4 camps (Port-Calmes) avant | après |
|---|---|---|---|---|
| Parties / camps Difficile | 12 / 48 | 12 / 48 | 24 / 48 | 24 / 48 |
| « En retard » | 90 % | 62 % | 82 % | 65 % |
| Centrales (camps qui en ont) | 1 (1) | 26 (21) | 15 (14) | 43 (27) |
| Laboratoires (camps) | 0 | 11 (11) | 4 (3) | 20 (18) |
| Centres de données | 0 | 1 | 3 | 10 |
| G1 / G2 / G3 atteintes (camps) | 0 / 0 / 0 | 6 / 1 / 0 | 2 / 2 / 0 | 13 / 5 / 1 |
| Attaques de modèle | 0 | 3 | 8 | 37 |
| Rang moyen | 4,46 | 4,46 | 2,56 | 2,63 |
| Premiers / survivants | 5 / 17 | 4 / 16 | 7 / 13 | 7 / 12 |
| Durée de vie moyenne (s) | 898 | 913 | 826 | 837 |
| Valeur d'armée à la fin | 3 018 | 2 425 | 1 847 | 1 944 |
| Erreurs ; réserves négatives | 0 ; 0 | 0 ; 0 | 0 ; 0 | 0 ; 0 |

Parties mêlées : à huit camps, quatre Difficile, deux Normale, deux Ultra ; à quatre, deux Difficile. Huit camps : graines 1
à 12 ; quatre camps : graines 1 à 24. « Avant » : code d'origine à huit camps ; à quatre, ancienne règle remise dans le
nouveau code (mêmes empreintes que le code d'origine aux graines 1 à 12). **Match croisé** (huit Difficile, Couronne, douze
parties, six graines : quatre camps à la nouvelle règle contre quatre à l'ancienne, places échangées entre les deux parties
d'une graine ; les factions changent aussi entre les deux, ce n'est donc pas un miroir strict) : nouvelle / ancienne : rang moyen 4,44 / 4,56 ;
premiers 8 / 4 ; survivants 27 / 28 ; valeur finale 5 026 / 5 120 ; durée de vie 1 055 / 1 056 s ; en retard 59 % / 83 % (chacun selon sa règle) ;
centrales 35 / 7 ; laboratoires 12 / 2 ; attaques 37 / 0. **Difficile n'est pas nettement plus faible** : le rang et la
survie ne bougent pas ; seule baisse, l'armée à la fin à huit camps en parties mêlées (− 20 %, non retrouvée au match croisé ni à
quatre camps). Peu de parties : ces écarts de force ne sont pas tranchés par la mesure. À huit camps, Difficile reste « en
retard » 62 % du temps et n'atteint G1 que dans 6 cas sur 48. Pour revenir en arrière : ôter la ligne `Rr.fort =
armeeViseeIA(id)` d'`epargneModelesIA`.

**Essais** : `testerBatimentsIA`, dix-sept verdicts de plus. Décision 1 : six cas joués par le vrai moteur (unités au sol,
avions, ouvriers sur pompe ennemie et neutre, galerie refermée pour les deux), trois unités dont la cible tombe contre trois
dont la cible reste debout ; témoins (endroit vu, brouillard décoché) ; cas particuliers (allié, ordinateur, délégué,
munitions, armes coupées, ordre en retard) ; groupe mixte (unité au sol, avion qui réarme, avion sans munitions) ; galerie
connue fermée, détruite, ordre en retard : même avis ; seize mutations. Décision 2 : vraie mémoire, pompe prise contre pompe neutre,
immeuble, cas inverse ; deux mutations. Décision 3 : troisième camp forgé, repli, aucun tirage, Normale ; quatre mutations ;
duel entier à empreinte égale. `testerBrouillard` : les ordres convertis (unité au sol, avion, ouvriers)
sauvegardés et relus tels quels, une mutation. `testerBatimentsIAEnLigne` : un contrôle (décisions 1 et 2 pour un invité) et quatre mutations
(Port-Calmes n'a pas de pompe : réelle chez l'hôte, forgée chez l'invité le temps du clic).

**Relecture Fable** (même jour) : sept constats, tous vérifiés.
1. Ordre fabriqué d'un invité (`cibleId` « constructor ») accepté par la nouvelle branche de `validerOrdre`, positions NaN chez
   l'hôte, sauvegarde refusée : **corrigé**. Numéro entier exigé ; `souvenirDans` ne lit que les champs propres de la
   mémoire. Essai (quatre cibles fabriquées, deux ordres) et deux mutations.
2. Ordre en retard d'un invité, bâtiments seuls : refusé, ralliement inchangé, ce que le bâtiment debout ne faisait pas :
   **corrigé** (ralliement au point cliqué). Essai et une mutation.
3. Essai de la décision 3 : la clause « relevé ordinaire inchangé » passait une armée vide, elle ne pouvait pas échouer :
   **corrigé** (vraie armée), avec une mutation limitée à Difficile.
4. Mutation de sauvegarde « sans le disque » refusée aussi pour une autre raison (un ouvrier marqué `combat`) : **corrigé**.
5. Immeuble : le guide et un libellé d'essai promettaient trop : **textes précisés** ; le défaut lui-même reste noté plus bas.
6. et 7. Notes : définition d'« en retard », et réserve sur l'essai en ligne (rejoué depuis, sur le code final) : **fait**.

Aucune correction ne touche la décision 3 dans `jeu.js` : les mesures ci-dessus n'ont pas été refaites.

**Résultats** (code final, pages neuves) : `testerBatimentsIA` **589/589** (Port-Calmes), **588/588** (Gorges), **588/588**
(Couronne), dix-sept verdicts de plus partout ; `testerBatimentsIAEnLigne` **75/75** (70 avant), seul ; référence `30e17252`.
`testerSauvegarde` 36, 36 et 37 (Port-Calmes, Gorges, Couronne) ; `testerUltra` 3/3 et 4/4 (Gorges) ; `testerVaEtVientUltra`
15/15 ; `testerGaleries()` 84/84 ; `testerGaleries('parties')` 14/15 à Port-Calmes et à Gorges (seul échec : Ultra Halden,
graine 11, accepté) ; `avecGraine(7, testerDefense)` 84/84 ; `testerBrouillard` 63/63 (61 avant) ; `testerRelectureBrouillard`
21/21 ; `testerConfort` 69/69 ; `testerBrouillardEnLigne` 20/20 ; `testerCollecteurs` 14/14 ; `testerSatellites` 29/29 ;
à Couronne, `testerRegles` 28/28, `testerExtracteurs` 29/29, `testerImmeubles` 47/47.

**Guide** : § 11 (unités déjà en route ; pompe que l'on croit neutre ; immeuble pris hors de vue) et § « Bâtiments d'IA » (« en retard sur
celle du camp qu'il attaque »). Reconstruit, seules ces phrases changent.

**Notés, non corrigés** :
- Ordre « occuper » d'un fantassin en route vers un immeuble pris par l'adversaire hors de vue : il tombe, l'unité
  s'arrête ; même famille, hors des trois choix (lu dans le code).
  **[fait le 18 décembre 2026 : « Immeuble pris hors de vue » ci-dessus]**
- Infanterie, clic droit sur un immeuble affiché vide mais occupé hors de vue : elle va au point cliqué (marque verte) sans
  l'ordre d'occuper que le curseur « entrée » promet : cette différence dit la prise. Avant, elle attaquait (rejoué à la
  relecture). Ce n'est pas la même ligne : `appliquerOrdreDroit` lit le camp réel avant `ordonnerOccupation`.
  **[fait le 18 décembre 2026 : « Immeuble pris hors de vue » ci-dessus]**
- Attaque d'un immeuble occupé que l'adversaire vide hors de vue : l'ordre tombe comme avant (`continuerVersSouvenir` ne
  traite que le bâtiment détruit et la galerie refermée ; lu dans le code).
  **[vérifié le 18 décembre 2026 : rien de trahi, laissé ainsi ; « Immeuble pris hors de vue » ci-dessus]**
- Tourelle d'une unité en route vers un souvenir : orientée vers l'avant, pas vers la cible (avant ce lot déjà).
- Pas rejoués ici : `testerDefense('parties')`, les autres suites en ligne, le jeu à la souris.

### Relecture complète Fable 5.2 avant publication (18 décembre 2026, `?v=70`, non publié)
Tout le lot non publié (`2208c31..35801dc`) relu comme un tout : dix constats. Aucun `Math.random` ajouté au jeu ;
aucune attente existante assouplie (une resserrée, constat 5). Fichiers : `jeu.js`, `verif-missions-moteur.js`,
`guide-du-jeu.html` et sa source, ces notes.

1. **À huit camps, Difficile « en retard » presque toute la partie** : **noté, rien changé** (choix du propriétaire). La
   porte des bâtiments d'IA (`epargneModelesIA`, `enRetardIA`, rapport 1) compare l'armée de Difficile à la plus forte
   de toutes les armées hostiles (`plusForteArmeeHostile`) ; à huit camps chacun pour soi, c'est la plus forte des sept.
   Mesures des relecteurs (Couronne, 1 300 s, bâtiments d'IA et galeries cochés, QG de J rendu indestructible) : camp L
   (Difficile) en retard 992 relevés sur 1 000 après 300 s à la graine 17, 98 %, 74 % et 82 % du temps aux graines 17, 3
   et 8 d'une autre répartition. Aucune centrale à la graine 17 ; une centrale vers 400 s aux graines 3 et 8, un
   laboratoire à 635 s à la graine 3. Trois graines seulement ; les deux autres Difficile étaient éliminés tôt ou faussés.
   Les mesures en miroir plus bas sont toutes des duels. Code relu ici, mesures non refaites.
   **[tranché et fait le 18 décembre 2026 : « Trois choix du propriétaire » ci-dessus, point 3]**
2. **Unité déjà en route, cible cachée détruite (ou galerie refermée) hors de vue** : **noté, rien changé** (choix du
   propriétaire). `majUnite` oublie l'ordre « attaquer » dès que la cible est morte ou n'est plus visable : l'unité
   s'arrête net, « En position », alors que le souvenir est toujours affiché. De même, lu dans le code : avions
   (`avionEnVol`), « capturer » (ouvrier, pompe détruite). Présent avant la v70 ; les phases B à D ne traitent que
   l'ordre donné après la destruction. Le corriger ferait marcher les unités jusqu'à un bâtiment disparu.
   **[tranché et fait le 18 décembre 2026 : « Trois choix du propriétaire » ci-dessus, point 1]**
3. **Souvenir d'une pompe restée neutre, capturée puis détruite hors de vue** : **corrigé**. Le curseur promettait la
   capture, le clic droit d'un ouvrier n'était qu'un déplacement (marque verte, « En mouvement »). `clicDroitVue` et
   `clicDroitMinicarte` l'envoient maintenant à `ordreSurFantome` quand la sélection compte un ouvrier
   (`fantomePompeNeutre`) : ouvriers au centre, marque jaune, « Capture : en route vers la pompe » ; les autres au point,
   marque verte, jamais de rouge ; chez l'invité, une seule marque, celle de `retourOrdreLocal`. Comparé à une pompe
   neutre debout. Essais : `testerBatimentsIA` (vrai chemin de la mémoire ; clic droit, minicarte, attaque-déplacement ;
   trois mutations) et `testerBatimentsIAEnLigne` (branche de l'invité, pompe forgée ; une mutation).
4. **Pompe affichée neutre mais prise par l'adversaire hors de vue** : **noté, rien changé** (choix du propriétaire). Le
   clic droit d'unités armées lit le camp réel (`appliquerOrdreDroit`) : attaque, marque rouge, « Au combat », alors que
   l'écran et le curseur la disent neutre. Le clic dit donc la capture. Présent avant la v70 (brouillard, v57) ; le
   corriger change ce que l'hôte accepte, et les unités n'attaqueraient plus une pompe dont le joueur ignore la prise.
   **[tranché et fait le 18 décembre 2026 : « Trois choix du propriétaire » ci-dessus, point 2]**
5. **Mutations en ligne : une exception comptait comme un échec attendu** : **corrigé**. `mut` exige maintenant que le
   contrôle rende `false` sous le code muté (`mutationVue`), comme les suites hors ligne. Essai de la règle elle-même
   (exception, mutation impossible, réponse vide, contrôle qui passe : refusés).
6. **`testerGaleries('parties')` : 3 des 15 verdicts dépendent du temps réel** : **noté, rien changé**. « Temps de calcul
   par pas » compare deux moyennes de `performance.now()` (au plus le double + 0,05 ms), une par partie : une machine
   chargée pourrait le faire échouer sans défaut du jeu (jamais vu ; présent avant la v70). Le retirer du décompte
   relâcherait une attente existante. Si 13/15 sort un jour, lire d'abord ce verdict.
7. **Guide, § 4** : **corrigé** : les données paient « les générations 2 et 3 des modèles et les garde-fous ». Guide
   reconstruit, seule cette phrase change.
8. **Deux points du lot IA 6 faits en phase A, écrits comme non faits** : **corrigé** (annotés).
9. **« À décider » déjà tranchés, « Missiles G3 »** : **corrigé** : quatre passages annotés, « Modèles G3 ». Pour les
   chiffres d'`IA_MODELES`, seuls le début, les prix et la porte de l'armée sont tranchés.
10. **Commentaires « à valider » de `jeu.js`** : **corrigé** : dix commentaires disent « validé par le propriétaire le
   17 décembre 2026 » (les six du constat, plus `defense`, l'écart au § 9.1, la riposte des galeries et les morts à
   l'élimination). Chacun retrouvé dans la liste montrée au propriétaire (`choix-a-valider.md`, points 12, 16, 17, 22,
   32, 38 et 41).

**Résultats** : tout rejoué sur le code final, pages neuves. `testerBatimentsIA` **572/572** (Port-Calmes), **571/571**
(Gorges), **571/571** (Couronne), deux verdicts de plus partout ; `testerBatimentsIAEnLigne` **70/70** (67 avant), une
fois, aucune autre suite en cours (aucune des mutations ne tenait à une exception) ; `testerSauvegarde` 36, 36 et 37 ;
`testerUltra` 3/3 et 4/4, mêmes sept empreintes ; `testerVaEtVientUltra` 15/15 ; `testerGaleries()` 84/84 ;
`testerGaleries('parties')` 14/15 et 14/15 (même échec accepté) ; `avecGraine(7, testerDefense)` 84/84 ; référence
`30e17252`. En plus, à Port-Calmes : `testerBrouillard` 61/61, `testerRelectureBrouillard` 21/21, `testerConfort` 69/69.
Non rejoués : `testerDefense('parties')` (3/6 accepté), les autres suites en ligne, le jeu à la souris.

**Questions pour le propriétaire** : constats 1, 2 et 4. **[réponse du 18 décembre 2026 : « Oui, les trois » ; fait,
« Trois choix du propriétaire » ci-dessus]**

### Phase D (18 décembre 2026, toujours `?v=70`, non publié)
Accord du propriétaire : « Oui, phase D ». Quatre points. Aucun `Math.random` ajouté au jeu ; référence `30e17252`
inchangée ; aucune attente existante assouplie (une resserrée, point 4 a). Fichiers : `jeu.js`, `sauvegarde.js`,
`verif-missions-moteur.js`, ces notes. Guide : rien de ce qu'il décrit ne change, pas refait.

1. **Brouillard, fiche des unités armées (« pas de trahison »)** : **corrigé**. Avant : « Au combat » quand l'unité
   attaque un bâtiment caché debout, « En mouvement » (clic droit) ou « Progression offensive » (attaque-déplacement)
   quand elle va au souvenir d'un bâtiment détruit. Maintenant, les unités armées non ouvrières envoyées sur le souvenir
   portent la marque `combat:true` dans leur ordre (`marquerCombat`, jeu.js) : `ordreSurFantome` (clic droit : ordre
   « aller » au centre ; attaque-déplacement : ordre « attaqueDeplacement », marque posée seulement si l'ordre est
   accepté ; jamais chez l'invité) et `appliquerOrdreSurSouvenir` (galerie connue ouverte, refermée : les deux genres,
   chez l'hôte, donc aussi pour l'ordre d'un invité). `etatUnite` lit la marque : « Au combat » tant que le point visé
   n'est pas vu du joueur (`pointVuLocal` ; relecture Fable : sur le disque du souvenir visé, voir plus bas) ; `etatAvion` de même (« Passe d'attaque », la fiche d'un avion qui attaque le
   bâtiment debout : l'avion avait la même différence, « En route »). Tout nouvel ordre efface la marque (nouvel objet).
   Sauvegarde : marque sauvegardée avec l'ordre, contrôlée par `sauvegarde.js` (`voirCombat`, « ordre illisible » : true
   seulement, sur « aller » ou « attaqueDeplacement », unité armée non ouvrière). En ligne : l'instantané n'envoie ni les
   ordres ni les cibles ; chez l'invité, la fiche dit donc « En position » dans les deux cas (lu dans le code, non
   essayé ; rien à changer).
   **À l'arrivée** (ce qui reste, rien de nouveau trahi) : dès que le point visé est vu (l'unité approche), la fiche
   redit « En mouvement » / « Progression offensive » ; le joueur voit alors lui-même l'endroit (bâtiment debout et
   attaqué, ou rien). L'unité arrivée au centre s'arrête (« En position »). Restent : l'unité marche jusqu'au centre au
   lieu de s'arrêter à portée (visible en la suivant, déjà noté en phase B) ; un point vu puis
   reperdu redonne « Au combat » (voulu, essayé) ; une marque dans l'ordre gardé par un délégué (`delegue.ordre`) n'est
   pas contrôlée par sauvegarde.js (comme `capture`).
   Essais (`testerBatimentsIA`, brouillard) : fiche « Au combat » sur le souvenir comme sur le bâtiment caché debout
   (clic droit, attaque-déplacement, minicarte, repli au sol) ; point vu (éclaireur sur place, souvenir remis ensuite) :
   « En mouvement » ; point reperdu : « Au combat » ; déplacement ordinaire vers un point caché : « En mouvement ». Quatre
   mutations (« fiche oubliée », « marque non posée par ordreSurFantome », « point vu ignoré », « marque lue sur tout
   ordre »). Avion armé : « Passe d'attaque » dans les deux cas, « En route » sans marque ou point vu ; mutation « fiche
   de l'avion oubliée » (essayé sur la fiche et sur `marquerCombat`, l'ordre posé à la main : pas par le clic droit
   d'un avion sélectionné). Galerie connue ouverte, refermée (`appliquerOrdreSurSouvenir`) : « Au combat » comme sur la
   galerie ouverte, clic droit et attaque-déplacement ; mutation « marque non posée ». Sauvegarde (12.11) : deux ordres
   marqués relus avec leur marque, quatre valeurs forgées refusées ; mutation « marque non contrôlée » (copie de
   sauvegarde.js).
2. **`testerGaleries()` instable** : **cause trouvée, essai rendu déterministe** (le jeu n'avait pas de défaut). Ce
   n'est ni le temps réel, ni `requestAnimationFrame`, ni l'ordre des onglets, ni un état laissé : appelé sans graine
   (`testerGaleries()`, contrairement à l'appel documenté `avecGraine(7, …)`), l'essai dépend de `Math.random`.
   - Verdict « lourd … fermeture » (celui de la phase C) : l'Aiguille de J est à 179 px de son QG, que vise le lourd du
     Terrier de I (rayon 160, dispersion 30 px tirée au hasard) ; quand l'impact tombe du côté de la galerie, elle est
     détruite avant sa fermeture (`fermeture.J` null). Reproduit en changeant la graine de l'essai (1 à 100) : échec pour
     34, 74, 82, 91 et 95, chaque fois avec la galerie de J détruite.
   - **Hors liste, même cause, même suite** : « fermée : Frappe de précision et Marteau sans effet » échouait aussi
     (« marteauVoisin 0 » : les 16 obus du Marteau tombent au hasard dans 220 px et aucun n'atteignait le collecteur
     témoin). Rendu déterministe de même (à juger : c'est un second verdict, non listé).
   - Mesure avant (code de départ, une page, 100 appels de suite) : **13 sur 100** en échec (lourd 6, Marteau 7).
     Après (graines fixées pour ces deux passages seulement : `avecGraine(GRAINE_LOURD_TIR)` autour de la scène 2 de
     `essaisLourd`, `avecGraine(GRAINE_MARTEAU)` autour des 8 s de la Frappe et du Marteau ; 4242 toutes deux) :
     **0 sur 100** (84/84 à chaque fois, page neuve, seule), 0 sur 50 (58 s) dont le début pendant un `testerUltra` de 16 s
     lancé dans un autre onglet (page qui avait déjà joué `testerUltra`), 0 sur 7 sur deux autres pages neuves ;
     `avecGraine(7, () => testerGaleries())` 84/84. Attentes inchangées ; les contrôles savent toujours échouer (graines 1
     à 100) : les cinq graines ci-dessus pour le lourd ; 11, 14, 40, 79, 91 et 97 pour le Marteau. Le détail du verdict lourd dit maintenant l'état des deux galeries (`galerieJ`, `galerieI`).
3. **Avis « Galerie fermée : intouchable » relayé par l'hôte pour l'ordre d'un invité** : **essai en ligne ajouté**
   (`testerBatimentsIAEnLigne`, `ctrlGalerieHote`), aucun défaut trouvé. Galerie de J réelle posée chez l'hôte, hors
   de vue de I (exigé), souvenir forgé dans la mémoire de l'équipe de I, brouillard et galeries cochés le temps du
   contrôle ; ordres envoyés par l'invité (`executerOrdre` → hôte) : souvenir fermé, galerie fermée ou rouverte :
   l'avis arrive chez l'invité (une fois), l'unité va au point ; souvenir ouvert, galerie refermée : aucun avis, l'unité
   va au centre avec la marque combat ; ouverte des deux côtés : « attaquer » ; attaque-déplacement : avis (souvenir
   fermé), rien et marque combat (souvenir ouvert) ; témoin sans brouillard, galerie fermée : avis. L'unité est ramenée
   à sa place après chaque cas. Le souvenir est forgé : l'essai prouve que l'hôte juge sur la mémoire de l'équipe de
   l'invité (`vueOrdre`), pas que cette mémoire est tenue par lui (`equipesSuivies`, non essayé ici). Contrôle à fenêtres
   de temps réel (1,5 s et 3 s) : 67/67, une fois, page seule (aucun autre onglet chargé). Trois mutations : « état réel lu » (`vueOrdre`), « avis non relayé »
   (`appliquerOrdre`), « mémoire de l'équipe de l'hôte » (`equipeDe(campLocal())` dans `vueOrdre`).
4. **Quatre petits défauts du lot IA 4** (section « Laissé tel quel, à décider », annotée ; la consigne disait par
   erreur « lot IA 3 ») :
   a. Protection de 90 s après l'attaque qui porte la jauge à 100 : **déjà réglée** par la décision du 11 décembre 2026
      (point 5, proposition B : `majAttaques` retire la protection d'une attaque coupée par l'incident de l'attaquant).
      Vérifiée : l'essai « une attaque qui porte la dérive à 100 part quand même » **resserré** (aucune protection
      exigée) ; mutation « protection laissée après l'incident ». Le prix payé reste (choix 5 du lot IA 4 : la proposition B
      ne touche que la protection).
   b. Panne de courant pendant un incident : **déjà réglée** (décision du 11 décembre 2026, point 10 : annoncée à la fin de
      l'incident ; essai existant, 40,5 s réelles). Rien changé.
   c. Pompe ou immeuble capturé après l'incident : **validé tel quel** (point 11, 11 décembre 2026). Rien changé.
   d. Infobulle du modèle : **déjà corrigée** au lot IA 6 (question 10, `laboArretIncident` : « laboratoire à l'arrêt :
      black-out » sous un black-out ennemi pendant un incident ; essai existant). Rien changé.

**Résultats** : voir « Résultats finaux » à la fin de la relecture Fable ci-dessous (tout rejoué après la relecture).

**Empreintes** : aucune ne change (les marques ne touchent que la fiche, la sauvegarde et l'interface ; les graines
ne touchent que l'essai) : référence `30e17252` ; Ultra Port-Calmes `3b68fe30`, `a377c2e0`, `952d925b`, Gorges
`d5c61fc6`, `23cfb54b`, `c0fd397f`, `3e91e5f`.

**Écarts à la consigne, à confirmer par le propriétaire** (renommé à la relecture Fable ; avant : « Défauts notés, non
corrigés », titre faux puisque le premier a été changé) :
1. verdict « fermée : Frappe de précision et Marteau » de `testerGaleries()` rendu déterministe avec le verdict lourd
   (même cause, `Math.random`) : essai seulement, aucune attente changée ;
2. fiche des avions : `etatAvion` dit « Passe d'attaque » pour un avion envoyé sur un souvenir, comme sur le bâtiment
   caché debout (jeu.js, texte visible ; même défaut que les unités au sol, mais les avions n'étaient pas nommés dans la
   consigne).
Aucun autre défaut noté hors liste.

#### Relecture Fable (18 décembre 2026)
Cinq constats, tous vérifiés dans le code avant d'agir.
1. **Fiche jugée sur le point de formation de l'unité, pas sur le souvenir** (mineur, confirmé) : **corrigé**. Le point
   de l'ordre porte le décalage de formation (34 px, jusqu'à 48 px en coin pour 9 unités) ; le souvenir n'est effacé
   (`majMemoire`) et un bâtiment debout n'est vu (`entiteVue`) que sur le disque centre + rayon. Une unité du rang
   avant, sur le souvenir d'une tourelle (rayon 20), redevenait « En mouvement » alors que le fantôme était encore
   affiché. Maintenant `marquerCombat(unites, type, s)` garde dans l'ordre le disque du souvenir visé (`cx`, `cy`,
   `cr` = `s.rayon`) ; `etatUnite` et `etatAvion` testent `!pointVuLocal(cx, cy, cr)`, le critère de `majMemoire`.
   `sauvegarde.js` (`voirCombat`) : avec la marque, `cx`, `cy` finis dans la carte et `cr` de 0 au rayon du plus grand
   bâtiment (pompe et immeuble compris) ; ces champs sans la marque : refusés (« ordre illisible »). Essais
   (`testerBatimentsIA`) : 9 unités armées en clic droit et en attaque-déplacement sur le souvenir d'une tourelle et sur
   une tourelle cachée debout, éclaireur posé pour voir le point de l'unité la plus décalée sans voir le disque (les deux
   conditions vérifiées) : « Au combat » pour les 9 des deux côtés ; un avion au même point : « Passe d'attaque » ;
   mutations « fiche jugée sur le point de l'unité » (au sol, avion). Galerie connue ouverte, refermée : la marque garde
   le centre et le rayon de la galerie ; mutation « point cliqué gardé ». Sauvegarde : disque relu ; sept fichiers
   forgés refusés (disque absent, illisible, hors de la carte des deux côtés, rayon négatif ou trop grand, disque sans
   marque) ; mutation « disque non contrôlé » (copie de sauvegarde.js). Les essais existants à une seule unité gardent
   leurs attentes (chaînes des mutations mises à jour). À la reprise du travail, cet essai échouait (418/420 à
   Port-Calmes) par sa propre scène : l'éclaireur posé près d'une tourelle faisait oublier les souvenirs voisins
   (`majMemoire`). Corrigé dans l'essai : l'éclaireur rentre et les souvenirs de départ sont remis avant chaque cas.
2. **Point 4 attribué au lot IA 3** (mineur, confirmé) : **corrigé** (« lot IA 4 », avec la mention de l'erreur de la
   consigne).
3. **« choix 5 de la décision »** (mineur, confirmé) : **corrigé** dans la liste annotée du lot IA 4 et au point 4 a :
   le prix payé est le choix 5 du lot IA 4 ; la décision du 11 décembre (point 5, proposition B) n'a retiré que la
   protection.
4. **« pages sur 100 » dans les commentaires de `testerGaleries`** (mineur, confirmé) : **corrigé** (« appels sur 100,
   une page, appels de suite ») ; mesure refaite sur le code de départ, chiffres remplacés ici et dans les commentaires
   (lourd 6, Marteau 7).
5. **Écarts hors liste mal rangés** (mineur, confirmé) : **corrigé** : paragraphe renommé « Écarts à la consigne, à
   confirmer par le propriétaire », les deux écarts listés (Marteau, fiche des avions), « aucun autre défaut noté hors
   liste ». La fiche des avions est gardée (la retirer rendrait la trahison).

**Résultats finaux** (pages neuves, code de la relecture ; seuls les commentaires de `testerGaleries` ont changé en
cours de route) : `testerBatimentsIA` **570/570** (Port-Calmes), **569/569** (Gorges), **569/569** (Couronne), contre
559, 558 et 558 avant la phase D ; `testerBatimentsIAEnLigne` **67/67** (63 avant : le contrôle du point 3 et ses trois
mutations) ; `testerSauvegarde` 36, 36 et 37 ; `testerUltra` 3/3 et 4/4, mêmes sept empreintes ; `testerVaEtVientUltra`
15/15 ; `testerGaleries()` 84/84 (voir le point 2) ; `testerGaleries('parties')` 14/15 et 14/15 (même échec accepté, Ultra Halden graine 11) ;
`avecGraine(7, testerDefense)` 84/84 ; référence `30e17252`. Non rejoués : `testerDefense('parties')` (3/6 accepté) et
la partie entière du § 17 (`b290e782`).

### Phase C (18 décembre 2026, toujours `?v=70`, non publié)
Décisions du propriétaire du 18 décembre 2026 (A, B, C), petits défauts 1 à 9 et essais manquants 10 et 11. Aucun
`Math.random` ajouté ; référence `30e17252` inchangée ; aucune attente existante assouplie ni retournée.

#### Décisions du propriétaire
- **A. Galerie rebâtie (compteur `legersTires` par camp, jamais remis à zéro)** : « Non, laisser tel quel ». Aucun code
  changé ; le commentaire de `LOURD_IA.legersAvant` (jeu.js) et les deux mentions « à trancher par le propriétaire »
  de la phase B (sections « Galeries de l'ordinateur réglées » et « Relecture ») disent la décision.
- **B. Modèles G3 de l'ordinateur : « Commencer plus tôt »** : **décision non appliquée** (la mesure ne le justifie pas ; aucun essai de nouveau début ajouté).
  **Tranché par le propriétaire le 18 décembre 2026, après explication des choix (laisser, G3 moins cher, porte de
  l'armée assouplie, bonus de données de l'ordinateur) : « On laisse ainsi »** ; le G3 reste rare, à revoir après une
  vraie partie à la souris ; `debut`
  reste 300 s pour Normale, Difficile et Ultra (prix et porte de l'armée inchangés, comme demandé).
  Mesure en miroir (protocole de la phase B : Halden J contre Karsk I, 900 s, Difficile et Ultra, graines 1 à 10,
  modèles pour J puis pour I, 40 parties par ligne ; `debut` posé sur Difficile et Ultra le temps de la partie ;
  code de la phase C, avions comptés) :

  | Carte | `debut` | Gagnées ou menées à 900 s (modèles) | Laboratoire | G1 | G2 | G3 | Attaques |
  |---|---|---|---|---|---|---|---|
  | Port-Calmes | 300 | 19/40 | 16 | 13 | 2 | 0 | 23 |
  | Port-Calmes | 240 | 15/40 | 20 | 16 | 6 | 0 | 37 |
  | Port-Calmes | 180 | 17/40 | 18 | 14 | 3 | 0 | 9 |
  | Port-Calmes | 120 | 17/40 | 21 | 16 | 3 | 0 | 10 |
  | Port-Calmes | 0 | 15/40 | 24 | 15 | 3 | 0 | 10 |
  | Gorges | 300 | 19/40 | 22 | 19 | 1 | 0 | 16 |
  | Gorges | 240 | 15/40 | 22 | 20 | 0 | 0 | 17 |
  | Gorges | 120 | 14/40 | 23 | 19 | 1 | 0 | 30 |
  | Couronne | 300 | 23/40 | 29 | 28 | 12 | 0 | 68 |
  | Couronne | 120 | 15/40 | 31 | 29 | 12 | 2 (837 et 848 s) | 112 |

  (« Gagnées ou menées » : camp avec les modèles vainqueur, ou en tête à 900 s. Couronne : victoires nettes 4 à 300 s,
  0 à 120 s.) Non mesurés : 180 s et 0 s ailleurs qu'à Port-Calmes (ni Gorges ni Couronne), 240 s à la Couronne ;
  240 s perdant déjà des parties à Port-Calmes et à Gorges, ils ne pouvaient plus changer la conclusion. Partout : réserves jamais négatives, triche 0, aucune
  erreur. Version 70 d'avant la phase C (même protocole) :
  Port-Calmes 19/40, labo 16, G1 12, G2 4 ; Gorges 20/40, labo 20, G1 17, G2 1 ; Couronne 22/40, labo 27, G1 27,
  G2 8 ; G3 0 partout. Commencer plus tôt fait perdre des parties (2 à 8 sur 40 selon la carte) sans amener le G3
  (2 parties sur 280, à la Couronne seulement, après 830 s). Cause relevée (Port-Calmes, Difficile, graine 10, I
  seul avec les modèles, état de l'étape toutes les 30 à 60 s) : à 300 s, ce sont les **crédits** et la chaîne de
  bâtiments (centrale 600, laboratoire 700, deuxième centrale 600, centres de données 500 ; réserves de 4 à 640, porte
  « retard » fermée la moitié du temps) : à 870 s il attend encore son premier centre de données. À 120 s, G2 vient
  vers 600 s, puis G3 attend ses **500 données** jusque vers 830 s, et ses 1 000 crédits ne sont pas réunis à 900 s.
  Le G3 dans une part notable des parties de 900 s demande donc un autre réglage (données, prix ou porte de l'armée),
  que la décision excluait : **à décider par le propriétaire** [tranché le 18 décembre 2026 : « On laisse ainsi »]. Les attentes liées au début (§ 9 de `testerBatimentsIA`,
  `ctrlDebut`, partie entière du § 17) et le guide (« Pas avant 5 minutes de jeu ») restent donc tels quels.
- **C. Échecs connus : « Les accepter »**. `testerGaleries('parties')`, 2e partie (Ultra Halden, graine 11 : J ne tire
  pas avant de gagner) : **échec accepté par le propriétaire le 18 décembre 2026**, verdict inchangé, libellé marqué
  (« s'il échoue : échec accepté… » ; d'abord « en échec : », écrit même sur une partie qui réussirait, corrigé à la
  relecture Fable) et commentaire au-dessus de `essaisParties` ; de même le relevé « Karsk ne tire que
  dans une partie ». « Ultra 2 / 3 » n'existe plus (`testerUltra` 3/3 et 4/4) ; `testerDefense('parties')` est
  toujours 3 / 6 (relevé ce jour à Port-Calmes : aucune batterie ni radar dans les trois parties) : **échec accepté par
  le propriétaire le 18 décembre 2026**, commentaire au-dessus de ses `essaisParties`, verdicts inchangés.

#### Petits défauts
1. **Fiche des ouvriers envoyés capturer le souvenir d'une pompe** : « Capture : en route vers la pompe », comme pour
   une pompe cachée debout (avant : « En mouvement »). `ordreSurFantome` marque l'ordre « aller » donné
   (`u.ordre.capture = true`, jamais chez l'invité ; tout nouvel ordre est un nouvel objet, sans marque) ; `etatUnite`
   la lit. (D'abord une WeakMap du poste, perdue à la reprise d'une sauvegarde : corrigé à la relecture Fable, la
   marque est sauvegardée avec l'ordre et contrôlée par sauvegarde.js, « ordre illisible » : true seulement, sur l'ordre
   « aller » d'un ouvrier ; l'instantané n'envoie pas les ordres.) Essai (brouillard, `testerBatimentsIA`) : même fiche
   et mêmes marques sur le souvenir et sur la pompe cachée, « En mouvement » après un déplacement ordinaire ; mutations
   « fiche du souvenir oubliée » et « marque lue sur tout ordre « aller » » ; essai de sauvegarde (12.11 : relue, quatre
   valeurs forgées refusées) et mutation « marque non contrôlée ». Chez l'invité (pas d'ordre reçu), « Disponible » dans
   les deux cas.
2. **Collecteurs, champ sous le clic** : sur un bâtiment hostile caché debout, ils récoltent maintenant (marque bleue),
   comme sur le souvenir d'un bâtiment détruit (`appliquerOrdreDroit`, branche « cible hostile »). Portée réelle : toute
   cible hostile (vue ou cachée, unité ou bâtiment, brouillard coché ou non) avec un champ sous le clic ; dans le jeu
   ordinaire aussi, des collecteurs sélectionnés avec des unités armées récoltent au lieu d'aller au point (comme quand
   rien n'est désigné). Les parties d'ordinateurs n'en changent pas (empreintes identiques). Essai : mêmes
   marques (rouge au centre, bleue au champ) et même ordre « recolter » dans les deux cas ; mutation « collecteurs
   envoyés au point ».
3. **« Galerie fermée : intouchable » sur une galerie mémorisée non vue** : `validerOrdre` lit l'état de la galerie
   que le camp connaît (`vueOrdre` : le souvenir quand elle n'est pas vue, brouillard coché et camp non voyant). Souvenir
   fermé : l'avis, quel que soit l'état réel. Souvenir ouvert et galerie refermée : ni avis ni ordre impossible,
   `appliquerOrdreSurSouvenir` envoie les unités armées au centre (« aller »), marque rouge au centre, comme sur une
   galerie ouverte ; l'hôte n'accepte toujours pas d'attaque sur une galerie fermée (aucun message qui trahisse).
   Galerie mémorisée fermée **détruite** hors de vue (relecture Fable) : `ordreSurFantome` donne la même réponse (avis
   dit par le poste, ordre sans cible vers le point, mêmes marques ; chez l'invité, avis local et une marque rouge comme
   `retourOrdreLocal`). Essai (quatre galeries : souvenir ouvert/fermé × réel ouvert/fermé, clic droit et
   attaque-déplacement, réponses des deux souvenirs fermés exigées égales ; galerie fermée détruite contre galerie
   fermée debout, clic droit, attaque-déplacement et minicarte) ; mutations « état réel lu », « attaque-déplacement
   traitée comme un clic droit », « souvenir fermé ignoré ». Hors ligne seulement : l'hôte tient la mémoire de chaque équipe humaine (`equipesSuivies`), l'ordre d'un invité y est donc lu
   de même, mais aucun essai en ligne (**essai ajouté en phase D**). **Limite (défaut d'avant, hors liste, non corrigé ;
   corrigée en phase D, point 1)** : la fiche de l'unité armée
   dit « Au combat » quand elle attaque un bâtiment caché debout (cible posée), « En mouvement » quand elle va au centre
   d'un souvenir (ici, ou dans `ordreSurFantome`) : la différence peut trahir la destruction ou la fermeture.
4. **Chantier du laboratoire de l'ordinateur** : **pas un défaut**. Mesuré de la pose à la fin : 35 à 53 s
   (35 s nominales plus le trajet de l'ouvrier), avec de rares écarts (57, 81 et une fois 173 s, cause non cherchée). Les
   « 100 à 300 s cumulées par carte » de la phase B additionnaient les arrêts de 5 s de toutes les parties. Rien changé.
5. **Avions de l'ordinateur comptés face à l'armée adverse** (porte « retard » des bâtiments d'IA) : `armeeModelesIA`
   ajoute à l'armée d'`epargneModelesIA` les avions armés du camp, pour la moitié de leur valeur (`valeurCombat`),
   comme `plusForteArmeeHostile` compte les avions adverses : même poids des deux côtés. Seulement là :
   `releveRetardIA`, `enRetardIA` et l'armée d'`economieIA` (jeu ordinaire, galeries) inchangés, d'où la référence
   inchangée. Essai (§ 17) : Difficile sans armée au sol, en retard ; avec des avions qui valent l'armée adverse, il
   n'est plus en retard et recherche G2, et `releveRetardIA` seul le dit toujours en retard ; mutation « avions de
   l'ordinateur ignorés ». Borne haute (relecture Fable) : des avions dont la moitié de la valeur reste sous l'armée
   adverse et la pleine valeur au-dessus le laissent en retard ; mutation « comptés à pleine valeur ».
6. **Avion qui visait une galerie refermée** : ordre et cible oubliés au pas suivant, au sol, au décollage et à
   l'atterrissage aussi (`majAvion` ; avant : seulement en vol, d'où les 0,6 s). Essai 12.11 (avion posé à un
   aéroport à l'arrêt et avion au décollage, encore au décollage au pas suivant ; ordre et cible posés, tous deux
   exigés oubliés) ; mutations « ordre gardé hors du vol » et « cible gardée hors du vol » (relecture Fable : la cible
   n'était pas posée, le libellé promettait plus que l'essai).
7. **Fiche de l'aéroport chez l'invité** (« Avions : 0 / 3 ») : l'hôte envoie les nombres d'avions et d'hélicoptères
   dans les champs de la batterie de l'instantané (`r.para`, comme le lanceur de satellites : format du codec
   inchangé) ; l'invité les lit bornés (`flotteRecue`, aéroport seulement), la fiche passe par `flotteAeroport` ; un
   souvenir n'en garde rien. Essai en ligne (1, 2 puis 1 avion ; texte de la fiche « Avions : 2 / 3 » lu dans le
   panneau ; souvenir sans flotte ; valeurs forgées bornées ; jamais sur un autre bâtiment) ; mutations « nombres
   absents de l'instantané », « souvenir qui garde sa flotte », « flotte lue sur un souvenir ».
8. **Blessé d'Ultra qui revient vers un point de repos** (Gorges, UH(J)-D g2, Lynx #49, 506 s) : **pas un défaut**.
   Suivi pas à pas : replié vers son réparateur (1957, 1420) à 497 s, il y arrive à 502 s ; à 504 s il poursuit un
   ennemi passé à portée, le lâche à 506 s et revient à son point de repos, qui est la place du réparateur (laisse
   ordinaire du moteur) ; il y est soigné de 523 à 534 s puis repart à l'assaut. Rien changé.
9. **Ordinateur aveugle et place de centrale** : `construireModeleIA` ne commande une centrale qu'à une place que son
   équipe voit (`emplacementVu`) ; place cachée, aucun ordre (avant : ordre refusé, réessayé). Identique pour un
   ordinateur voyant (`emplacementVu` toujours vrai). Essai (§ 17 : place cachée, place vue, voyant, et place près de
   l'eau cachée avec repli sur une place vue) ; mutations « place cachée commandée » et « sans repli ».

#### Essais manquants
10. **Branche « invité » de `ordreSurFantome`** : essai en ligne (`testerBatimentsIAEnLigne`, 10 quater) : souvenir
    forgé d'un bâtiment de l'hôte et bâtiment debout, une seule marque rouge au centre dans les deux cas ; ordres
    envoyés sans l'identifiant du souvenir (unité armée au centre, l'autre au point) ; mutation « marques de l'hôte
    posées chez l'invité ». Souvenir d'une pompe de l'adversaire avec un ouvrier (relecture Fable) : une seule marque
    rouge, comme sur la pompe debout ; mutation « marques jaune et rouge de l'hôte chez l'invité ».
11. **Ordre « chemin » d'un avion aux armes coupées** : essai 12.11 (deux points, passés sans tir ni marque, point
    d'attente au dernier) ; mutation « « chemin » qui ne sort pas des armes coupées ».

#### Fuites et résultats
- Parties de base (sans les modèles) du miroir, 20 par carte : 60 empreintes identiques à la version 70 d'avant la
  phase C (Port-Calmes, Gorges, Couronne).
- `testerBatimentsIA` 550/550 (Port-Calmes), 549/549 (Gorges), 549/549 (Couronne) (536/535/535 avant : 14 verdicts
  de plus, dont 7 mutations) ; `testerBatimentsIAEnLigne` 57/57 (53 avant : 4 de plus, dont 2 mutations) ; `testerSauvegarde` 36, 36 et 37 (inchangés) ;
  `testerUltra` 3/3 et 4/4, sept empreintes identiques à la version d'avant (Port-Calmes `3b68fe30`, `a377c2e0`,
  `952d925b` ; Gorges `d5c61fc6`, `23cfb54b`, `c0fd397f`, `3e91e5f`) ; `testerVaEtVientUltra` 15/15 ; `testerGaleries()` 84/84 ;
  `testerGaleries('parties')` 14/15 et 14/15 (échec accepté, ci-dessus) ; `avecGraine(7, testerDefense)` 84/84 ; `testerDefense('parties')` 3/6 (accepté) ; référence `30e17252`.
- Empreinte qui change : partie entière du § 17 (Difficile contre Difficile, graine 4242, 900 s, réglage coché, hors
  suite) `316a3c25` → `b290e782`, due au seul point 5 (avec `armeeModelesIA` ramenée à l'armée au sol : `316a3c25`).
  Les parties réglage coché d'un ordinateur Difficile avec des avions changent donc ; décochées, rien.
- Guide : rien de ce qu'il décrit n'a changé (début à 5 minutes, « collecteurs sur un champ : récolter »), pas refait.
- **Défauts notés, non corrigés** (hors liste) : la fiche « Au combat » / « En mouvement » des unités armées (point 3).
  Ajouté à la relecture Fable : `testerGaleries()` instable (une fois 83/84 sur cinq pages, voir « Résultats finaux »).
  **Les deux corrigés en phase D (18 décembre 2026)** : fiche « Au combat » (point 1) ; `testerGaleries()` rendu
  déterministe (point 2, cause : `Math.random`).

#### Relecture Fable (18 décembre 2026)
Quinze constats, tous vérifiés dans le code avant d'agir. (1 et 10 portent le même défaut.)
1. (important, le même) **Souvenir fermé d'une galerie détruite hors de vue** : `ordreSurFantome` ne donnait ni
   l'avis « Galerie fermée » ni la réponse de la galerie fermée encore debout (marque rouge au centre, ou aucune unité en
   marche en attaque-déplacement). **Corrigé** : même condition que `validerOrdre` (galeries actives, souvenir fermé, une
   unité armée non ouvrière), ordre sans cible vers le point (clic droit : toute la sélection ; attaque-déplacement :
   unités armées ou réparatrices non ouvrières), marques du retour de l'hôte (chez l'invité : une marque rouge, au centre
   pour le clic droit, au point pour l'attaque-déplacement, comme `retourOrdreLocal`), avis dit par ce poste
   (`notifier`, ou `message` genre « info » chez l'invité, comme l'avis que l'hôte lui relaie). Essai (clic droit,
   attaque-déplacement, minicarte : marques, avis, ordres des trois unités égaux, même curseur) ; mutation « souvenir
   fermé ignoré ». Chez l'invité (`testerBatimentsIAEnLigne`, page `?echo` où `galeriesEnLigne` vaut faux, coché le
   temps du contrôle) : souvenir fermé forgé contre une galerie fermée debout forgée dans l'index de l'invité, clic droit
   et attaque-déplacement : un avis local, mêmes marques, ordre envoyé sans cible ; mutation « traité chez l'invité comme
   chez l'hôte ». Non essayé : l'avis que l'hôte relaie pour une vraie galerie debout (il arrive un instant après l'avis
   local du souvenir : écart de délai seulement).
2. **Marque de capture perdue à la reprise d'une sauvegarde** : **corrigé**, marque dans l'ordre (`capture:true`),
   contrôlée par sauvegarde.js (« ordre illisible ») ; essai de sauvegarde 12.11 et mutation (copie de sauvegarde.js).
3. **Clause propre à l'invité non prouvée** : **essai ajouté** (Port-Calmes n'a pas de pompe et l'invité en refuse une reçue sur
   cette carte : pompe de J forgée dans l'index de l'invité ; ouvrier et unité armée : une seule marque rouge sur le
   souvenir comme sur la pompe debout) et mutation `if(roleMonde === 'invite')` → `if(false)`.
4. **Attaque-déplacement de `appliquerOrdreSurSouvenir` sans essai ; L[2] et L[3] mal contrôlés** : **essai ajouté**
   (quatre galeries rejouées en attaque-déplacement) ; les deux souvenirs fermés exigés égaux, ordre accepté et marques
   comprises, dans les deux genres d'ordre ; mutation « attaque-déplacement traitée comme un clic droit ».
5. **Point 6 : cible jamais posée, phase non exigée** : **essai resserré** (cible posée, oubliée exigée ; avion encore
   « au décollage » au pas suivant exigé) ; mutation « cible gardée hors du vol » (ligne `u.cible`).
6. **Point 9 : repli depuis une place d'eau cachée non essayé** : **quatrième cas ajouté** ; mutation `if(!pos)`.
7. **Point 1 : « tout nouvel ordre rend la fiche caduque » non essayé** : **essai ajouté** (déplacement ordinaire :
   « En mouvement ») ; mutation « marque lue sur tout ordre « aller » ».
8. **Point 7 : souvenir de l'aéroport et texte de la fiche non essayés** : **essai ajouté** (souvenir sans flotte,
   `flotteAeroport` d'un souvenir à 0, texte « Avions : 2 / 3 » lu dans la fiche) ; deux mutations indépendantes
   (`delete s.flotte` ôté ; garde `!b.souvenir` ôtée).
9. **Point 5 : poids borné par le bas seulement** : **essai ajouté** (moitié de la valeur sous le seuil, pleine valeur
   au-dessus : toujours en retard) ; mutation « comptés à pleine valeur » (`L.push(u, u)`).
10. (important, même mécanisme que 1) **Point 3 marqué « corrigé » sans réserve** : corrigé par le 1 ; annotation de la
   phase B complétée (reste la fiche « Au combat » / « En mouvement », notée ; corrigée en phase D, point 1).
11. **Note d'origine du point 9 non marquée** : **marquée** « corrigé le 18 décembre 2026 » (phase A).
12. **Durée du chantier : deux chiffres** : annotation de la phase B alignée sur le point 4 (35 à 53 s, écarts 57, 81, 173 s).
13. **« Écarts qui restent » : « tous corrigés »** : bandeau ramené aux quatre écarts, dernière phrase marquée fausse.
14. **Mesure B : 0 s non dit** : phrase complétée (180 s et 0 s à Port-Calmes seulement, 240 s pas à la Couronne) ; tête du
   point B : « décision non appliquée, en attente de la réponse du propriétaire ».
15. **Libellé « (en échec : … ) » même si la partie réussit** : **corrigé**, « (s'il échoue : … ) » ; condition inchangée.

**Résultats finaux** (après la relecture, pages neuves, code final) : `testerBatimentsIA` 559/559 (Port-Calmes), 558/558
(Gorges), 558/558 (Couronne) (9 verdicts de plus que la phase C, dont 5 mutations ; 550/549/549 avant la relecture) ;
`testerBatimentsIAEnLigne` 63/63 (6 de plus : 2 contrôles, la pompe et la galerie fermée, et 4 mutations ; 57 avant) ; `testerSauvegarde` 36, 36 et 37 ;
`testerUltra` 3/3 et 4/4, mêmes sept empreintes ; `testerVaEtVientUltra` 15/15 ; `testerGaleries()` 84/84. Ce dernier a
échoué une fois sur cinq pages neuves : 83/84, verdict « lourd : tir accepté… galLourd vrai tout le cycle puis faux à la
fermeture (19,5 s) », fermeture de la galerie de J non vue en 20,5 s (`fermeture.J` null, I à 19,51 s) ; les quatre
autres (dont trois lancées seules, rien d'autre en cours) 84/84. **Défaut hors liste, noté, non cherché ni corrigé** :
essai instable (cause inconnue ; d'autres suites tournaient dans d'autres onglets lors de l'échec, sans que ce soit
prouvé comme cause) [**cause trouvée et corrigée le 18 décembre 2026, phase D, point 2** : `Math.random`, pas les
autres onglets] ; `testerGaleries('parties')` 14/15 et
14/15 (échec accepté) ; `avecGraine(7, testerDefense)` 84/84 ; référence `30e17252`. Aucune empreinte ne change : la
relecture ne touche que l'interface (`ordreSurFantome`, `etatUnite`), la sauvegarde et les essais. Partie entière du
§ 17 (`b290e782`) non rejouée. Rien de ce que décrit le guide ne change : pas refait.
Restent ouverts : la décision B (en attente du propriétaire) ; le point 3 côté hôte en ligne (ordre d'un invité sur une
galerie mémorisée lu par la mémoire de l'hôte) n'a pas d'essai en ligne, seule la branche locale de l'invité en a un ; la fiche « Au combat » / « En mouvement » des unités armées.
(Phase D, 18 décembre 2026 : la décision B a été tranchée « On laisse ainsi » ; essai en ligne du point 3 côté hôte
ajouté ; fiche « Au combat » corrigée.)

### Reste à faire, phase B (17 décembre 2026, toujours `?v=70`, non publié)

Décisions du propriétaire (questions posées et réponses le 17 décembre ; les « 18 décembre » écrits d'abord étaient faux, corrigés à la relecture Fable 5.2) :

1. **Bâtiments d'IA de l'ordinateur** : « Plus agressif » (épargner plus vite ; laboratoire et G3 plus souvent).
2. **Trois écarts au cahier du lot IA 6** (Normale à 300 s fixes, Ultra sans `S.domine`, brouillage seulement en
   assaut) : **acceptés**.
3. **Frappe de précision** : « Corriger ». Le débord 0 de la Frappe était lu comme « rien » par `|| 80` : la zone
   évitée était trop large de 80 px, pour les délégués (`zonesDelegue`) comme pour Ultra (`analyserUltra`). Les deux
   lisent maintenant `(f.pouvoir in debord ? debord[f.pouvoir] : 80)` (le dépôt n'a aucun `??`). Référence
   `30e17252` inchangée (ni Ultra ni délégué dans le duel). Essai : zones 85 / 245 / 315 / 145 pour Frappe, Essaim,
   Marteau et marqueur de galerie, délégué et Ultra, deux mutations ; la borne haute de l'essai 14.6 resserrée de 260
   à 200 (c'est un renforcement : elle tue l'ancien code).
4. **« Arrêt » et délégués** : « Jusqu'au prochain ordre ».
5. **Aéroport à l'arrêt** : ni réparation, ni réarmement, ni décollage, et **tous ses avions** (même en vol) ont
   leurs armes coupées pendant l'arrêt.
6. **Électricité** : « demandés » (fiche de la centrale) et « demandée » (infobulle de la barre, titre du HTML),
   au lieu de « utilisés » / « utilisée ». Pour tenir dans la fiche à 1280 × 800 (250 px, 229 utiles), la parenthèse
   de l'eau devient « (+3 eau) » : « Produit 8 (+3 eau) · demandés : 14 » mesure environ 198 px, contre 249 px avec
   « grâce à l’eau ». Essai et deux mutations.
7. **Nom du camp** : « camp Bleu » partout. Neuf textes changés (`capturerExtracteur`, `suffixeCamp`,
   `ouvrirDialogueAlliance`, `baseVisee`, `verifierEliminations`, le mode `?echo`, `problemeRepriseEnLigne`,
   `demarrerHote`, `demarrerInvite`). Essai de source sur ces fonctions, plus `suffixeCamp` appelé, deux mutations.
8. **Captures du guide** : « Refaire ».
9. **Allers-retours d'Ultra** : « Corriger », et remettre les vraies attentes de `testerUltra`.
10. **Galeries de l'ordinateur** : « Régler » (il bâtit sa galerie plus tôt et s'en sert).
11. **Choix faits sans le propriétaire** : la liste complète lui a été montrée le 17 décembre
    (`choix-a-valider.md`, dossier de notes des sessions, 45 points). Réponses :
    - **Brouillard** (lot IA 3, choix 15) : « pas de trahison ». Le souvenir d'un bâtiment adverse détruit hors de vue
      répond maintenant comme un bâtiment caché encore debout : en visée d'attaque de modèle, « Bâtiment hors de vue »
      (au lieu de « Visez un bâtiment ennemi ») ; le curseur est le même (`fantomeLocal`, `estFantome`, rendus par
      `entiteSousEcran` au curseur et au clic, jamais à la sélection). Le clic droit et l'attaque-déplacement sur ce
      souvenir restaient un déplacement vers le point, marque verte : cela trahissait encore la destruction ; corrigé
      à la relecture Fable 5.2 (voir plus bas : même marque et même point que sur un bâtiment caché debout). Sans
      brouillard, rien ne change. Essai et deux mutations (puis sept de plus à la relecture).
    - **« Champs riches »** dans trois descriptions de cartes (Gorges, Val des Brunelles, Couronne) et deux lignes du
      guide : corrigé (tous les champs valent 10 000 depuis la v60). Essai sur les descriptions.
    - **Vaisseau des Surprises sur la Couronne** : « milieu » : il garde son arrivée au milieu d'un bord.
    - **Tous les autres choix** (points 9 à 45 de la liste : défilement, confort, difficulté en partie, onglet IA,
      missiles de Karsk, guide en HTML, galeries, défense antimissile, missiles lourds, allure des galeries, règles,
      collecteurs, Couronne, pompes, grande carte en ligne, immeubles, Trois Rivières, cartes des campagnes,
      brouillard et satellites, sauvegarde, connexion, fin de partie de l'invité, retour au menu, lots IA 1 à 7,
      Difficile et Ultra) : **validés par le propriétaire le 17 décembre 2026** (« ok »). Les mentions « Choix faits
      sans le propriétaire, à valider » des sections plus haut et de la section générale valent donc « validés le
      17 décembre 2026 », sauf les points changés ci-dessus.
#### Allers-retours d'Ultra corrigés (17 décembre 2026, décision du propriétaire « Corriger »)
- **Mesure de départ** (version 70, rejouée) : les deux cas assouplis de `testerUltra` avaient de nouveau un vainqueur
  (UU H(J) g1 : Karsk à 618 s ; Gorges UH(J)-D g2 : Ultra à 674 s) ; `LOT_IA.blesses` n'y change rien (même
  empreinte). Leurs verdicts d'origine sont remis (vainqueur exigé, victoire d'Ultra exigée) ; la correction de
  `defendreUltra` envisagée n'a donc pas été faite.
- **[rejoué] A4 pendant l'assaut** : un harceleur renvoyé au rassemblement puis enrôlé dans l'assaut en cours
  (`LOT_IA.rejoindre`) gardait son ordre « aller » ; la marche ne le remplaçait pas (unité en avance), d'où un retour
  de 400 px puis un renvoi en avant (Port-Calmes, UH(I)-D g2 galeries, pas irrégulier 202, Lynx #48 à 537-540 s).
  L'ordre est désormais effacé à l'enrôlement (sauf esquive ou recul en cours). `571b39fe` → `7c63271f`.
- **[rejoué] A2 « avion »** : les unités au sol de l'assaut poursuivaient un Rafale en vol hors de portée, à rebours de
  la marche, puis le point d'étape les ramenait (Gorges, UH(J)-D g2, 4 unités, 460 et 475 s). Une unité d'assaut qui
  tire au sol et en l'air (DCA exclue) lâche un avion hors de sa portée, ne le choisit plus, et le balayage du moteur
  (champ `scan`, existant) est retardé de `ULTRA.REFLEXION_AVION` = 0,8 s quand un avion est dans son rayon de
  poursuite (`avionAPoursuivreUltra`). Le moteur commun n'est pas modifié. `5dbf10a5` → `2af2ebf6`. (Relecture
  Fable 5.2 : 0,8 s était la période même de la réflexion, le délai expirait juste avant elle et le balayage reprenait
  l'avion ; maintenant période + 0,2 s, et le chemin vers l'avion est oublié avec lui ; Gorges UH(J)-D g2 `2af2ebf6` →
  `c0fd397f`, Ultra gagne à 636 s au lieu de 625.)
- **Non fait, non justifié par la mesure** : position de tir en défense, cliquet du Rempart, durée minimale de poste,
  mémoire d'échec des relances.
- **Résultats** : `testerUltra()` 3/3 à Port-Calmes et 4/4 à Gorges, sans assouplissement ; `testerVaEtVientUltra()`
  10/10 (nouvel essai, 8 mutations vérifiées) ; séries de 14 parties par carte : victoires contre Difficile 11/12 et
  12/12, inchangées ; va-et-vient A1 à A5 4 → 0 et 5 → 0. Référence `30e17252` inchangée ; quatre camps graine 99
  `930417e8` inchangée ; `testerBatimentsIA` 515/515 ; `testerSauvegarde` 33/33 (références identiques) ;
  `testerDefense` 84/84 ; `testerGaleries('parties')` 12/15 (Port-Calmes) et 10/15 (Gorges), inchangés.
- **Choix de l'auteur** : le code d'Ultra écrit `u.scan` (délai de balayage du moteur) ; seuil de 0,8 s non réglé
  (1,0 s depuis la relecture Fable 5.2 : `PERIODE_REFLEXION_IA` + 0,2).
- **Défauts notés, non corrigés** : un blessé replié revient parfois vers un point de repos resté derrière lui
  (Gorges, UH(J)-D g2, Lynx #49, 506 s) [**examiné le 18 décembre 2026 (phase C, point 8) : pas un défaut**, son point
  de repos est la place de son réparateur] ; des va-et-vient hors assaut restent (1 à 5 par partie, par exemple
  « défense → retour à un ordre périmé »), ils ne comptent pas dans A1 à A5.

#### Galeries de l'ordinateur réglées (17 décembre 2026, décision du propriétaire « Régler »)
- **Causes mesurées** (Port-Calmes, graines 1 à 20, 900 s) : Karsk Difficile ouvrait un projet lourd dès sa galerie
  finie (après 480 s), si bien qu'aucun léger n'était tiré (1 partie sur 20) ; Halden Difficile épargnait à 6 par
  seconde pendant que ses réserves dormaient au-delà de 1 200, puis perdait toute l'épargne au premier « retard »
  (galerie 0 fois sur 20 en DH-DK, 5 fois en NK-DH) ; l'Ultra mettait sa galerie derrière l'aéroport (chantier vers 570
  à 750 s).
- **Réglage, galeries cochées seulement** : `LOURD_IA.legersAvant = 1` (un tir léger ou un contre-tir avant tout
  lourd ; compteur par camp, jamais remis à zéro, `memoireGalerieIA(id).legersTires` (une galerie détruite puis
  rebâtie ne redemande pas de léger : relecture Fable 5.2 ; décision du propriétaire, 18 décembre 2026 : « Non, laisser tel quel »), contrôlé à la sauvegarde : entier de 0 à 10 000, sinon
  « galerie de l'ordinateur illisible ») ; Difficile `surplus` (épargne complète quand l'argent dort au-delà de la
  garde) et `tauxAuPrix` (Aiguille 7,2 par seconde, Terrier 6) ; Ultra `avantAeroport` (galerie juste avant
  l'aéroport dans son plan). Essayés puis retirés : `garde` (épargne gardée en difficulté : rien de plus, et retient
  1 200 sous l'attaque) et `planApres` 450 (sans effet).
- **Séries** (20 graines, 900 s ; bâtie / tir léger, avant → après) : Port-Calmes, Halden Difficile 0/0 → 19/19,
  Karsk Difficile 16/1 → 20/20, Ultra Karsk 9/0 → 20/9, Ultra Halden 6/0 → 14/3, Karsk Difficile contre Normale 12/3 →
  19/17 ; Gorges, Halden Difficile 7/2 → 19/17, Ultra Halden 4/0 → 7/0, Ultra Karsk 8/0 → 13/2.
- **Coût** : parties plus longues sur Port-Calmes (DK-NH, médiane de 673 à 834 s ; DH-DK, parties finies de 5 à 2) ;
  Gorges presque inchangé.
- **Essais** : `testerGaleries('parties')` 12/15 → 14/15 (Port-Calmes) et 14/15 (Gorges) ; `testerGaleries()` 83/83
  (8 essais `'reglage'` neufs, chacun avec sa mutation) ; `testerSauvegarde` 35/35 (à Port-Calmes seulement : 35/36 à
  la Couronne et 34/35 aux Gorges, voir la relecture Fable 5.2) ; `testerBatimentsIA` 515/515 ;
  `testerDefense` 84/84 ; `testerUltra` 3/3 et 4/4 ; référence `30e17252` inchangée. Graine de la partie d'essai DH-DK :
  24 → 57 (sur Port-Calmes, la 24 est l'une des rares graines sans galerie de Halden, armée en retard et aéroport
  détruit vers 540 s ; la 57 montre tout, contre-tir compris, sur les deux cartes). Attentes inchangées. (Relecture
  Fable 5.2 : le « 5 graines sur 50 » écrit d'abord ne reposait sur aucun relevé ; le relevé consigné est 19 parties
  sur 20 avec galerie et tir de Halden, graines 1 à 20. Le vert de la 3e partie montre que le comportement existe sur
  une graine choisie, contre-tir dans 2 parties sur 20 à Port-Calmes : ce n'est pas une mesure de fiabilité.)
- **Échec assumé** : le verdict 5 (Ultra Halden, graine 11) reste rouge sur les deux cartes. Port-Calmes : galerie à
  503 s (680 avant), missile commandé à 675 s, partie gagnée à 715 s, avant le tir (un léger de Halden prend 120 s).
  Gorges : l'Ultra ne domine jamais, ses réserves ne dépassent pas 410 environ, pas de galerie. Ultra Halden ne tire
  que dans 3 parties sur 20 (0 sur Gorges).
- **Défauts notés, non corrigés** : un avion qui attaquait une galerie en chantier garde son ordre 0,6 s après la
  fermeture (aucun dégât, mais compté comme faute par l'essai ; existait avant) [**corrigé le 18 décembre 2026**, phase C,
  point 6] ; Ultra Halden commande son premier
  missile 14 à 65 s après sa galerie finie (Karsk : quelques secondes) ; `testerDefense('parties')` reste 3/6 [**échec
  accepté par le propriétaire le 18 décembre 2026**] (deux
  Zénith pour un camp ; Halden longtemps en projet lourd) ; une page qui a déjà joué beaucoup de suites donne d'autres
  parties : mesurer sur une page neuve.

#### Ordinateur plus agressif avec les bâtiments d'IA (17 décembre 2026, décision du propriétaire « Plus agressif »)
Seuls les taux d'épargne de `IA_MODELES` changent : Normale 8, Difficile 16, Ultra 12 crédits par s (3, 4, 4 avant).
Les portes « armée » (retard, menace), le début à 300 s, les plafonds et les écarts sont inchangés. Aucun nouvel état
sauvegardé (`M.ep` reste au plus le prix d'une étape, 1000).
- **Pourquoi G3 n'arrivait jamais en 900 s** (relevé toutes les 5 s de la cause d'attente, en lecture seule) : le
  programme complet coûte 5 600 crédits loin de l'eau et 750 données, plus 240 s de recherche, à partir de 300 s. Le
  laboratoire est fini entre 440 et 820 s ; G3 avant 900 s est impossible quel que soit le taux (le plus tôt vu :
  964 s). Ce qui retient : l'argent et la porte retard/menace, autant l'un que l'autre ; les données presque jamais.
- **Essais** (90 parties en miroir à chaque fois) : 5 / 8 / 6 seuls, aucun effet ; 5 / 8 / 6 plus épargne sans arrêt
  au retard (porte de Difficile à 0,8), 22/60 victoires (37 %), rejeté ; **8 / 16 / 12, retenu** ; 10 / 24 / 18, pas
  mieux (l'épargne est bornée par le revenu).
- **Mesures en miroir** (Halden en J contre Karsk en I, Difficile et Ultra, 3 cartes, graines 1 à 5, 900 s ; avant
  remesuré sur `e5c94ff`) : victoires du camp avec modèles 30/60 → 34/60 (dans le bruit) ; laboratoire 21/60 → 31/60 ;
  laboratoire quand il mène 8/11 → 20/21 (but des trois quarts atteint) ; G1 16 → 28 ; G2 5 → 7 ; G3 0 → 0 ; attaques
  25 → 42. Aucune erreur, réserves jamais négatives, triche 0.
- **Couronne, 2 000 s** (Difficile et Ultra, 20 parties) : G3 dans 6 parties sur 20, entre 964 et 1 949 s (3 sur 20
  avant, entre 1 585 et 1 844 s).
- **Normale** (45 parties) : aucun effet mesurable (Normale n'est jamais bloquée à l'achat) ; 8 gardé, sans gain.
- **Non tenu** : G2 n'est pas courant à 900 s ; aller plus loin demanderait un début plus tôt, des coûts ou données plus
  bas, ou une porte armée assouplie (à décider par le propriétaire) **[tranché le 18 décembre 2026 : « On laisse ainsi »]**.
- **Attentes** : `ctrlEpargne` (4 / 12 → 16 / 48) et `ctrlEpGF` (8 → 32) suivent le nouveau taux décidé ; essai ajouté
  `ctrlTaux` (16 / 32 / 24 en 2 s) et trois mutations (ancien taux par niveau).
- **Vérifié** (pages neuves) : `testerBatimentsIA()` 519/519 Port-Calmes, 518/518 Gorges et Couronne ; en ligne 52/52 ;
  `testerSauvegarde` 35/35 à Port-Calmes (35/36 à la Couronne et 34/35 aux Gorges, non relevé alors : voir la relecture
  Fable 5.2) ; `testerUltra` 3/3 et 4/4 ; `testerVaEtVientUltra` 10/10 ; `testerGaleries('parties')` 14/15
  et 14/15 ; référence `30e17252` inchangée ; partie entière du § 17 (hors suite) `fe50a24d` → `316a3c25`.
- **Défauts notés, non corrigés** : le chantier du laboratoire de l'ordinateur dure souvent bien plus que ses 35 s (100
  à 300 s cumulées par carte : trajet de l'ouvrier ou chantier interrompu, non cherché) [**examiné le 18 décembre 2026
  (phase C, point 4) : pas un défaut**, 35 à 53 s par chantier, rares écarts à 57, 81 et 173 s, cause non cherchée] ; ses avions ne comptent pas dans son armée face à
  l'armée adverse (porte « retard » un peu trop sévère) [**corrigé le 18 décembre 2026**, phase C, point 5].

#### Guide refait (17 décembre 2026, décision du propriétaire « Refaire »)
- Les 21 captures refaites en version 70 (mêmes noms, 800 × 500), plus une 22e (`22-laboratoire-ia` : laboratoire en
  G2, cases « Délégués », boutons de recherche, de garde-fou et d'attaque, cartouche « Électricité · Modèle · Dérive »,
  placée au § 13). Scènes montées par script dans la page, comme en v62. Enregistrement : Edge sans fenêtre piloté
  depuis Python (protocole de débogage), zone 1280 × 800, JPEG 800 × 500, recompressées (guide 2,02 Mo).
- Textes du guide mis à jour pour la phase B : « demandés » / « demandée », « Arrêt » jusqu'au prochain ordre, aéroport
  à l'arrêt (tableau et fiche de l'avion), descriptions des cartes sans « champs riches » ; légendes 05, 10 et 11
  corrigées d'après les nouvelles images. Vérifié dans le navigateur intégré : 64 images chargées, 18 liens du
  sommaire bons, version 70.
- Non refait : les vignettes des tableaux ; aucune capture ne montre un message « camp Bleu ».

12. **Relecture** : « Ok + test fable 5.2 » : relecture et essais par Fable 5.2 à la fin de la phase B.

#### Relecture Fable 5.2 (17 décembre 2026)
Relecture de `3c22863..4cd41fb` par Fable 5.2, chaque constat contre-vérifié par un second relecteur ; corrections
faites ensuite, sans commit, finies dans la nuit du 17 au 18 décembre. Aucun `Math.random` ajouté ; référence `30e17252` inchangée.
- **Brouillard, ordres sur le souvenir d'un bâtiment détruit** (important) : le clic droit, l'attaque-déplacement, la
  minicarte et l'invité donnaient un déplacement, marque verte au point cliqué, là où un bâtiment caché encore debout
  donne « attaquer » et une marque rouge au centre : la destruction se voyait. Corrigé : `ordreSurFantome` (jeu.js),
  appelé par trois fonctions nommées que les écouteurs appellent (`clicDroitVue`, `clicAttaqueVue`,
  `clicDroitMinicarte`) : unités armées qui pourraient le viser (et ouvriers sur une pompe capturable) au centre,
  marque rouge (jaune pour la capture) ; les autres au point cliqué, marque verte ; attaque-déplacement : seules les
  unités qui pourraient le viser, marque rouge au point ; chez l'invité, une marque rouge au centre (comme
  `retourOrdreLocal`). L'id du souvenir n'est jamais envoyé, rien ne passe par le codec. Différence restante, visible
  seulement en suivant les unités : elles marchent au centre (« aller ») au lieu de s'arrêter à portée (« attaquer »).
  Essai : marques et ordres comparés au bâtiment caché debout (clic droit, attaque-déplacement, minicarte, repli au
  sol), sélection mixte (unité armée, ouvrier, DCA) ; mutations : chaque câblage ôté, repli au sol ôté, garde
  `selection` ôtée. Branche « invité » de `ordreSurFantome` non essayée (pas d'essai en ligne ajouté).
- **Visée de modèle sur le souvenir** : mêmes contrôles qu'un bâtiment debout, laboratoire d'abord (`viserModeleVers` :
  `empechementAttaque` / `empechementDefenseModele` sur le souvenir, puis « hors de vue » / « rien à redémarrer »).
  Essai : laboratoire à l'arrêt, réserves insuffisantes, « Redémarrer » ; mutation (ancienne réponse d'emblée).
- **Curseur d'une galerie mémorisée** : un bâtiment connu mais non vu se lit sur son souvenir (`pourCurseur`, appelé
  par `cleCurseur`). Essai : galerie vue ouverte, refermée hors de vue ou détruite, même curseur ; mutation. **Non
  corrigé** : l'avis « Galerie fermée : intouchable » de `validerOrdre` lit toujours l'état réel d'une galerie
  mémorisée non vue (fuite d'avant la phase B ; la corriger touche la validation de l'hôte, laissée) [**corrigé le 18
  décembre 2026**, phase C, point 3, galerie détruite comprise depuis la relecture Fable du même jour ; reste la fiche
  « Au combat » / « En mouvement », notée ; **corrigée le 18 décembre 2026, phase D, point 1**].
- **Aéroport à l'arrêt, point d'attente créé sur place** (important) : jamais retiré, l'avion sans point d'attente ne
  rentrait plus après la mort de sa cible et redécollait seul après chaque réarmement. Corrigé : le point créé porte
  `coupe:true` et `majAvion` l'oublie dès la fin de l'arrêt (en vol comme au sol) ; tout autre point d'attente le
  remplace. Nouvel état sauvegardé : `sauvegarde.js` (`voirAttente`) refuse une marque autre que `true`, ou sur une
  unité qui n'est pas un avion (« avion illisible »). Commentaire faux sur l'attaque-déplacement corrigé (il tourne sur
  le point de l'ordre s'il en suivait déjà une). Essais ajoutés (12.11) : avion prêt cloué malgré son ordre (suivi pas
  à pas), point créé puis oublié (il rentre, se pose, ne redécolle pas), « aller » suivi sans combat, attaque-déplacement
  déjà suivie, gardes du vaisseau-mère de la Normale et d'Ultra, sauvegarde du point marqué ; une mutation chacun, la
  sauvegarde par une copie de `sauvegarde.js` modifiée (`sauvegardeModifiee`). En ligne : borne des 3 avions par
  aéroport éprouvée (avion légitime en quatrième position), mutation (borne ôtée).
- **Ultra, `REFLEXION_AVION`** (important) : 0,8 s, la période même de la réflexion ; le délai expirait au pas de la
  réflexion suivante, juste avant elle, et le balayage du moteur reprenait l'avion. Maintenant
  `PERIODE_REFLEXION_IA` (0,8, nommée) + 0,2 s, et le chemin calculé vers l'avion est oublié avec lui. Essai : trois
  réflexions rejouées dans l'ordre du moteur, l'avion tenu au-delà de la portée : jamais repris, avance de 300 px sur
  300 attendus ; mutations 0,8 (3 reprises) et 0,5 (18 reprises). Conditions (a) esquive et (b) phase d'assaut :
  scènes ajoutées, une mutation chacune ; (c) `!D.aerien` réfuté par le second relecteur (inatteignable), rien ajouté.
  `testerVaEtVientUltra` 10 → 15 verdicts. `testerUltra` : Port-Calmes 3/3 (mêmes vainqueurs et durées) ; Gorges 4/4,
  UH(J)-D g2 `2af2ebf6` → `c0fd397f` (Ultra gagne à 636 s au lieu de 625 s), les trois autres inchangés.
- **`testerSauvegarde`, « pouvoir en cours »** : la partie finissait avant t2 = 800 (Couronne 756 s, Gorges 582 s).
  Copie de `3c22863` rejouée : aux Gorges, l'échec existait avant la phase B (fin à 582 s) ; à la Couronne, la partie
  finissait à 857 s avant la phase B (le changement vient de la phase B). t2 = 560 : premier pouvoir à 412 / 443 /
  491 s, fin à 1 105 / 582 / 756 s (Port-Calmes, Gorges, Couronne) : l'essai sauvegarde toujours une partie en cours.
  Les chiffres annoncés plus haut (« 35/35 ») ne valaient qu'à Port-Calmes ; la phase A (« 34 / 34 sur la Couronne »)
  était juste à son heure.
- **Galeries, essais** : mutation c1 refaite (seul le tir lourd compté en trop : léger 1, lourd 2) ; l'ancienne
  « mutation » de `legersTires` à la sauvegarde renommée « témoin du critère », et une vraie mutation ajoutée (copie de
  `sauvegarde.js` sans le contrôle) ; épargne : surplus avec garde du collecteur (1 500, garde 400 : 0 puis 14,4) et
  en difficulté (20 000 : 0, 0), deux mutations ; commentaires « de cette galerie » corrigés : le compteur est par
  camp, jamais remis à zéro (remettre à zéro quand une galerie est rebâtie ? **tranché le 18 décembre 2026 : « Non, laisser tel quel »**).
  Commentaire « graine 24 » périmé et chiffre « 5 graines sur 50 » sans relevé corrigés.
- **Essai « camp Bleu »** : `lancerEcho` au lieu de `chargerScriptReseau` dans `FN_CAMP` (et `originaux`) ; mutation
  « camp rouge » écrit en dur dans `lancerEcho` : l'essai échoue.
- **Textes** : libellé 14.6 « 200 px » ; renvoi « Lot IA 6 bis » remplacé par la section « Ordinateur plus
  agressif avec les bâtiments d'IA » de cette phase B ; « champs riches » retirés des commentaires de `cartes.js` (Gorges, Val des
  Brunelles ; Port-Calmes précisé : ses deux paires du sud sont doublées, 20 000 au même point, ce qui était juste) et
  du tableau des cartes ; ancienne fiche de la centrale annotée ; toutes les dates « 18 décembre 2026 » → 17.
- **Guide** : § 11 (un bâtiment déjà vu peut être désigné ; détruit entre-temps, rien ne le dit) ; § 13 sans
  « Aveugle (brouillard)… », plafond de dérive 70 en Normale, 80 en Difficile et Ultra (70 en assaut), titre « (option) » ;
  légende 09 « Vu par le tireur » (image inchangée) ; en-tête « textes et images mis à jour le 17 décembre 2026 » ;
  tableau de l'aéroport précisé. Guide refabriqué ; 64 images chargées, 18 liens du sommaire bons.
- **Résultats** (pages neuves) : `testerBatimentsIA()` 536/536 Port-Calmes, 535/535 Gorges et Couronne (519 / 518
  avant) ; `testerBatimentsIAEnLigne()` 53/53 (52 avant) ; `testerSauvegarde()` 36/36 Port-Calmes, 36/36 Gorges, 37/37
  Couronne (une mutation de plus ; tout vert sur les trois cartes) ; `testerUltra()` 3/3 et 4/4 (empreintes comparées à
  une copie de `4cd41fb` : seule Gorges g2 change) ;
  `testerVaEtVientUltra()` 15/15 ; `testerGaleries()` 84/84 ; `testerGaleries('parties')` 14/15 et 14/15 (échec connu,
  Ultra Halden graine 11) ; `avecGraine(7, testerDefense)` 84/84 ; référence `30e17252` inchangée. Non rejouées :
  quatre camps graine 99 (`930417e8`) et la partie entière du § 17 (`316a3c25`).
- **Écarts qui restent** (brouillard) [**les quatre écarts ci-dessous corrigés ou essayés le 18 décembre 2026**, phase C, points 1, 2, 10 et 11 ; la dernière phrase est fausse, voir sa marque] : chez l'invité, la branche de `ordreSurFantome` n'a pas d'essai (l'instantané
  n'est pas filtré par le brouillard : un bâtiment caché debout y est connu, la branche est donc vivante) ; ouvriers
  envoyés capturer une pompe : sur un souvenir, la fiche dit « En mouvement », sur une pompe cachée debout « Capture :
  en route vers la pompe » ; collecteurs sélectionnés avec un champ sous le clic : marque bleue de récolte sur un
  souvenir, verte sur un bâtiment debout ; l'ordre « chemin » des avions aux armes coupées n'est pas essayé (« aller »
  l'est). Pour les unités armées, la fiche dit la même chose en route (« En mouvement », « En route »). [**Faux, vu le 18
  décembre 2026** : « Au combat » sur un bâtiment caché debout (cible posée), « En mouvement » sur un souvenir ; défaut
  noté, non corrigé, phase C, point 3 ; **corrigé le 18 décembre 2026, phase D, point 1**.]

### Reste à faire, phase A (17 décembre 2026, toujours `?v=70`, non publié)

Le propriétaire veut développer ce qui reste avant de publier (« avant de publier on va développer tout ce que reste a
developper ») ; inventaire en lecture seule (`inventaire-reste-a-faire-2026-12-17.md` dans les notes de session),
puis phase A, les points sans décision (« Oui, phase A »). Le jeu hors ligne ne change pas (duel décoché `30e17252`).
- **Textes** : menu d’accueil « Sept cartes, de Port-Calmes aux Trois Rivières » (« Cinq cartes » avant ; la remarque du
  guide sur ce texte retirée) ; aide des commandes : onglet IA, à la souris seulement ; trois commentaires de `jeu.js`
  faux (pompe et bâtiments d’IA « jamais en ligne », vues du brouillard « à valider » alors que validées le
  2 décembre 2026) ; guide : l’alerte d’arrêt vient « quand le nombre de bâtiments à l’arrêt augmente » (remarque R2
  de la revue v63) ; `enServiceCalcul`, jamais appelée (R5), retirée ; notes des lots IA 5, 6 et 7 remises à jour.
- **En ligne, construction** : l’invité contrôle chez lui le bâtiment requis (`envoyerOrdreInvite`, même motif que
  `validerOrdre`) : une centrale sans usine est refusée tout de suite au lieu de partir « envoyée ». L’essai des
  galeries en ligne attend désormais que l’usine posée chez l’hôte soit arrivée chez l’invité.
- **Essais du lot IA 6 écrits** (§ 17 de `testerBatimentsIA`, 72 attentes dont 32 mutations) : parade (mutation),
  rythme de Normale (180 s) et d’Ultra (recharges seules, deux mutations), ordre de « Redémarrer » (usine avant
  caserne, mutation de `rangRedemarrageIA`), `productionSeule` (Normale ne redémarre pas sa centrale, Difficile oui,
  mutation), état de l’ordinateur d’un camp qui n’est pas un joueur ou absent de la partie refusé à la reprise.
- **Essai en ligne d’un ordinateur actif chez l’hôte** (`testerBatimentsIAEnLigne`, 10 ter) : sa réflexion commande une
  centrale reçue par l’invité, puis un black-out que l’invité voit à son nom ; la vraie boucle de l’hôte appelle bien
  `modelesIA` pour ce camp. Plus l’essai du contrôle de construction chez l’invité et sa mutation.
- **Captures d’écran** d’une attaque de l’ordinateur (notes de session, `capture-attaque-ordinateur-*.jpg`) : alerte
  « Black-out lancé par le camp Rouge : Usine de blindés à l’arrêt 45 s. », fiche « À l’arrêt (camp Rouge) : 41 s »,
  cartouche « 1 bâtiment à l’arrêt ». Lisible en 1280 × 720 ; en 800 px de large, la fin de l’alerte passe sous le
  cartouche (défaut d’affichage déjà noté, non corrigé).
- **Essais en échec réparés** : galeries en ligne (prix mesuré faussé par une livraison de minerai : collecteurs vidés
  pendant la mesure), grande carte en ligne (filtre de l’essai resté sur « xtracteur »), sauvegarde sur la Couronne
  (32 / 34, comme sur la v69 publiée : deux parties finies avant leur second point ; durées raccourcies, 900 → 800 s
  et 560 → 500 s).
- **Galeries, parties entières** (`testerGaleries('parties')`) : graines 1 à 20 relevées pour chaque partie avec les
  critères des verdicts. 1re partie : graine 2 → 10. 2e (Ultra Halden) et 3e (Difficile Halden contre Difficile
  Karsk) : aucune graine ne convient ; Halden ne finit (Ultra) ou ne bâtit (Difficile) sa galerie dans aucune partie,
  Karsk ne tire que dans une. C’est le comportement de l’ordinateur, à décider avec le propriétaire : laissé en
  échec. `testerDefense('parties')` (3 / 6) en dépend (batterie bâtie après une galerie hostile) : laissé aussi. [**Échecs acceptés par le propriétaire le 18 décembre 2026**, phase C, décision C.]
- **Laissés, sans effet pour le joueur** : place de la centrale de l’ordinateur près de l’eau (cinq essais) et
  interrupteur d’essai `sansModeles` sauvegardé (le changer modifierait l’ordinateur ou le format des sauvegardes) ;
  alerte « les deux causes » impossible en jeu (R1 : son essai existant est gardé) ; limites d’une sauvegarde modifiée
  à la main non contrôlées (R4, comme pour les galeries et les radars).

Vérifié (pages neuves `?v=72a` à `?v=72k`, serveur local sans cache) : `testerBatimentsIA()` **457 / 457** à Port-Calmes,
**456 / 456** aux Gorges et sur la Couronne ; en ligne : bâtiments d’IA **45 / 45**, galeries **20 / 20** (19 / 20
avant), défense 21 / 21, grande carte **19 / 19** (18 / 19 avant), brouillard 20 / 20, immeubles 17 / 17, règles 7 / 7,
sauvegarde 13 / 13, confort 12 / 12 ; `testerSauvegarde` 33 / 33 à Port-Calmes, **34 / 34** sur la Couronne (32 / 34
avant) ; collecteurs 14 / 14, deux cibles 18 / 18, satellites 29 / 29 ; `testerGaleries('parties')` **12 / 15** (10 / 15
avant) ; Ultra 2 / 3 et défense 3 / 6 (échecs connus ; décidé le 18 décembre 2026 : Ultra 2 / 3 n’existe plus, défense 3 / 6 échec accepté par le propriétaire) ; escarmouche sans erreur ; duel décoché
**`30e17252`**.

### Lot IA 7 : bâtiments d’IA en ligne (11 décembre 2026, `?v=69`, publié le 12 décembre 2026)

Septième lot des « bâtiments d’IA », programmé avant le lot IA 6 sur l’accord du propriétaire (« ok pour tes
recommandations », cahier `lot-ia-7-cahier.md`, § 12). Les lots IA 1 à 5 se jouent maintenant **en ligne**, si l’hôte
coche la case du salon. L’ordinateur ne construit toujours rien de tout cela (lot IA 6).

- **Réglage** : nouvelle variable `calculEnLigne` (même modèle que `galeriesEnLigne` et `brouillardEnLigne`), la case
  « Bâtiments d’IA » de l’hôte sur les deux écrans de préparation du salon (`caseCalculSalon`, branchée par
  `brancherCaseGaleriesSalon`), décochée par défaut, texte décidé (`PHRASE_CALCUL_SALON`). Elle part chez les invités
  par la description du salon et les données de lancement (`reglagesSalon` : champ `calcul` seulement cochée ;
  `reglagesDuDebut` : booléen vrai seul ; `appliquerReglagesInvite`), et elle est dite dans le texte des réglages et
  dans le message de début. `calculActif()` lit la case du menu hors ligne et celle du salon en ligne ; quatre lectures
  directes de `optionCalcul` (vol au déchargement, `tuer`, dessin des arrêts, appel de `majCalcul`) passent maintenant
  par `calculActif()`. `demarrer` crée le stock de données en ligne seulement si la case du salon est cochée (la case du
  menu n’y joue aucun rôle, comme avant). `?calcul=1` ne coche que la case du menu ; en mode d’essai `?echo`,
  `lancerEcho` le lit pour les deux mondes.
- **Codec** (`reseau.js`) : centrale, laboratoire et centre de données ajoutés **en fin** de table des bâtiments, après
  le lanceur (indices d’avant inchangés). **Section IA** en fin d’instantané, annoncée par le bit 16 de l’octet de
  drapeaux de l’en-tête, écrite **entière** à chaque instantané (complet ou différences ; elle ne dépend d’aucune
  base) : par camp, génération acquise, garde-fous, données, dérive, incident, vol et brouillage subis, délégués
  cochés, recharges des attaques et défenses, repères de la lecture de la carte ; par bâtiment touché, arrêt (et s’il
  vient d’un incident), défense retournée, protection, recherche, garde-fou. Sans le réglage : bit à 0, aucun octet,
  instantanés identiques à ceux d’avant. Durées en dixièmes de seconde.
- **Chez l’invité** : `appliquerIAInvite` applique la section avec l’instantané qui la porte, en contrôlant tout (camps
  de joueurs seulement, nombres bornés, durées à 600 s au plus, recherche et garde-fou seulement sur un laboratoire,
  clés inconnues ignorées) ; un bâtiment d’IA reçu sans le réglage est ignoré (`batimentRecu`).
- **Ordres** : `rechercherModele`, `attaqueModele`, `defenseModele`, `gardeFou` et `delegue` ont un code réseau
  (`rechModele`, `attModele`, `defModele`, `gardeFou`, `delegue`, dans `CODES_ORDRES` et `REGLAGES.typesOrdres`) ;
  l’invité les contrôle avant l’envoi (`envoyerOrdreInvite`, comme le satellite) et l’hôte les revalide. Case du salon
  décochée : refusés des deux côtés. Les messages (« Laboratoire détruit… », incident, attaques subies) passent par la
  voie existante des messages par camp. `MOTIF_SANS_ATTAQUES` et `MOTIF_SANS_DELEGUES` ne disent plus « hors ligne ».
- **Dérive d’un camp tenu par l’ordinateur** (décision du propriétaire) : **gelée** (`majDerive`, une ligne), puisque
  personne n’y pose de garde-fou, en attendant le lot IA 6. D’abord en ligne seulement ; **étendue hors ligne** le
  12 décembre 2026 (décision du propriétaire après la relecture de Fable 5.2 : une partie en ligne reprise hors ligne
  confie à l’ordinateur des camps qui ont un modèle). Essai `testerBatimentsIA` § 16 avec sa mutation.
- **Sauvegarde** : une partie avec bâtiments d’IA se **reprend en ligne** (avant : refusée avec
  `MOTIF_CALCUL_EN_LIGNE`, qui ne sert plus) ; la case du salon prend la valeur de la sauvegarde (`restaurer`,
  `demarrerReprise`). Une reprise hors ligne ne touche pas la case du salon.
- **Menu** : le texte de la case « Bâtiments d’IA » dit « Parties en ligne : au choix de l’hôte, dans le salon. »
  Guide illustré mis à jour (§ 13, 14, 16, 17).

**Attentes réécrites** (accord du propriétaire : garder ce qu’elles protègent, case du salon décochée, et ajouter
l’inverse), dans `verif-missions-moteur.js` :
- `testerSatellites` : le lanceur reste en fin de la table du codec d’avant ; seuls les trois bâtiments d’IA viennent
  après lui.
- `testerBatimentsIA` § 1 : table du jeu en ligne inchangée ; table du codec d’avant inchangée, les trois ajoutés à sa fin.
- § 7 et 9 bis : reprise en ligne **acceptée**, même empreinte, case du salon prise de la sauvegarde ; reprise hors
  ligne sans effet sur la case ; case du salon cochée, l’hôte crée bien le stock en ligne (attente ajoutée).
- Recherche, attaque et défense, garde-fou, délégué : chaque ordre **a** un code réseau et se relit à l’identique ;
  case du salon décochée, l’hôte le refuse et rien n’est prélevé (comme avant) ; cochée, il l’accepte (attente ajoutée
  pour chacun).

**Vérifié** (11 décembre 2026, navigateur intégré caché, serveur local sans cache du port 8768, pages neuves, `?v=69`) :
- `testerBatimentsIA()` : **380 / 380** à Port-Calmes (375 avant), **379 / 379** sur la Couronne de Varenne et sur les
  Gorges de Varsèche (374 avant) ; duel de référence, réglage décoché, **`30e17252`** inchangé.
- `testerBatimentsIAEnLigne('bia')` (nouveau, page `?echo&calcul=1&perte=0&verif`) : **42 / 42**, dont **9
  mutations** (section non appliquée, bâtiments absents de la section, case du salon ignorée par la porte, ordre non
  contrôlé par l’invité, réglage perdu en route, dérive de l’ordinateur non gelée, bâtiment d’IA reçu sans le
  réglage, section écrite sans le réglage, camp inconnu accepté) : chacune fait échouer son contrôle, qui repasse
  ensuite. L’essai tourne **case du menu décochée** de son début jusqu’à la reprise (`?calcul=1` coche aussi celle du
  menu ; un vrai hôte n’a que celle du salon ; `restaurer` la remet ensuite d’après la sauvegarde). L’essai couvre : la case et la chaîne hôte → invité ; un **vrai salon** de `reseau.js` dans la
  page (écran de l’hôte rendu avec la case cochée et son texte, l’invité lit « calcul » ; case décochée, il reçoit des
  réglages sans « calcul ») ; le codec (section complète relue à l’identique,
  absente sans le réglage, tronquée refusée) ; l’invité construit une centrale, reçoit le laboratoire, recherche G1,
  lance un black-out sur une caserne de l’hôte, redémarre sa centrale arrêtée, coche un délégué, pose un garde-fou, et
  voit à chaque fois l’état de l’hôte (données, génération, dérive, recharges, arrêts, protection) ; section forgée
  bornée ; refus sans le réglage ; dérive de l’ordinateur gelée ; sauvegarde de l’hôte reprise en ligne sans
  `calcul=1` dans l’adresse (la case vient de la sauvegarde) ; aucun rejet en série.
- `testerSauvegarde` **33 / 33** ; `testerSatellites` 29 / 29 ; `testerCollecteurs` 14 / 14 ; `testerDeuxCibles` 18 / 18.
- En ligne : `testerSauvegardeEnLigne` 13 / 13 ; `testerBrouillardEnLigne` 20 / 20 ; `testerDefenseEnLigne` 21 / 21 ;
  `testerImmeublesEnLigne` 17 / 17 ; `testerReglesEnLigne` 7 / 7 ; `testerConfortEnLigne` 12 / 12.
  `testerGaleriesEnLigne` 19 / 20 et `testerGrandeCarteEnLigne` 18 / 19 : **mêmes échecs sur la v68 sans ce lot**
  (copie de `HEAD` extraite et servie à part, puis supprimée) ; voir « Défauts hors du lot ».

**Non vérifié** :
- Un vrai salon entre deux navigateurs (serveurs de messagerie publics) : seulement de vrais salons de `reseau.js`
  dans une seule page (mode d’essai `?echo`, et l’écran de l’hôte rendu par l’essai).
- L’écran : volet du navigateur masqué, rien vu à l’œil (fiche du laboratoire de l’invité, croix de la carte réduite
  chez l’invité) ; la case du salon n’est vérifiée que dans le code HTML rendu.
- Le poids de la section IA n’a pas été mesuré en partie : au plus 48 repères de 6 octets par camp qui a la lecture de
  la carte, 10 fois par seconde.
- Les bâtiments d’IA en ligne sur la grande carte à huit camps.

**Relecture indépendante par Fable 5.2** (11 décembre 2026, lecture du code seule, sur `957ff08..4900db9`) :
- **Défaut corrigé** : `majDelegues` sautait les camps de l’ordinateur et les éliminés **avant** d’effacer les repères
  périmés de la lecture de la carte. En ligne, un camp de joueur confié à l’ordinateur (absence de 2 minutes, reprise
  avec un joueur en moins) ou éliminé sans fin de partie gardait ses repères, et la sauvegarde faite plus de 60 s après
  était refusée à la reprise (« lecture de la carte illisible »). Inatteignable hors ligne avant ce lot. La purge passe
  maintenant avant le saut. Essai ajouté (`testerBatimentsIA` § 15, 2 verdicts, dont une mutation qui remet l’ancien
  ordre et fait échouer le contrôle) : **382 / 382** à Port-Calmes, duel `30e17252`, `testerSauvegarde` 33 / 33,
  `testerBatimentsIAEnLigne` 42 / 42.
- **Question au propriétaire** (choix de règle) : une partie en ligne reprise **hors ligne** confie à l’ordinateur des
  camps qui ont un modèle ; leur dérive montait (le gel ne valait qu’en ligne) et l’ordinateur ne pose jamais de
  garde-fou. **Réponse (12 décembre 2026) : « Geler partout »** : gel étendu hors ligne (voir plus haut).
- **Limites des essais relevées** (non corrigées, dites ici) : en mode `?echo`, `calculEnLigne` est commune aux deux
  mondes, donc le verdict « réglage transmis chez l’invité » ne peut pas échouer (la chaîne réelle est couverte par les
  appels directs à `reglagesSalon` / `reglagesDuDebut` / `appliquerReglagesInvite` et par le vrai salon de l’essai) ;
  la reprise en `?echo` ne reproduit pas l’ordre de `demarrerHote` (couvert par `testerBatimentsIA` § 9 bis) ; la
  section forgée n’est essayée qu’en objet et par une troncature d’un octet ; jamais avec des pertes de paquets ; le
  verdict « octets d’avant » compare le drapeau et la longueur, pas chaque octet.
- **Correction relue à son tour par Fable 5.2** (lecture seule) : bonne, aucun défaut bloquant ; rien d’autre que
  `controler` refuserait pour un camp passé à l’ordinateur. Limites de l’essai § 15 relevées : sous mutation, seul
  l’effacement échoue (le refus de `restaurer` n’est pas vérifié) ; la sauvegarde est prise après avoir remis J non
  éliminé ; `majDelegues` est appelé directement, hors ligne. Non vérifié : ce que l’ordinateur fait d’une unité encore
  marquée « déléguée » après avoir repris un camp de joueur (marque inerte pour la sauvegarde).
- Essais rejoués après le gel étendu : `testerBatimentsIA` 384 / 384 à Port-Calmes (duel `30e17252`), 383 / 383 à
  la Couronne et aux Gorges ; `testerSauvegarde` 33 / 33 ; `testerBatimentsIAEnLigne` 42 / 42.
- Commentaires périmés corrigés (`sauvegarde.js`, `jeu.js`, `reseau.js`). Relevé aussi : après un salon de reprise
  fermé, la case du salon garde la valeur de la sauvegarde pour le salon suivant (visible, comme pour les galeries).

**Choix faits sans le propriétaire, à valider** :
1. Durées reçues bornées à 600 s chez l’invité (la plus longue du jeu : 240 s de recharge).
2. Les cases de délégués reçues ne sont contrôlées que dans leur forme (l’invité ne fait qu’afficher ; l’hôte décide).
3. Une reprise hors ligne ne touche pas la case du salon ; une reprise en ligne la règle d’après la sauvegarde.
4. Le menu dit « Parties en ligne : au choix de l’hôte, dans le salon. », comme les autres cases.

**Défauts hors du lot** (notés, non corrigés ; présents sur la v68) :
- (Corrigé le 17 décembre 2026 : collecteurs de I vidés pendant la mesure, voir « Reste à faire, phase A ».)
  `testerGaleriesEnLigne`, « lot B : hôte payé 800 » : l’hôte mesure 750 (50 de moins, sans doute un déchargement de
  collecteur pendant la mesure) : deux fois sur la v69 et une fois sur la v68. Un passage avec 5 % de pertes simulées
  (page sans `perte=0`) a échoué ailleurs (un missile de galerie non recréé chez l’invité), non reproduit sans pertes.
- (Corrigé le 17 décembre 2026 : défaut de l’essai, son filtre gardait les messages contenant « xtracteur » alors que le
  jeu dit « Pompe capturée » depuis la v59.) `testerGrandeCarteEnLigne`, « capture : propriétaire I… » : le message de
  capture n’arrive pas chez l’invité dans le temps de l’essai (`capture: null, messages: []`). Même échec sur la v68.
- (Corrigé le 17 décembre 2026 : contrôle chez l’invité, essai et mutation dans `testerBatimentsIAEnLigne`.) Un ordre de construction de l’invité qui manque d’un bâtiment requis (centrale sans usine) partait avec « envoyé » et
  n’était refusé que par l’hôte.

### Lot IA 5 : délégués des modèles (11 décembre 2026, `?v=68`, publié le 12 décembre 2026 avec la v69)

Cinquième lot des « bâtiments d’IA » (synthèse § 5), sur l’accord du propriétaire (« on peut lancer le lot 5 »), avec
les propositions de `lot-ia-5-questions.md` acceptées telles quelles (« ok pour tes propositions »). Toujours **hors
ligne**, derrière le réglage « Bâtiments d’IA », décoché par défaut. Les seuils reprennent ceux de l’ordinateur Ultra ;
**aucun n’a été mesuré ni équilibré en jouant**. L’ordinateur n’a pas de délégués (lot IA 6) ; rien en ligne (lot IA 7).

- **Quatre délégués** (`DELEGUES`, `DELEGUE`, `CLES_DELEGUES`), une case chacun dans la fiche du laboratoire,
  **décochées au départ** :
  - **Logistique (G1)** (`delegueLogistique`) : un collecteur vide immobile depuis 5 s (loin de son champ et de la
    file du dépôt) cède le passage vers le dépôt, plein depuis 12 s il recule vers son champ, puis reprend son ordre
    de récolte ; un collecteur dont lui-même ou le champ est menacé par une unité ennemie armée (320 px) rentre au
    bord du dépôt, y attend (6 s au moins, tant que la menace reste à moins de 400 px), puis reprend sa récolte ; un
    ouvrier sans ordre répare le bâtiment entamé le plus proche (1 400 px, la règle de l’ordinateur).
  - **Tactique (G2)** (`delegueTactique`, `zonesDelegue`) : une unité sans ordre dans le cercle annoncé d’un pouvoir
    ou d’un missile de galerie ennemi (ou la charge du vaisseau-mère) en sort par le plus court, avec les mêmes
    débords qu’Ultra, puis revient ; une unité armée sous 30 % de ses PV va vers un réparateur adapté (véhicules ou
    infanterie ; Karsk sans réparateur : le dépôt le plus proche ; hélicoptères exclus), puis revient à sa place à
    80 % ou au bout de 45 s.
  - **Défense (G3)** (`delegueDefense`, `groupesDelegue`) : ennemis armés vus à moins de 600 px d’un bâtiment,
    regroupés (320 px) ; pour chaque groupe, les défenseurs sans ordre les plus proches (1 100 px au plus) y vont en
    attaque-déplacement jusqu’à environ 1,6 fois sa force (valeur de combat) ; plus de menace : ils rentrent.
  - **Lecture de la carte (G2, brouillard seulement)** (`delegueCarte`) : toutes les 2 s, distance de chaque ennemi
    vu (à moins de 1 300 px) au plus proche de nos bâtiments ; au moins 3 qui se sont rapprochés de 30 px : alerte
    « Lecture de la carte : armée ennemie en approche au nord (N unités vues). », une toutes les 45 s au plus ;
    repères des dernières positions vues (une croix blanche par case de 320 px sur la carte réduite, avec le nombre,
    qui s’efface en 60 s, ou dès que la position est revue). **Aucune triche** : seulement ce que l’équipe voit.
- **Règles communes** : un délégué n’agit que coché, pour un camp tenu par un joueur, avec une génération **en
  service** au moins la sienne (`delegueActif`) ; coupé pendant un incident du modèle (`incidentEnCours`) et
  laboratoire à l’arrêt (génération en service 0). Cocher demande la génération **acquise** (`empechementDelegue`) ;
  décocher est toujours permis et lève les marques du délégué. Un délégué ne prend que des unités **sans ordre**
  (`librePourDelegue`) ; tout ordre du joueur sur une unité lève sa marque (`lacherDelegues`, une ligne dans
  `appliquerOrdre`), « Arrêt » compris. « Arrêt » tient l'unité hors des délégués jusqu'au prochain
  ordre du joueur qui la fait agir (`arretJoueur = true`, décision du propriétaire du 17 décembre 2026, phase B ; réglage
  coché et camp d'un joueur seulement ; jamais un avion, qui rentre, ni un collecteur, déjà garé). Le drapeau est levé
  par `leverArretJoueur` : tout ordre qui désigne l'unité, une construction (même sans ouvrier désigné : `ouvrierPour`
  peut choisir un ouvrier arrêté), et, pour une attaque-déplacement, seulement les unités qui reçoivent l'ordre ;
  `confierCampAOrdinateur` l'efface. Il est posé même sans délégué coché (exception voulue au « créé seulement quand il
  sert »). Contrôlé par `voirDelegue` (« délégué illisible ») et par le refus « sans le réglage » (essais 14.14, en
  ligne 7 bis). (Avant la phase B : un délégué pouvait la reprendre une demi-seconde plus tard.) Rien n’est dépensé ; pas de dérive en
  plus ; aucun tirage au hasard (réflexion par créneaux de 0,5 s, `majDelegues`, appelée à la fin de `majCalcul`).
- **Marques** : une unité prise par un délégué porte `delegue` {de, genre, ordre, x, y, t, reprise?} : le délégué,
  ce qu’il fait (abri, passage, reparer, esquive, repli, defense, retour), l’ordre qu’il a donné (le même objet que
  l’ordre de l’unité), son point de départ, l’heure, et pour un collecteur son ordre de récolte d’avant. Un
  collecteur suivi pour l’immobilité porte `delegueImmobile` {x, y, t}. Sur le camp : `delegues` (cases cochées) et
  `carte` {alerteT, suivi, reperes}. Rien n’est écrit sans case cochée.
- **Ordre** `delegue` {id du laboratoire, cle, actif} : `TYPES_ORDRES`, `validerOrdre`, `appliquerOrdre` ; **pas de
  code réseau**, refusé sans le réglage, donc en ligne.
- **Sauvegarde** (`sauvegarde.js`) : tout est sauvegardé et repris (l’ordre de la marque reste le même objet que
  l’ordre de l’unité, grâce au codec qui garde les liens) ; chaque valeur est contrôlée (« délégués illisibles »,
  « lecture de la carte illisible », « délégué illisible ») ; sans le réglage : refusés.
- **Affichage** : dans la fiche de son propre laboratoire, les quatre cases **remplacent la description** (les neuf
  boutons occupent déjà toute la colonne d’actions) ; case active en vert, coupée par un incident en orange,
  grisée avec sa raison quand elle ne peut pas être cochée ; infobulle « Délégué défense (G3) : … Ne contredit jamais
  vos ordres, ne dépense rien ; coupé pendant un incident du modèle. État : actif. ». Croix blanches sur la carte
  réduite (`dessinerReperesMinicarte`). Menu : le texte de la case « Bâtiments d’IA » annonce les délégués (« Cinq
  premiers lots »).

**Relecture avant de rendre** (conseiller, 11 décembre 2026), deux défauts du lot corrigés, avec un essai chacun :
- un repère de plus de 60 s restait sur la carte quand la lecture de la carte était coupée (incident, courant,
  laboratoire à l’arrêt), et la sauvegarde aurait alors été refusée à la relecture (« lecture de la carte
  illisible ») : les repères périmés sont maintenant effacés à chaque créneau, délégué actif ou non (`majDelegues`) ;
- une unité renvoyée après 45 s de repli, toujours sous 30 %, repartait aussitôt vers le réparateur : elle rentre
  maintenant d’abord (`delegueTactique`, une ligne) ; arrivée, elle peut repartir si elle est toujours très abîmée.
- Le comportement après « Arrêt » (point 4 ci-dessous) a été décrit correctement dans le guide et ces notes.

**Vérifié** (11 décembre 2026, navigateur intégré, serveur local sans cache du port 8768, pages neuves, `?v=68`) :
- Avant d’écrire les essais, la suite **inchangée** a été rejouée sur le moteur modifié : **315 / 315** à Port-Calmes.
- `testerBatimentsIA()` : **375 / 375** à Port-Calmes (315 avant ce lot), **374 / 374** sur la Couronne de Varenne et
  sur les Gorges de Varsèche (314 avant). **60 attentes ajoutées** (section 14, dont 2 après la relecture), **aucune attente existante
  modifiée** : chiffres ; fonctions pures ; cocher / décocher (générations, brouillard, refus, rien d’écrit tout
  décoché, jamais en ligne ni sans le réglage) ; quand un délégué agit (génération en service, laboratoire à l’arrêt,
  incident, ordinateur, brouillard) ; logistique (ouvrier qui répare, collecteur menacé qui rentre puis reprend,
  « Arrêt » qui le libère, collecteur coincé qui cède ou recule) ; tactique (esquive et retour, repli et retour à
  80 % ou après 45 s) ; défense (un seul défenseur suffit, plus pour une menace plus forte, retour ; intrus caché par
  le brouillard ignoré) ; délégués coupés pendant l’incident ; lecture de la carte (alerte, texte, pause, immobiles
  sans alerte, repères gardés hors de vue puis effacés) ; sauvegarde puis reprise identique (avec marques), témoin
  des plus grandes valeurs, **19 sauvegardes abîmées refusées chacune pour sa raison**, partie sans le réglage ; rien
  d’écrit sans délégué ; infobulles ; **13 mutations** qui font chacune échouer leur contrôle (génération acquise au
  lieu d’en service, pas de coupure pendant l’incident, carte sans brouillard, ordre du joueur contredit, ordre du
  joueur qui ne lâche pas l’unité, défense sans proportion, brouillard ignoré, collecteur qui ne reprend pas, blessé
  qui ne revient pas à 80 %, zone sans la portée réelle des impacts, alerte sans pause, repère gardé sur une position
  revue, décocher qui garde les marques). Les deux essais ajoutés après la relecture échouent bien avec l’ancien
  code (remis à part le temps d’un passage : 373 / 375, exactement ces deux-là, dont « lecture de la carte illisible »).
- Réglage décoché : duel de référence **`30e17252`** identique (germe 4242, 300 s) ; `testerSauvegarde()` **33
  réussis** ; `testerCollecteurs()` **14 / 14** ; `testerDeuxCibles()` **18 / 18** (Port-Calmes).
- À l’écran, partie réelle à Port-Calmes (`?calcul=1`, scène montée par script : deux centrales, laboratoire, G3) :
  fiche du laboratoire avec les quatre cases, **contenu 183 pour un cadre de 183** à 1280 × 800 et à 1280 × 720
  (colonne d’actions 183 / 183 aussi) ; cases vertes quand actives, orange pendant un incident, « Carte » grisée sans
  brouillard avec sa raison ; **clic de souris** sur « Défense » : case décochée dans le jeu. Brouillard posé par
  script : deux croix blanches sur la carte réduite (l’une avec « 4 », l’autre plus pâle). Aucune erreur dans la
  console.
- Guide refait en version 68 (nouvelle partie « Délégués des modèles » au § 13).

**Non vérifié** : une partie jouée à la souris du début à la fin avec les délégués ; leur comportement dans une
grosse bataille (embouteillages, allers-retours d’unités) ; le coût en temps de calcul sur la grande carte à 8 camps ;
l’alerte d’approche et les croix dans une vraie partie avec brouillard (seulement par la suite d’essais et par
script) ; les autres suites (galeries, défense, brouillard, satellites, confort, règles, immeubles, pompes, Ultra, en
ligne) : seules des fonctions du réglage « Bâtiments d’IA » ont changé, plus une ligne dans `appliquerOrdre` (sans
effet sans marque) ; **l’équilibrage** (aucun chiffre n’a été joué) ; aucune relecture par Fable 5.2 pour l’instant.

**Défaut noté hors du lot** (**corrigé le 17 décembre 2026, phase B**, décision du propriétaire) : dans `analyserUltra` (et repris tel quel dans `zonesDelegue`, pour garder
le même comportement), le débord de la frappe de précision vaut 0 dans la table, mais `debord[f.pouvoir] || 80`
donne 80, puisque 0 compte comme « rien » : la zone évitée autour d’une frappe est donc 80 px plus large que prévu
(prudence en plus, pas de plantage). Correction possible : `?? 80` aux deux endroits, à décider.

**Choix faits sans le propriétaire, à valider** :
1. **Ordre de récolte** : un collecteur qui récolte sur ordre est traité comme « au travail normal » : le délégué
   logistique peut le détourner (abri, passage) et lui rend ensuite son ordre de récolte. Un collecteur garé par
   « Arrêt » n’est jamais touché.
2. **L’esquive ne vaut que pour les unités sans ordre** : une unité que vous déplacez traverse une zone annoncée
   si vous l’y envoyez.
3. **Hélicoptères exclus du repli** (ils esquivent seulement au sol) ; les avions ne sont pris par aucun délégué.
4. **Marques et « Arrêt »** : une unité prise garde la trace du délégué et de son point de départ ; tout ordre de
   votre part la lâche, y compris « Arrêt ». **Tranché** (17 décembre 2026, phase B) : « Arrêt » tient l'unité hors des
   délégués jusqu'à votre prochain ordre (essais 14.14, en ligne 7 bis).
5. **Croix blanches** sur la carte réduite pour les repères, avec le nombre d’unités, de plus en plus pâles.
6. **Les quatre cases remplacent la description** du laboratoire dans la fiche (faute de place ailleurs).
7. **Seuils** repris d’Ultra (et quelques-uns ajoutés : 6 s d’abri au moins, 400 px pour reprendre, 1 400 px pour
   réparer, 1 100 px de poursuite, 3 unités et 30 px en 2 s pour l’alerte, cases de 320 px) : rien n’a été mesuré.
8. **L’ordinateur** n’a pas de délégués (lot IA 6) ; **en ligne** rien (lot IA 7 : pas de code réseau).

**Limites** : les sauvegardes v67 s’affichent « ancienne version » (règle habituelle) ; les captures du guide datent
de la v63 (pas de cases « Délégués » dans les images).

### Lot IA 4 : dérive des modèles et garde-fous (11 décembre 2026, `?v=66`, publiée le 11 décembre 2026 avec la v67)

Quatrième lot des « bâtiments d’IA » (synthèse § 3), sur l’accord du propriétaire (« On peut lancer le lot suivant,
sans publier »). Toujours **hors ligne**, derrière le réglage « Bâtiments d’IA », décoché par défaut. **Pas la
« version forte »** (le modèle qui devient un camp). Tous les chiffres sont ceux de la synthèse, **jamais mesurés ni
équilibrés en jouant**. L’ordinateur n’a toujours pas de laboratoire : il n’a donc pas de dérive (lot IA 6).

- **Jauge de dérive**, de 0 à 100 par camp (`DERIVE`, `ajouterDerive`, `majDerive`, appelée par `majCalcul`). Elle
  monte avec le modèle **en service** (G2 : +2 par minute, G3 : +5 ; G1 : rien ; `deriveParSeconde`) et à chaque
  attaque lancée (champ `derive` de `ATTAQUES` : black-out +5, vol +8, brouillage +5, prise de contrôle +12, black-out
  de zone +12 ; une ligne dans `lancerAttaque`). Les défenses ne comptent pas. Elle ne redescend jamais d’elle-même.
- **Garde-fous** (`GARDE_FOUS`, `empechementGardeFou`, `commanderGardeFou`, `avancerGardeFou`, ordre `gardeFou`) : trois
  niveaux, dans l’ordre, 200 + 50 données, 350 + 100, 500 + 150, 40 s chacun au laboratoire **en service**, payés à la
  commande sans remboursement. Le laboratoire est **occupé** : pas de recherche de modèle pendant un garde-fou, ni
  l’inverse. Laboratoire détruit : le garde-fou en cours est perdu (alerte), les niveaux posés restent au camp.
  Chaque niveau retire 25 % des hausses (`facteurDerive` : ×0,75, ×0,5, ×0,25), celles du modèle comme celles des
  attaques.
- **Avertissements** à 60 et 85 (`seuilsFranchis`, `texteAvertissementDerive`) : une alerte au camp seulement, au
  moment où la jauge franchit le seuil en montant (rien à garder en mémoire, donc rien à sauvegarder).
- **Incident à 100** (`declencherIncident`) : 40 s. Le laboratoire et deux autres bâtiments du camp tirés au hasard
  (`candidatsIncident`, `choisirIncident`) sont **à l’arrêt**, avec exactement les effets d’un black-out (même champ
  `arret`, marqué `incident:true`, `par` = le camp lui-même). Plus aucun modèle en service : la parade physique
  existante arrête toutes les attaques en cours du camp, et `empechementAttaque` refuse toute nouvelle attaque
  (« Incident du modèle : attaques coupées encore N s. », même si le laboratoire est reconstruit entre-temps). Tous
  les camps sont prévenus. La jauge reste figée à 100 pendant l’incident, puis passe à 50 (`DERIVE.retour`).
  « Délégués coupés » : il n’y a pas encore de délégués (lot IA 5) ; `incidentEnCours(camp)` est prête pour eux.
- **Crochets dans le code du lot 3** (lignes ajoutées autour des textes verrouillés par les mutations de la section
  12, aucun de ces textes changé) : `majAttaques` ne soumet pas un arrêt d’incident à la parade physique (sinon il
  serait levé au pas suivant, puisque le camp n’a plus de modèle) ; « Redémarrer » refuse un bâtiment arrêté par un
  incident (`MOTIF_INCIDENT_REDEMARRER`) et ne le compte pas pour l’état du bouton ; fiche « À l’arrêt (incident du
  modèle) : N s » (`ligneEtatAttaque`) ; cartouche « incident du modèle (N s) · … » (`texteEffetsSubis`) ; pas
  d’alerte « le laboratoire d’IA subit un black-out » pendant un incident ; infobulle du modèle « (laboratoire à
  l’arrêt : incident du modèle) ». Dans `majAttaques`, l’arrêt d’incident est reconnu par la marque posée sur le
  bâtiment (`b.arret.incident`), et une défense retournée ne peut pas porter cette marque (refusée à la reprise :
  le moteur l’aurait sinon ignorée pour toujours). Une ruine laissée par un laboratoire en cours de garde-fou ne
  garde pas le garde-fou (`souvenirDe`).
- **Corrigé en passant** (limite notée au lot 3, « à corriger au lot IA 6 », devenue atteignable dès maintenant par
  l’incident) : la fiche d’un centre de données dont le laboratoire est à l’arrêt (black-out ou incident) dit « À
  l’arrêt : laboratoire à l’arrêt » au lieu de « électricité insuffisante ».
- **État** (créé seulement quand il sert ; une partie sans dérive se sauvegarde comme au lot 3) : sur le camp
  `derive` (créée à la première hausse), `gardeFous` (niveau acquis, 1 à 3), `incident` (secondes restantes) ; sur le
  laboratoire `gardeFou` {niveau, reste} ; sur les bâtiments arrêtés `arret` {reste, par, incident:true}.
- **Sauvegarde** (`sauvegarde.js`) : tout est sauvegardé et repris ; chaque valeur est bornée, avec un message propre
  à chaque contrôle (« dérive illisible », « garde-fou illisible », « incident illisible », « effet d’attaque
  illisible » pour un arrêt d’incident mal formé). Un garde-fou en cours n’est accepté que sur un laboratoire, pour le
  niveau qui suit, jamais avec une recherche ; un incident seulement jauge à 100 ; un arrêt d’incident seulement par
  son propre camp, 40 s au plus, pendant l’incident de ce camp, jamais sur une défense retournée. Sans le réglage :
  refusés (« sans le réglage »).
- **Ordre** `gardeFou` {id du laboratoire} : `TYPES_ORDRES`, `validerOrdre`, `executerOrdre` ; **pas de code réseau**
  (`CODES_ORDRES` et `reseau.js` non touchés), refusé sans le réglage, donc en ligne.
- **Affichage** : neuvième bouton « Garde-fou N » dans la fiche du laboratoire (trois rangées de trois, juste après
  la recherche ; grisé avec sa raison ; le niveau acquis entre dans la signature du panneau) ; la ligne d’état du
  laboratoire dit « · garde-fou 2 : 24 s » (« (en pause) » sans courant) ; indicateur « Dérive » dans le cartouche
  sous la barre (nombre arrondi vers le bas, orange de 60 à 85, rouge au-delà, « incident » pendant l’incident ;
  infobulle avec la hausse par minute après garde-fous) ; infobulle de chaque attaque : « dérive du modèle +N (moins
  avec les garde-fous) ». Couleur orange `#f0913a` ajoutée à la feuille de style.
- **Menu** : le texte de la case « Bâtiments d’IA » annonce la dérive, les garde-fous et l’incident (« Quatre premiers
  lots »).
- **Hasard** : le seul tirage du lot est le choix des deux bâtiments de l’incident (deux `Math.random`), jamais fait
  réglage décoché. `choisirIncident` est une fonction pure qui reçoit ses tirages (les essais les fixent).
  **À savoir pour les essais** : une scène d’essai qui porterait la jauge à 100 sans fixer les tirages ferait un
  tirage au hasard, donc un résultat qui peut changer d’une fois à l’autre.
  **Pour le jeu en ligne (lot IA 7)**, ce tirage devra être rendu identique chez l’hôte et l’invité (ou fait par
  l’hôte seul).

**Vérifié** (11 décembre 2026, navigateur intégré, serveur local sans cache du port 8768, pages neuves, `?v=66`) :
- Avant d’écrire les essais, la suite **inchangée** a été rejouée sur le moteur modifié : **231 / 231** à
  Port-Calmes. **Correction** : une première version de ces notes disait qu’aucune scène de la section 12 (attaques
  du lot 3) n’atteignait 60 ; c’était faux. Mesuré ensuite : la dérive y monte **jusqu’à 91**, sans jamais atteindre
  100. Pour que ces scènes restent indépendantes de la dérive (et qu’aucune ne déclenche un jour un incident tiré au
  hasard), la préparation de la section 12 met la dérive à zéro (`facteurDerive` remplacée par 0 le temps de la
  section, remise en place à la fin) : **deux lignes de code ajoutées (plus un commentaire), aucune attente changée**. Mesuré après : dérive au
  plus 4,5 avant la section 13, aucun incident avant elle.
- `testerBatimentsIA()` : **301 / 301** à Port-Calmes (231 avant ce lot), **300 / 300** sur la Couronne de Varenne et
  sur les Gorges de Varsèche (230 avant). **70 attentes ajoutées** (section 13), **aucune attente existante
  modifiée** (vérifié sur le fichier : aucune ligne retirée par le premier commit ; le second change seulement la
  préparation de la section 12 et la section 13) : chiffres ; fonctions pures (part gardée, hausse par seconde, seuils, choix de l’incident avec tirages
  hors bornes) ; hausse due au modèle en service (rien en G1 ; +1 en 30 s en G2 ; +1 en 12 s en G3 ; rien faute de
  courant ; rien laboratoire à l’arrêt ; rien pour l’ordinateur) ; hausse par attaque (5, 8, 12 ; 2,5 et 1,25 avec
  deux et trois garde-fous ; rien pour une attaque refusée ni une défense) ; avertissements (une fois, au camp, en
  montant, les deux d’un coup dans l’ordre, aussi par la hausse du modèle) ; incident (laboratoire et deux bâtiments,
  jamais le QG, jauge figée, alertes des deux camps, attaque en cours arrêtée, attaque refusée sans rien prélever,
  Redémarrer refusé, fiche, cartouche, fin, retour à 50 puis remontée, aucune protection posée) ; candidats (ni QG,
  ni laboratoire, ni galerie fermée, ni chantier, ni bâtiment déjà arrêté ; un bâtiment protégé, oui) ; un seul
  candidat ; laboratoire déjà arrêté par un black-out ; attaque qui porte à 100 ; garde-fous (paiement, refus sans
  rien prélever, laboratoire occupé dans les deux sens, pause sans courant, fiche, fin et alerte, niveaux 2 et 3,
  « trois garde-fous posés », laboratoire détruit, frein de la hausse du modèle) ; sauvegarde puis reprise identique
  (avec et sans incident), témoin des plus grandes valeurs, témoin d’une défense retournée sans marque d’incident,
  **30 sauvegardes abîmées refusées chacune pour sa raison** (dont une défense retournée marquée « incident ») ; partie sans le réglage ; rien d’écrit sans dérive ; jamais en ligne ; textes de la barre, de
  l’infobulle, des fiches et des boutons ; **14 mutations** qui font chacune échouer leur contrôle (garde-fous sans
  effet, attaque sans dérive, modèle sans dérive, génération acquise au lieu d’en service, pas d’incident à 100, jauge
  non ramenée à 50, QG arrêté par l’incident, incident levé par la parade physique, attaques permises pendant
  l’incident, Redémarrer qui lève l’incident, garde-fou qui avance laboratoire à l’arrêt, données du garde-fou non
  prélevées, garde-fou pendant une recherche, seuil atteint sans avertir).
- Réglage décoché : duel de référence **`e396da9d`** identique (germe 4242, 300 s ; rejoué à part, et aussi par la
  section 9 avec le réglage coché) ; `testerSauvegarde()` **33 réussis**, 0 échec, à Port-Calmes. Tout cela
  **rejoué après les corrections de la relecture** (marque d’incident, défense retournée, `souvenirDe`, section 12),
  avec les chiffres ci-dessus.
- À l’écran, partie réelle à Port-Calmes (`?calcul=1`, 1280 × 800, scène montée par script : deux centrales,
  laboratoire, G3, dérive 72,4, un garde-fou posé et le deuxième en cours) : fiche du laboratoire à **neuf boutons
  sur trois rangées, contenu 183 pour un cadre de 183** ; fiche « En service · modèle : G3 · garde-fou 2 : 24 s »
  (sur deux lignes, contenu 183 pour 183) ; cartouche « Dérive 72 » en orange, infobulle juste. Dérive portée à 100 :
  cartouche « incident » en rouge, seconde ligne « incident du modèle (40 s) · 3 bâtiments à l’arrêt » (cartouche
  de 874 à 1 270 px, dans l’écran), fiche « À l’arrêt (incident du modèle) : 40 s », boutons d’attaque grisés avec
  « Incident du modèle : attaques coupées encore 40 s. ». **Clic de souris** sur « Garde-fou 2 » : 350 réserves et
  100 données prélevées, fiche « … · garde-fou 2 : 40 s ». Aucune erreur dans la console.
- Guide refait en version 66 et relu dans le navigateur (§ 13 : colonne « Dérive » du tableau des attaques, nouvelle
  partie « Dérive des modèles et garde-fous », aucun repère `{{…}}` oublié, aucune image manquante).

**Non vérifié** : une partie jouée à la souris du début à la fin ; un incident arrivé « naturellement » en jouant
(seulement par la suite d’essais et par script) ; l’allure de l’orange et du rouge du cartouche regardée de près
(capture réduite) ; d’autres tailles de fenêtre que 1280 × 800 (en particulier 1280 × 720, où `#actions` est plus
bas) ; l’écran n’a pas été revu après les corrections de la relecture (elles ne touchent pas l’affichage) ;
la fenêtre « Sauvegarder » de l’écran avec un garde-fou ou un incident en cours (la sauvegarde est vérifiée
par la suite) ; les autres suites (galeries, défense, brouillard, satellites, confort, règles, immeubles, pompes, en
ligne : seules des fonctions du réglage « Bâtiments d’IA » ont changé, et `tuer` seulement réglage coché) ; les
cinq autres empreintes de référence de la v60 ; **l’équilibrage** (aucun chiffre n’a été joué). (La relecture
par Fable 5.2 a été faite ensuite : voir plus bas.)

**Limites** : l’ordinateur n’a ni laboratoire ni dérive (lot IA 6) ; les captures du guide datent de la v63 (pas de
« Dérive » dans le cartouche des images) ; un bâtiment arrêté par un incident est refusé à une attaque ennemie avec
le message habituel « Ce bâtiment subit déjà une attaque. » (texte verrouillé par une mutation du lot 3, laissé tel
quel) ; les sauvegardes v65 s’affichent « ancienne version » (règle habituelle).

**Choix faits sans le propriétaire, à valider** :
1. **Hausse due au modèle selon la génération EN SERVICE** (comme les attaques du lot 3), pas la génération acquise :
   un modèle redescendu faute de courant, ou un laboratoire à l’arrêt, ne fait plus dériver.
2. **Les réductions des garde-fous s’additionnent** (−25 %, −50 %, −75 %) ; l’autre lecture (multipliées : ×0,75,
   ×0,56, ×0,42) est à une ligne près (`facteurDerive`).
3. **Garde-fous** : ni modèle ni courant exigés pour les commander (ils n’avancent qu’avec le laboratoire en
   service) ; « laboratoire occupé » compris comme « pas de recherche de modèle en même temps » (les attaques et les
   défenses restent possibles pendant un garde-fou).
4. **Avertissements** : au camp seulement (l’adversaire n’apprend que l’incident).
5. **Une attaque qui porte la jauge à 100 part quand même** ; l’incident se déclenche au pas suivant (un vingtième
   de seconde) et l’arrête aussitôt (parade physique).
6. **Pendant l’incident** : jauge figée à 100, puis 50 à la fin (et non 50 dès le début) ; les défenses restent
   permises (sauf Redémarrer sur un bâtiment de l’incident) ; **pas de protection de 90 s** après l’incident (ce
   n’est pas une attaque).
7. **Bâtiments de l’incident** : n’importe quel bâtiment fini du camp sauf le QG, le laboratoire (arrêté à part), une
   galerie fermée, une ruine et un bâtiment déjà à l’arrêt ou retourné ; un bâtiment protégé contre les attaques peut
   être tiré. S’il y en a moins de deux, l’incident en arrête moins. Un laboratoire déjà à l’arrêt par un black-out
   le reste (l’arrêt de l’adversaire n’est pas remplacé). Conséquence : ce laboratoire peut revenir avant la fin de
   l’incident (quand le black-out ennemi s’achève) ; le modèle repart alors et une recherche reprend, mais les
   attaques restent coupées jusqu’à la fin de l’incident.
8. **Messages** : « Dérive du modèle à 60 : posez un garde-fou au laboratoire d’IA. » ; « … à 85 : incident à 100
   (…). Posez un garde-fou ou attaquez moins. » ; « Incident du modèle (dérive 100) : laboratoire d’IA et Usine de
   blindés, Caserne à l’arrêt 40 s, attaques coupées. Dérive ramenée à 50 ensuite. » ; aux autres camps : « Incident
   chez le camp Bleu : son modèle d’IA a dérivé, son laboratoire et 2 bâtiments à l’arrêt 40 s. » (les autres camps
   n’apprennent pas lesquels).
9. **Affichage** : indicateur « Dérive » dans le cartouche (plutôt qu’une barre de jauge) ; orange à partir de 60,
   rouge à partir de 85 ; bouton « Garde-fou N » placé juste après la recherche.

**Relecture par Fable 5.2** (11 décembre 2026, en lecture seule, sur l’accord du propriétaire) : « rien de sérieux ».
Trois défauts certains, confirmés à la lecture du code puis **corrigés sur l’accord du propriétaire** (« Oui,
corriger ») :
1. **Sauvegarde** : un arrêt d’incident plus long que l’incident restant de son camp était accepté (fichier modifié
   à la main seulement : en jeu, les deux sont posés ensemble et décomptés du même pas). Le bâtiment serait resté
   arrêté après l’incident, et toute sauvegarde suivante aurait été refusée. Refusé maintenant (« effet d’attaque
   illisible ») ; une valeur d’incident elle-même illisible reste signalée par le contrôle du camp.
2. **Galerie ouverte** tirée par l’incident : refermée, son refus de tir disait « à l’arrêt (black-out) ». Il dit
   maintenant « La galerie est à l’arrêt (incident du modèle). » (ligne ajoutée avant celle du lot 3, inchangée).
3. **Textes des alertes de l’incident** (nouvelle fonction pure `textesIncident`) : plus de « laboratoire » quand le
   camp n’en a pas, plus de « 0 bâtiment » ; sans rien à arrêter : « attaques coupées 40 s » / « ses attaques sont
   coupées 40 s ». Les textes du cas habituel sont identiques.

Essais : **4 attentes ajoutées** (textes dans les quatre cas ; galerie ouverte candidate puis refus de tir, avec un
témoin black-out ; témoin d’une sauvegarde à incident et arrêts de 30 s acceptée ; refus d’un arrêt de 40 s pour un
incident de 1 s), aucune attente changée. `testerBatimentsIA()` : **305 / 305** à Port-Calmes, **304 / 304** sur la
Couronne de Varenne et sur les Gorges de Varsèche ; duel réglage décoché **`e396da9d`** ; `testerSauvegarde()` **33**,
0 échec (version des fichiers 67, montée entre-temps par une autre session pour les collecteurs et les missiles).

**Laissé tel quel, à décider (surtout au lot IA 6, quand l’ordinateur aura un laboratoire)** :
- Une attaque qui porte la jauge à 100 est payée, coupée un vingtième de seconde plus tard, et **sa cible gagne 90 s
  de protection** (conséquence du choix 5, non écrite jusqu’ici). **Réglé par la décision du 11 décembre 2026 (point 5,
  proposition B) ; vérifié le 18 décembre 2026 (phase D, point 4 a)** : plus de protection, essai resserré et mutation ;
  le prix payé reste (choix 5 du lot IA 4 ; la décision du 11 décembre, point 5 proposition B, n'a retiré
  que la protection).
- Une vraie panne de courant survenue pendant un incident n’est jamais annoncée. **Réglé par la décision du 11 décembre
  2026 (point 10 : annoncée à la fin de l’incident) ; vérifié le 18 décembre 2026 (phase D, point 4 b)**.
- Une pompe ou un immeuble arrêté par l’incident puis capturé reçoit la protection de 90 s du changement de camp.
  **Validé tel quel par le propriétaire le 11 décembre 2026 (point 11) ; rien changé (phase D, point 4 c, 18 décembre
  2026)**.
- Infobulle du modèle : « incident du modèle » même si le laboratoire est en fait sous un black-out ennemi. **Corrigé au
  lot IA 6 (question 10, `laboArretIncident`) ; vérifié le 18 décembre 2026 (phase D, point 4 d)**.
- Essais faibles relevés : « rien pour l’ordinateur » ne prouve rien (l’ordinateur y est en G1) ; la fin de
  l’incident est forcée à 0,04 s, jamais 40 s réelles ; quelques scènes atteignent 100 sans tirages fixés (stables, car
  elles ne comptent que des nombres).

**Décisions du propriétaire sur les choix du lot** (11 décembre 2026, réponse point par point) : choix 1, 2, 3, 4, 6,
9 et le point 11 (protection d’une pompe ou d’un immeuble capturé) **validés tels quels**. Modifiés, puis programmés et
essayés :
- **Point 5, proposition B** : une attaque coupée par l’incident de l’attaquant **ne donne aucune protection** à sa
  cible. Appliqué à toutes les attaques coupées par un incident, pas seulement à celle qui porte la jauge à 100 (même
  règle : « un incident est une panne, pas une attaque ») : black-out et prise de contrôle (`majAttaques`), vol et
  brouillage (`rabattreProtections(camp, sansBonus)`, `finVol(…, sansBonus)` : la protection posée au lancement est
  retirée, sauf ce qu’exige un autre effet encore en cours sur le même bâtiment). Coupée faute de modèle sans incident
  (laboratoire détruit), une attaque donne toujours ses 90 s (témoin). **À savoir** : dans une partie à plus de deux
  camps, le rabattement peut aussi raccourcir une protection gagnée contre un autre attaquant (même limite qu’au lot 3).
- **Point 7** (« n’importe quel bâtiment », précisé « tout sauf le QG ») : une **galerie fermée** peut être arrêtée par
  l’incident. Ruines, chantiers et bâtiments déjà à l’arrêt restent hors du tirage (ils ne sont pas en état de
  s’arrêter). **L’attente de l’essai des candidats a été retournée** pour cette raison, et seulement pour elle.
- **Point 8** : textes gardés ; l’infobulle de la jauge pendant l’incident dit ce qui est vraiment arrêté
  (« laboratoire et 2 bâtiments à l’arrêt », ou « en cours » s’il n’y a rien).
- **Point 10** : une panne de courant survenue pendant l’incident est **annoncée à sa fin** (pendant l’incident, le
  laboratoire est arrêté et tous les centres avec lui : la panne n’est visible qu’ensuite). Pas d’alerte pendant.

Essais : 6 attentes et 4 mutations ajoutées, une attente retournée (point 7). `testerBatimentsIA()` **315 / 315** à
Port-Calmes, **314 / 314** sur la Couronne de Varenne et sur les Gorges de Varsèche ; duel décoché **`e396da9d`** ;
`testerSauvegarde()` **33** ; `testerCollecteurs()` **14 / 14** ; `testerDeuxCibles()` **18 / 18**. L’essai du point 10
laisse courir l’incident **40,5 s réelles** de jeu (réponse à une remarque de la relecture).

**Point 12, essai à l’écran** (vraie partie `?calcul=1`, Port-Calmes, scène montée par script : laboratoire, quatre
centrales, centre de données, G3, dérive 99,99) : l’incident s’est déclenché **de lui-même** par la hausse du modèle,
avec le vrai tirage au hasard (centrale et centre de données, puis usine et centre de données à un second essai).
À **1280 × 720** et à **1280 × 800** : fiche du laboratoire 183 pour 183, informations 183 pour 183, cartouche
« incident » en rouge, attaques grisées, garde-fou encore commandable (il attend le laboratoire), aucune erreur dans la
console. Fin d’incident (chronomètre avancé à 0,3 s : la fenêtre cachée ralentissait trop la partie) : jauge à 50,
plus rien à l’arrêt, aucune protection, G3 de nouveau en service. **Remarque** : à 1280 × 720, la longue alerte de
l’incident recouvre en partie le cartouche du haut tant qu’elle est affichée (comportement habituel des alertes,
non corrigé). **Toujours non fait** : une partie entière jouée à la souris par une personne ; l’équilibrage.

### Lot IA 3 : attaques et défenses des modèles (9 décembre 2026, `?v=65`, publiée le 10 décembre 2026)

Troisième lot des « bâtiments d’IA » (synthèse § 4). Toujours **hors ligne**, derrière le réglage « Bâtiments
d’IA », décoché par défaut. Tous les chiffres sont les valeurs de départ de la synthèse, **jamais mesurées ni
équilibrées en jouant**. Le joueur humain attaque et se défend ; **l’ordinateur ne lance aucune attaque dans ce
lot** (lot IA 6), mais il les subit.

- **Cinq attaques**, lancées depuis la fiche du laboratoire d’IA (bouton, puis clic sur le bâtiment visé ; clic
  droit ou Échap pour annuler). C’est la génération **en service** qui compte (`generationEnService`), pas la
  génération acquise. Table `ATTAQUES`, règles `empechementAttaque`, `lancerAttaque` :

  | Attaque | Génération | Réserves | Recharge | Effet à générations égales | Cible à cliquer |
  |---|---|---|---|---|---|
  | Black-out | 1 | 250 | 90 s | un bâtiment à l’arrêt 30 s | un bâtiment ennemi |
  | Vol de ressources | 2 | 200 | 150 s | 40 % du minerai déchargé par le camp pendant 60 s, 500 au plus | n’importe quel bâtiment du camp à voler |
  | Brouillage | 2 | 300 | 120 s | radars de veille et satellites du camp aveugles 30 s | un radar de veille ou un lanceur de satellites |
  | Prise de contrôle | 3 | 500 | 180 s | tourelle, bunker ou batterie mixte retournée 25 s | la défense |
  | Black-out de zone | 3 | 700 | 240 s | bâtiments ennemis à 200 px au plus du bâtiment visé à l’arrêt 20 s | un bâtiment ennemi |

  Le champ `derive` de la table (+5 à +12) est prévu pour le lot IA 4 : il n’a **aucun effet** ici.
- **Règles communes** (`empechementCibleAttaque`) : jamais le QG ; une galerie fermée est intouchable ; un chantier
  aussi ; seulement un bâtiment d’un camp ennemi (ni neutre, ni allié, ni ruine) ; avec le brouillard, seulement un
  bâtiment **vu à l’instant** (un souvenir en gris ne suffit pas ; ce contrôle passe avant les autres, pour que le
  refus ne dise rien d’un bâtiment non vu) ; un bâtiment déjà touché est refusé ; un bâtiment touché est **protégé**
  pendant l’effet et 90 s ensuite. Le camp visé reçoit une alerte qui **nomme l’attaquant** (« Black-out lancé par
  le camp Bleu : … »). Prix et recharge pris au lancement, sans remboursement.
- **Pare-feu gratuit** (`multiplicateurPareFeu`) : la durée est multipliée selon l’écart entre la génération en
  service de l’attaquant et celle de la cible (camp sans laboratoire en service : 0).
- **Deux défenses**, depuis la même fiche (`DEFENSES_MODELE`, `empechementDefenseModele`, `lancerDefenseModele`) :
  Redémarrer un bâtiment ou reprendre une défense (100, recharge 45 s : on clique son bâtiment ; il repart, protégé
  90 s) ; Couper un vol (150, recharge 60 s : le vol s’arrête, la moitié du minerai déjà pris est rendue si la
  génération en service du défenseur est au moins celle de l’attaquant, dans la limite des réserves du voleur).
  Parade physique : voir le choix 4.
- **Ordres** : `attaqueModele` {id du laboratoire, cle, cibleId} et `defenseModele` {id, cle, cibleId}, par
  `executerOrdre`. Aucun code réseau (`CODES_ORDRES` et `reseau.js` non touchés), refusés sans le réglage, donc en
  ligne.
- **État** (créé seulement quand une attaque est lancée, retiré à la fin : une partie sans attaque se sauvegarde
  comme au lot 2) : sur un bâtiment `arret` {reste, par}, `retournee` {reste, par}, `protege` (secondes) ; sur un
  camp `rechargesModele` {clé : secondes}, `vol` {par, reste, pris}, `brouille` {par, reste}. Tout avance dans
  `majAttaques`, appelé par `majCalcul`.
- **Sauvegarde** (`sauvegarde.js`) : tout cet état est sauvegardé et repris ; à la lecture, chaque valeur est bornée
  et toute valeur illisible fait refuser la sauvegarde, avec un message propre à chaque contrôle (« effet d’attaque
  illisible », « protection illisible », « recharge de modèle illisible », « vol illisible », « brouillage
  illisible ») ; sans le réglage dans le résumé : « bâtiments d’IA sans le réglage ». La mémoire du brouillard ne
  garde rien des attaques subies par un bâtiment adverse.
- **Affichage** : fiche du laboratoire à huit boutons sur trois rangées (la recherche, cinq attaques, deux défenses
  à liseré vert), grisés avec leur raison au survol ; pendant la recharge le bouton affiche « recharge 42 s » ;
  visée en croix, viseur rouge sur une cible acceptée, cercle de 200 px pour le black-out de zone ; cercle en
  pointillés autour d’un bâtiment à l’arrêt (jaune) ou retourné (rouge) ; fiche du bâtiment touché : « À l’arrêt
  (camp Bleu) : 42 s » ; seconde ligne du cartouche sous la barre : « 2 bâtiments à l’arrêt · vol en cours (34 s) ».
- **Menu** : le texte de la case « Bâtiments d’IA » annonce les attaques et les défenses.

**Vérifié** (9 décembre 2026, navigateur intégré, serveur local sans cache, port 8768, pages neuves, `?v=65`) :
- `testerBatimentsIA()` : **231 / 231** à Port-Calmes (106 avant ce lot), **230 / 230** sur la Couronne et sur les
  Gorges (105 avant). **125 attentes ajoutées** (section 12), aucune attente existante touchée : chiffres de la
  table ; pare-feu en fonction pure puis en partie (cible sans laboratoire : 45, 60, 60 s ; neuf couples de
  générations) ; génération **en service** et non acquise, paiement, recharge ; chaque effet et sa fin (black-out
  par type de bâtiment, vol au déchargement et plafond, brouillage des radars et des satellites, défense retournée
  qui tire sur son camp, zone de 200 px) ; règles communes (QG, galerie fermée, chantier, déjà touché, protection,
  brouillard, alerte qui nomme l’attaquant) ; les deux défenses ; sauvegarde puis reprise identique, et **51
  sauvegardes abîmées refusées chacune pour sa raison** ; jamais en ligne, jamais sans le réglage, rien d’écrit
  sans attaque ; textes de la fiche, du cartouche, des boutons et du curseur ; **18 mutations** qui font chacune
  échouer leur contrôle (pare-feu inversé, QG touchable, galerie fermée touchable, bâtiment déjà touché,
  protection ignorée, vue ignorée, génération acquise au lieu d’en service, prix non prélevé, recharge non posée,
  zone sans limite, plafond du vol ignoré, moitié rendue sans condition, black-out sans effet sur la production,
  parade physique retirée, centrale à l’arrêt qui produit, radars malgré le brouillage, pompe capturée qui garde
  son black-out, aura d’un bâtiment à l’arrêt). Une attente écrite pour l’ancien texte de la fiche a été réécrite
  mot pour mot sur le nouveau (« À l’arrêt (camp X) : 43 s »), pas assouplie.
- **Relecture contradictoire par des agents indépendants** (lecture seule, chaque constat vérifié par un second
  agent), en deux fois : le 9 décembre, un seul angle sur quatre est allé au bout (les crochets dans le moteur
  existant et la non-régression), les trois autres s’étant arrêtés faute de crédits d’utilisation ; le 10 décembre,
  à la demande du propriétaire, les trois autres (règles, sauvegarde, ordres et affichage) ont été relancés et sont
  allés au bout. **Les quatre angles sont donc relus.** Premier passage, quatre défauts confirmés, tous corrigés et
  rejoués (commit `c829f88`) :
  1. un bâtiment qui change de camp pendant un black-out (pompe capturée ou rendue neutre, immeuble occupé, vidé ou
     effondré) le gardait : le nouveau propriétaire était bloqué et la sauvegarde faite à ce moment était refusée à
     la reprise. Maintenant l’effet s’arrête au changement de camp, le bâtiment est protégé 90 s
     (`oublierEffetsModele`) ;
  2. une antenne relais (ou l’aura d’un dépôt de Karsk) à l’arrêt gardait son bonus : attaque payée sans effet.
     `dansAura` écarte maintenant un bâtiment à l’arrêt ;
  3. les missiles antiaériens d’une batterie mixte retournée arrivaient après la remise du camp : leurs
     destructions n’étaient pas créditées à l’attaquant, au contraire du canon. Le projectile est maintenant
     crédité au camp qui tirait. **Corrigé à la lecture, sans essai propre** (le duel de référence est inchangé) ;
  4. la fiche d’un radar de veille disait « En service · radars du camp : 0 sur 3 » pendant un brouillage : elle
     dit « Brouillé ».

  Second passage (10 décembre), quinze constats confirmés, aucun réfuté, **un moyen et quatorze mineurs** ; douze
  corrigés dans un second commit (`bb4e0ca` ; deux constats de texte sont regroupés au point 11), trois laissés au
  propriétaire (choix 13 à 15) :
  1. (moyen) le cercle de visée du black-out de zone suivait le curseur alors que l’effet se mesure depuis le
     centre du bâtiment cliqué : il s’accroche maintenant au bâtiment que le clic prendrait, dès qu’il est accepté ;
  2. un vol ou un brouillage fini avant son terme (plafond, vol coupé, parade physique) laissait le bâtiment
     protégé jusqu’à 210 s : la protection est rabattue à 90 s après la fin réelle (`rabattreProtections`) ;
  3. un brouillage pouvait raccourcir la protection plus longue d’un autre radar (posée par un vol) : il garde la
     plus longue des deux ;
  4. black-out de zone sur plusieurs camps : la durée d’un camp tiers était relue bâtiment par bâtiment et pouvait
     changer en cours de route (son laboratoire venant d’être arrêté) : elle est lue une seule fois par camp. Ne
     peut pas arriver dans ce lot (aucun ordinateur n’a de modèle) ; **corrigé à la lecture, sans essai propre** ;
  5. défense reprise par la parade physique : son camp n’était pas prévenu ; il l’est comme à une fin normale ;
  6. sauvegarde : un champ du lot posé sur l’**occupant d’un immeuble** passait le contrôle, puis rendait
     illisibles les sauvegardes suivantes : les occupants passent maintenant par le même contrôle ;
  7. clic droit sur la carte réduite pendant la visée : il posait un point de ralliement au laboratoire au lieu
     d’annuler ; il annule ;
  8. le survol pendant la visée cherchait le bâtiment avec une tolérance que le clic n’a pas (viseur rouge puis
     clic refusé) : même recherche exacte pour les deux. **Ajout de ma part, hors des quinze constats, à valider** :
     il fallait la même recherche pour que le cercle du point 1 et le viseur désignent le même bâtiment ; la ligne
     touchée est celle du survol, hors du bloc du lot ;
  9. bouton « Brouillage » actif alors que ni radar ni lanceur ne peut exister (galeries et brouillard décochés) :
     grisé, avec sa raison ;
  10. fiche d’une batterie Parasol ou Zénith à l’arrêt : elle annonçait encore ses chances ; elle dit « Aucune
      interception pendant l’arrêt » (ne se voit que si le joueur est attaqué, donc au lot IA 6) ;
  11. textes : accords à 0 et à 1 dans les messages de fin de vol (« rien ne nous a été pris », « 1 de minerai
      rendu ») ; rayon du black-out de zone donné en cases (5) et non en pixels, dans l’infobulle et le guide ;
  12. texte de la case du menu : il laissait croire que les défenses demandent un modèle en service.

  Essais ajoutés pour ce second passage : protection après une fin anticipée (points 2 et 3), bâtiment encore à
  l’arrêt laissé intact par cette règle (troisième commit : la règle regarde aussi l’effet propre du bâtiment, par
  précaution ; aujourd’hui un bâtiment à l’arrêt ne porte pas encore de protection) et occupant d’immeuble refusé
  pour sa raison (point 6). Les points 7, 9, 12 et, du point 11, la seule infobulle sont vérifiés à l’écran par script (partie réelle
  `?calcul=1`, 1280 × 800 : bouton « Brouillage » grisé avec sa raison, infobulle « 5 cases », fiche à 183 pour
  183, clic droit sur la carte réduite qui annule la visée sans poser de point de ralliement, aucune erreur dans la
  console). Les points 1, 4, 5, 8, 10 et les accords du point 11 sont **corrigés à la lecture, sans essai ni contrôle
  à l’écran** (pour le point 1, seul contrôle : le cercle et le clic lisent bien les mêmes coordonnées de souris).
- Réglage décoché : duel de référence **`e396da9d`** identique (germe 4242, 300 s) ; `testerSauvegarde()`
  **33 réussis** à Port-Calmes. Suites rejouées **sur le code final**, parce que leurs fonctions ont reçu une
  ligne : à Port-Calmes, satellites 29 / 29, brouillard 61 / 61, relecture du brouillard 21 / 21, fusée 11 / 11,
  collecteurs 12 / 12, galeries 75 / 75, défense antimissile 84 / 84, confort 69 / 69, pompes 2 / 2 ; sur la
  Couronne de Varenne, pompes 29 / 29, immeubles 47 / 47, règles 28 / 28. **Tout a été rejoué une seconde fois,
  avec les mêmes résultats, après les corrections du 10 décembre** (duel `e396da9d` et sauvegarde 33 compris).
- À l’écran, partie réelle à Port-Calmes (`?calcul=1&brouillard=1`, 1280 × 800, brouillard coché, scène montée par
  script : laboratoire, centrale, modèle G3, une usine adverse en vue) : **Black-out lancé à la souris** (bouton de
  la fiche du laboratoire, puis clic sur l’usine de l’ordinateur) : message « Black-out : Usine de blindés à
  l’arrêt 60 s (pare-feu ×2) », réserves 6 000 → 5 750, bouton grisé « recharge 90 s » avec sa raison au survol ;
  un Black-out de l’ordinateur lancé par script sur mon usine (15 s, pare-feu ×0,5) : alerte « Black-out lancé par
  le camp Rouge : … », cartouche « 1 bâtiment à l’arrêt » ; **Redémarrer à la souris** (bouton, puis clic sur mon
  usine) : « Usine de blindés : de nouveau en service », 100 réserves payées, usine protégée 90 s, recharge 45 s.
  Un premier clic à côté de la cible a répondu « Visez un bâtiment ennemi. » en gardant la visée, comme prévu.
  Fiche du laboratoire : huit boutons sur trois rangées, contenu 183 pour un cadre de 183. Fiche d’un bâtiment à
  l’arrêt ou retourné, avec le nom de camp le plus long (« Turquoise ») : 183 pour 183. Cartouche avec les quatre
  effets à la fois (« 2 bâtiments à l’arrêt · 1 défense retournée · vol en cours (118 s) · brouillage (58 s) ») :
  sur deux lignes, de 948 à 1 270 px en largeur et de 50 à 114 px en hauteur, dans l’écran. Aucune erreur dans la
  console.
- Guide refait en version 65 et relu dans le navigateur (§ 13 : les quatre nouveaux tableaux, aucun repère
  `{{…}}` oublié ; § 14 : la ligne « Bâtiments d’IA » cite les attaques). Trois phrases ajoutées ensuite au
  tableau « à l’arrêt » (pompe qui change de camp, antenne relais, radar « Brouillé ») : guide régénéré et relu de
  nouveau dans le navigateur.

**Non vérifié** : une partie jouée à la souris du début à la fin ; à la souris, seuls le Black-out et Redémarrer
ont été lancés (vol, brouillage, prise de contrôle, black-out de zone et « Couper un vol » : par la suite d’essais
et par script, pas par clic) ; l’allure exacte du viseur, du cercle de 200 px et des cercles en pointillés (le
volet du navigateur était trop petit pour une capture lisible : mesuré par script, pas regardé de près) ; la
fenêtre « Sauvegarder » de l’écran avec une attaque en cours (la sauvegarde est vérifiée par la suite d’essais) ;
d’autres tailles de fenêtre que 1280 × 800 ; le cartouche en même temps que le panneau de la défense antimissile ;
les mesures à l’écran datent d’avant les quatre corrections de relecture (non refaites : ces corrections ne
touchent ni la fiche du laboratoire ni le cartouche) ; toutes les suites en ligne et les cinq
autres empreintes de référence de la v60 (seul le duel est rejoué) ; un vrai salon en ligne (les ordres y sont
refusés : vérifié par la suite, pas avec un invité) ; les captures du guide datent de la v63 ; **l’équilibrage**
(aucun chiffre n’a été joué).

**Aéroport à l'arrêt** (décision du propriétaire, 17 décembre 2026, phase B) : black-out, black-out de zone ou
incident du modèle. Les avions posés ne sont plus réparés ni réarmés (`rearmeT` gelé) et ne décollent plus. Tous les
avions rattachés (`u.base`), même en vol, ont leurs armes coupées (`armesCoupees`, état déduit, rien de sauvegardé ; seule la marque `coupe` du point d'attente l'est, depuis la relecture Fable 5.2) :
ni engagement, ni passe, ni riposte ; ils tournent sur leur point d'attente (créé sur place s'il manque, marqué
`coupe:true` et oublié à la fin de l'arrêt depuis la relecture Fable 5.2 ; contrôlé à la sauvegarde) ; « attaquer »
et « attaque-déplacement » sont gardés ; « aller », « chemin » et « rentrer » restent permis. Choix de l'auteur :
hélicoptères exclus ; un avion lancé sur la piste finit son envol, celui qui roule revient à sa place ; atterrir reste
permis ; `baseAvion` évite un aéroport à l'arrêt sauf en dernier recours (+1e6 px) ; pas de nouvelle alerte ; un avion
désarmé sans ordre ni point d'attente tourne sur place. L'ordinateur ne lance pas un avion désarmé (`majIAAviation`,
vaisseau-mère). Fiche : « Cloué au sol : aéroport à l’arrêt » / « Armes coupées : aéroport à l’arrêt ». En ligne : la
section IA porte la liste des avions d'un aéroport à l'arrêt (bit 64 du bâtiment, u8 n puis n × u16) ; l'invité la
filtre (avion connu, vivant, du camp de l'aéroport, 3 au plus) dans `invite.coupes`. Référence `30e17252` inchangée.
(Relecture Fable 5.2 : essais ajoutés pour « aller » suivi sans combat, avion prêt cloué malgré son ordre, point créé
oublié, gardes du vaisseau-mère de la Normale et d'Ultra, borne des 3 avions chez l'invité.)
Essais : 12.11, codec 2 bis et en ligne 7 ter. Non mesuré : un black-out de 30 à 60 s sur un aéroport cloue toute
l'aviation d'un camp (équilibrage à suivre). Défaut d'avant, non corrigé : la fiche de l'aéroport chez l'invité dit
« Avions : 0 / 3 » [**corrigé le 18 décembre 2026**, phase C, point 7].
**Limites** : un bâtiment à l’arrêt reste réparable. Fiche d’un
centre de données arrêté parce que le laboratoire du camp subit un black-out : elle dit « électricité
insuffisante » ; cela ne peut arriver qu’au joueur attaqué, donc pas avant le lot IA 6, **à corriger à ce
moment-là**. L’ordinateur ne lance aucune attaque et n’utilise aucune défense (lot IA 6) ; comme il n’a pas de
laboratoire, son pare-feu vaut 0 : toutes les attaques du joueur durent le double (G2 et plus) ou une fois et demie
(G1). La dérive n’existe pas encore (lot IA 4). Les sauvegardes des versions précédentes, v64 comprise, s’affichent
« ancienne version » (règle habituelle). La visée se fait dans la vue 3D seulement (pas sur la carte réduite) et
sans raccourci clavier.

**Choix faits sans le propriétaire, à valider** :
1. **Barème du pare-feu** (la synthèse donnait les quatre valeurs sans dire à quel écart chacune s’applique) :
   attaquant en dessous de la cible × 0,5 ; à égalité × 1 ; une génération au-dessus × 1,5 ; deux ou plus × 2.
   Un camp sans modèle en service compte pour 0.
2. **Ce que veut dire « à l’arrêt »**, type par type. Le bâtiment garde ses points de vie, sa vue et sa place ;
   on peut toujours le détruire. Bâtiment de production : la file est en pause et reprend
   où elle en était (on peut y ajouter des commandes). Défenses (tourelle, bunker, batterie mixte) : ne tirent
   plus. Centrale : 0 électricité. Laboratoire : plus aucun modèle en service (donc plus d’attaques), recherche en
   pause ; les deux défenses restent utilisables. Centre de données : ne produit plus. Dépôt de ravitaillement :
   ne reçoit plus de minerai, les collecteurs vont au dépôt suivant ou au QG. Pompe à pétrole : ne rapporte plus.
   Batteries Parasol et Zénith : n’interceptent plus et ne fabriquent plus. Radar de veille : ne compte plus. Antenne relais et dépôt de Karsk : plus de bonus aux unités proches.
   Lanceur de satellites : ne prépare plus rien, ses satellites ne voient plus. Galerie de tir : une galerie déjà
   ouverte finit son tir, mais ne fabrique plus et ne tire plus (et une galerie fermée est intouchable).
   **Écart assumé** : la fonction `sourcesDonnees` est verrouillée par les essais du lot 2 et n’a pas été touchée ;
   une pompe à l’arrêt ou un satellite brouillé continue donc de donner des **données**.
3. **Protection** : un bâtiment touché est protégé pendant l’effet **et** 90 s après sa fin (le compte de 90 s ne
   démarre qu’à la fin de l’effet, redémarrage compris). Un bâtiment qui change de camp pendant l’effet (pompe
   capturée, immeuble) est libéré tout de suite et protégé 90 s.
4. **Parade physique** : dès que l’attaquant n’a plus aucun modèle en service (laboratoire détruit, à l’arrêt, ou
   centrales détruites), **toutes** ses attaques en cours s’arrêtent d’un coup, vol et brouillage compris. Un
   Black-out sur le laboratoire de l’attaquant suffit donc à tout arrêter.
5. **Cible du vol et du brouillage** : le vol vise un camp, on clique n’importe lequel de ses bâtiments sauf le QG
   (ce bâtiment est ensuite protégé) ; le brouillage se lance en cliquant un radar de veille ou un lanceur de
   satellites, et il aveugle tous les radars et satellites du camp. Un seul vol et un seul brouillage à la fois
   par camp visé. Le vol prend sa part au moment où le collecteur décharge (40 % arrondis, 500 au plus en tout).
6. **Black-out de zone** : centré sur le bâtiment cliqué (qui doit être vu et attaquable) ; les autres bâtiments
   ennemis dans les 200 px sont touchés **même non vus**, sauf QG, galeries fermées, chantiers et bâtiments
   protégés ; le pare-feu est calculé camp par camp.
7. **Défense retournée** : elle reste un bâtiment de son camp (son camp ne lui tire pas dessus, il doit la
   redémarrer ou attendre) et tire sur les ennemis de l’attaquant comme si elle lui appartenait.
8. **Les deux défenses ne demandent qu’un laboratoire fini**, même à l’arrêt ou sans courant, et aucun modèle
   (sinon un Black-out sur le laboratoire interdirait de se défendre). « Couper un vol » rend la moitié du minerai
   déjà pris, dans la limite des réserves du voleur.
9. **Chantier intouchable**, et un bâtiment déjà à l’arrêt ou retourné ne peut pas recevoir une seconde attaque.
10. **Brouillard** : on ne vise qu’un bâtiment vu à l’instant ; un bâtiment gardé en mémoire ne suffit pas.
11. **Prix et recharge pris au lancement**, jamais rendus ; la recharge est par camp et par attaque (pas par
    laboratoire) : deux laboratoires ne doublent pas la cadence.
12. **Affichage** : boutons d’attaque de 48 px de haut pour tenir à huit dans la fiche ; libellés courts (« Prise
    de contrôle », « Redémarrer », « Couper un vol ») ; textes des alertes ; seconde ligne rouge dans le cartouche
    plutôt qu’un indicateur dans la barre du haut ; alerte « à l’arrêt » du lot 1 adaptée pour ne pas compter les
    black-out comme un manque de courant.

13. **Trêve du mode Surprises** (relevé par la relecture, **non tranché**) : quand les camps s’allient contre
    l’envahisseur, les tirs en cours entre eux sont annulés, mais les attaques de modèle déjà lancées (black-out,
    vol, brouillage, défense retournée) vont à leur terme. Les arrêter à la trêve demande une dizaine de lignes.
14. **Nom du camp avec majuscule** (**tranché le 17 décembre 2026, phase B : « camp Bleu » partout**) dans les nouveaux messages (« le camp Bleu »), en minuscule dans les messages
    plus anciens (« camp bleu ») : laissé tel quel ; uniformiser demande de toucher les essais, le guide et les
    notes ensemble.
15. **Brouillard** (**tranché le 17 décembre 2026, phase B : même réponse, « pas de trahison »**) : en visée, cliquer l’emplacement d’un bâtiment gardé en mémoire répond « Visez un bâtiment
    ennemi » s’il a été détruit et « Bâtiment hors de vue » s’il existe encore : le message renseigne donc un peu
    sur ce qu’on ne voit pas. Laissé tel quel ; à traiter avec le curseur de survol, qui a le même travers depuis
    le lot du brouillard.

**À savoir pour les lots suivants** : dix-huit textes du moteur sont désormais repris mot pour mot par les
mutations de la section 12 (dans `multiplicateurPareFeu`, `empechementCibleAttaque`, `empechementAttaque`,
`lancerAttaque`, `prelevementVol`, `lancerDefenseModele`, `majBatiment`, `majAttaques`, `bilanElectricite`,
`radarsActifs`, `capturerExtracteur`, `dansAura`) : ne pas les reformuler sans adapter l’essai ; le champ `derive` de `ATTAQUES` attend le lot IA 4 ; l’ordinateur attaquera
en appelant `executerOrdre(camp, {type:'attaqueModele', id, cle, cibleId})` (lot IA 6), les règles ne supposent
nulle part que l’attaquant est le joueur ; pour le jeu en ligne (lot IA 7), il faudra deux codes dans
`CODES_ORDRES` et vérifier que `majAttaques` reste déterministe (elle n’utilise aucun hasard).

### Lot IA 2 : générations de modèles et sources de données (9 décembre 2026, `?v=64`, publiée le 10 décembre 2026 avec la v65)

Deuxième lot des « bâtiments d’IA » (synthèse § 2), sur la demande du propriétaire de développer la suite lot par
lot. Toujours **hors ligne**, derrière le réglage « Bâtiments d’IA », décoché par défaut. Tous les chiffres sont les
valeurs de départ de la synthèse, jamais mesurées en partie.

- **Trois générations de modèles**, recherchées au laboratoire d’IA depuis sa fiche (bouton « Rechercher la
  génération N »), une à la fois et dans l’ordre (`MODELES`, `empechementRecherche`, `commanderRecherche`,
  `avancerRecherche`) :

  | Génération | Réserves | Données | Recherche | Électricité en service |
  |---|---|---|---|---|
  | 1 | 300 | 0 | 45 s | −1 |
  | 2 | 600 | 200 | 75 s | −3 |
  | 3 | 1 000 | 500 | 120 s | −6 |

  Payé à la commande (réserves et données), sans annulation ni remboursement, comme un satellite. La recherche
  n’avance que laboratoire en service ; sans courant elle attend (fiche : « en pause »). Laboratoire détruit : la
  recherche en cours est perdue (alerte), les générations acquises restent au camp ; un nouveau laboratoire remet
  le modèle en service tout de suite.
- **Électricité du modèle** (`repartirCourant` reçoit la génération acquise, `generationServie`,
  `bilanElectricite` : nouveaux champs `generation` = en service, `acquise`) : le courant va au laboratoire, puis au
  modèle à la plus haute génération acquise que le reste couvre, puis aux centres de données. Donc, quand il
  manque : les centres s’arrêtent d’abord, puis le modèle redescend d’une génération à la fois (alerte « Modèle
  redescendu en génération N »), puis le laboratoire. Rien n’est perdu : le modèle remonte dès que le courant
  revient. Parc complet en G3 : 2 + 6 + 3 + 3 = 14 (trois centrales loin de l’eau, deux près de l’eau).
- **Données, nouvelles sources** (`SOURCES_DONNEES`, `sourcesDonnees`, `crediterDestruction` appelé par `tuer`) :
  +2 par unité ennemie détruite par le camp, +0,1 par seconde par pompe à pétrole tenue, +0,25 par seconde par
  satellite en orbite. Les données servent enfin : elles paient G2 et G3.
- **Menu** : le texte de la case « Bâtiments d’IA » disait « les données […] ne servent encore à rien » ; il dit
  maintenant qu’elles paient les modèles et qu’un modèle ne donne encore aucun avantage en jeu.
- **Affichage** : fiche du laboratoire en une phrase (« En service · modèle : G2 sur G3 (courant) · recherche G3 :
  120 s ») ; indicateur « Modèle » (« G3 », ou « G2 / G3 » en rouge = G2 en service, G3 acquise) ; infobulle du
  nombre « Données » avec le détail du débit ; ligne « Modèles » dans l’infobulle du laboratoire.
- **Cartouche sous la barre** : à 1280 de large la barre du haut est pleine (dernier bouton à 1 268 sans les
  indicateurs d’IA). Depuis le lot 1, réglage coché, « Commandes » et « Quitter » sortaient de l’écran (mesuré :
  1 413), et l’indicateur « Modèle » poussait aussi « Pause » dehors. Électricité, Données et Modèle sont donc
  maintenant dans un petit cartouche sous la barre, à droite (sous le panneau de la défense antimissile s’il est
  affiché). Réglage décoché : rien ne change.
- **Sauvegarde** (`sauvegarde.js`) : génération acquise de chaque camp (entier de 0 à 3, jamais sans stock de
  données) et recherche en cours du laboratoire (seulement sur un laboratoire, pour la génération qui suit celle du
  camp, durée restante entre 0 et la durée de cette génération) ; toute autre valeur fait refuser la sauvegarde ;
  génération sans le réglage : refusée. L’alerte « modèle redescendu » n’est pas sauvegardée (comme l’alerte
  d’arrêt).
- **Jamais en ligne** : l’ordre `rechercherModele` n’a pas de code réseau (`CODES_ORDRES` non touché, `reseau.js`
  non touché) et il est refusé sans le réglage ; le stock et la génération ne sont créés que par `demarrer` hors
  ligne (même garde que le lot 1, piège `demarrerHote` compris). Mémoire du brouillard : le souvenir d’un
  laboratoire adverse ne dit rien de sa recherche.
- **Ce qu’un modèle apporte aujourd’hui : rien en jeu**, à part sa consommation. Attaques, défenses, dérive et
  délégués sont les lots suivants.

**Vérifié** (9 décembre 2026, navigateur intégré, serveur local sans cache, port 8768, pages neuves, `?v=64`) :
- `testerBatimentsIA()` : **106 / 106** à Port-Calmes (52 avant ce lot), **105 / 105** sur la Couronne et sur les
  Gorges (une attente de moins : pas d’eau assez proche). Cinquante-quatre attentes ajoutées
  (section 11) : chiffres ; règle du courant en fonction pure (25 cas) ; commande, paiement et refus (réserves,
  données, recherche en cours, chantier, autre camp, mauvais bâtiment) ; 44 s puis 45 s ; laboratoire détruit puis
  reconstruit ; pause sans courant ; sauvegarde puis reprise identique avec une recherche en cours ; treize
  sauvegardes abîmées refusées, **chacune pour sa raison** (« génération illisible », « recherche illisible »,
  « sans le réglage » : la première version de ces essais acceptait n’importe quel refus, et quatre d’entre eux
  passaient grâce au contrôle voisin ; corrigé après relecture), plus une génération glissée dans une partie sans
  le réglage ; douze paliers de courant en partie ; alertes de redescente (une fois) et remontée
  sans alerte ; sources de données (unité ennemie, tir ami, sans auteur, hors décompte, bâtiment, pompe à soi et
  pompe adverse, satellites) ; jamais en ligne ; réglage décoché ; **huit mutations** qui font chacune échouer leur
  contrôle (modèle qui ne redescend plus, modèle sans courant, recherche qui avance à l’arrêt, données non
  prélevées, G2 sans assez de données, tir ami payé, pompes de tous les camps, satellites oubliés).
- **Une attente existante adaptée, pas assouplie** (section 9, partie d’ordinateurs avec le réglage) : elle disait
  « aucune donnée », ce qui n’était vrai que faute d’autre source. Elle exige maintenant que le stock de chaque camp
  vaille exactement 2 par unité ennemie détruite plus 0,1 par seconde et par pompe (compté à part par l’essai), sans
  bâtiment d’IA, sans génération, sans satellite, avec la même empreinte `e396da9d`. Aucune autre attente modifiée ;
  les quatre mutations du lot 1 échouent toujours (leurs textes sont restés dans le code).
- Réglage décoché : duel de référence **`e396da9d`** identique ; `testerSauvegarde()` **33 réussis** à Port-Calmes.
  Rejouées aussi à Port-Calmes, parce que `tuer` et `creerBatiment` ont reçu quelques lignes : satellites 29 / 29,
  brouillard 61 / 61, fusée 11 / 11.
- À l’écran, partie réelle à Port-Calmes (`?calcul=1&brouillard=1`, 1280 × 800, scène montée par script, horloge
  avancée à la main parce que le volet du navigateur était caché) : deux clics de souris sur « Rechercher la
  génération 1 » puis « 2 » (300 réserves, puis 600 réserves et 200 données prélevées) ; message « Modèle de
  génération 3 acquis » ; un satellite lancé (infobulle « 1 satellite 0,25 ») ; deux centrales détruites :
  cartouche « 11 / 5 » et « G2 / G3 » en rouge, alerte « Modèle redescendu en génération 2 », fiche « En service ·
  modèle : G2 sur G3 (courant) ». La fiche tient dans tous les cas mesurés (contenu 183, cadre 183 ; les phrases
  les plus longues passent sur deux lignes, bas à 775 sur 800). Barre du haut : « Quitter » à 1 268, visible.
  Infobulle du laboratoire dans l’onglet IA : la ligne « Modèles » tient. Aucune erreur dans la console.
- Guide refait, relu dans le navigateur (§ 13 : les deux nouveaux tableaux, aucun repère oublié, aucune image
  manquante).

**Non vérifié** : une partie jouée à la souris du début à la fin ; la fenêtre « Sauvegarder » de l’écran avec une
recherche en cours (la sauvegarde est vérifiée par la suite d’essais, pas par les boutons) ; une pompe tenue et un
satellite **ensemble** à l’écran (Port-Calmes n’a pas de pompe ; vérifiés par la suite) ; d’autres tailles de fenêtre
que 1280 × 800 ; le cartouche affiché en même temps que le panneau de la défense antimissile (lu dans le code
seulement) ; les autres suites (galeries, défense, règles, immeubles, confort, relecture du brouillard, toutes les
suites en ligne) non rejouées ; les cinq autres empreintes de référence de la v60 (seul le duel est rejoué) ; un
vrai salon en ligne ; la vignette 3D de
l’infobulle (remplacée par un pictogramme pendant l’essai, volet caché : non comparé à la v63) ; les captures du
guide datent de la v63 (barre d’avant le cartouche).

**Limites** : l’ordinateur ne construit ni ne recherche rien, mais il engrange des données (unités détruites,
pompes) dès que le réglage est coché : sans effet tant qu’il n’a pas de laboratoire (lot IA 6). Les sauvegardes des
versions précédentes, v63 comprise, s’affichent « ancienne version » (règle habituelle).

**Choix faits sans le propriétaire, à valider** :
1. Laboratoire détruit : recherche en cours perdue sans remboursement ; générations acquises gardées par le camp
   (la synthèse ne tranchait pas).
2. La recherche se commande même laboratoire à l’arrêt ; elle attend le courant.
3. « Redescend d’une génération » compris comme : d’une génération à la fois, autant de fois qu’il le faut
   (G3 → G2 → G1 → aucun modèle), avant que le laboratoire s’arrête.
4. Les trois nouvelles sources de données ne demandent **pas** de laboratoire (lecture simple de la synthèse) : on
   peut amasser des données avant d’en construire un. L’autre lecture possible (« pas de laboratoire, pas de
   données ») est à une ligne près.
5. Unités ennemies : toute unité d’un camp hostile, envahisseurs du mode Surprises compris, missiles de galerie
   compris ; jamais un bâtiment, un tir ami, ni les unités d’un camp éliminé qui disparaissent.
6. Satellites : ceux des lanceurs finis et debout (perdus avec le lanceur, comme leur vue).
7. Cartouche sous la barre, à droite, au lieu des indicateurs dans la barre (voir plus haut) : c’est un changement
   visible de ce que le lot 1 avait montré.
8. Textes : « modèle : G2 sur G3 (courant) », « G2 / G3 », « Modèle redescendu en génération 2 », « en pause ».
9. Le mot « utilisés / utilisée » (remarque C3 de la revue, non tranchée) n’a pas été touché.

### Corrections après la revue de la v63 (10 décembre 2026, toujours `?v=63`, jamais publiée)

Revue indépendante en lecture seule (rapport : notes de session, `revue-fable-v63.md`), puis corrections demandées par
le propriétaire (« Peux-tu à présent corriger les bugs ? »).

- **Bloquant corrigé — case « Bâtiments d’IA » cochée, puis « Héberger »** : `demarrerHote` démarre (ou reprend) la
  partie une ligne avant `modeReseau = 'hote'` ; `demarrer` créait donc le stock de données des camps, et toute
  sauvegarde de cette partie en ligne était refusée à la reprise (« bâtiments d’IA sans le réglage »). Correction :
  `demarrerHote` passe `enLigne:true` à `demarrer` et à `Sauvegarde.poserReprise` ; `demarrer` ne crée pas le stock
  dans ce cas, et `restaurer` refuse une partie avec bâtiments d’IA dès ce moment-là.
- **Changement de carte** (`rechargerAvecCarte`) : la case « Bâtiments d’IA » se perdait (et `?calcul=1` restait
  dans l’adresse une fois la case décochée). Elle suit maintenant la case, comme galeries et brouillard.
- **Notes** : phrase fausse sur l’alerte après une reprise, corrigée dans « Lot IA 1 », Limites.
- **Essais** : deux attentes ajoutées à `testerBatimentsIA` (« 9 bis ») : l’ordre des opérations de l’hôte rejoué à
  la main, et le refus de reprise par l’hôte. Aucune attente existante modifiée.

**Non corrigé, à décider par le propriétaire** : le mot « utilisés » de la fiche et de la barre, qui affiche en fait
l’électricité demandée (« 8 / 5 ») ; le changer touche le guide et la largeur de la fiche **[tranché le 17 décembre 2026, phase B, point 6 :
« demandés » ; fait]**. Les remarques R1 à R8 du rapport.

**Non vérifié** : un vrai salon en ligne avec un invité (l’essai rejoue l’ordre des opérations, sans réseau).

### Règle du laboratoire des bâtiments d’IA (9 décembre 2026, `?v=63`)

Décision du propriétaire, mot pour mot : « La règle « sans laboratoire, les centres de données s'arrêtent » […]
Ajoute cette règle ». Elle remplace le choix n° 3 du « Lot IA 1 ».

- **Règle** (`repartirCourant`, `jeu.js`) : un centre de données n’est servi que si un laboratoire l’est (fini, vivant,
  alimenté). Le laboratoire passant en premier dans la répartition, un laboratoire présent mais sans courant laisse
  aussi les centres à l’arrêt. Un centre arrêté ne prend pas de courant.
- **Cause dite en clair** (`bilanElectricite` : nouveaux champs `labo`, `sansLabo`) : si le camp n’a **aucun
  laboratoire fini**, les centres sont « sans laboratoire » : fiche « À l’arrêt : pas de laboratoire », alerte « … plus
  de laboratoire d’IA en service. Reconstruisez-le. », et ils ne comptent plus dans l’électricité utilisée (barre :
  « 0 / 10 » en rouge ; infobulle « dont 2 sans laboratoire »). Si un laboratoire existe mais manque de courant, la
  cause dite reste l’électricité. Alerte des deux causes à la fois : « électricité insuffisante et plus de laboratoire
  d’IA en service » (`texteArretCalcul`). **Choix faits sans le propriétaire, à valider** : ces textes, et le fait de
  retirer les centres sans laboratoire de l’électricité utilisée.
- **Description** du centre de données (infobulle, fiche) : « … avec 3 d’électricité, laboratoire en service. S’arrête
  en premier si le courant manque, et sans laboratoire. »
- Sauvegarde : rien de nouveau à enregistrer (l’état se recalcule à chaque instant). Jeu en ligne : non concerné.
- `?v=63` partout ; guide refait (`REGLE_LABO`, ligne du tableau des centres).

**Vérifié** (serveur local sans cache, pages neuves) : `testerBatimentsIA` **50 / 50** à Port-Calmes, **49 / 49** sur
les Gorges et sur la Couronne (cinq attentes ajoutées : règle en fonction pure, laboratoire détruit avec du courant —
centres à l’arrêt, plus rien de demandé, fiche, une seule alerte qui accuse le laboratoire —, laboratoire reconstruit —
tout repart à 2,5 par seconde —, textes d’alerte, mutation « règle retirée » détectée). Une attente existante a été
**adaptée, pas assouplie** : la mutation « données produites à l’arrêt » visait l’ancien texte de `bilanElectricite`,
elle vise le nouveau. Le premier passage a trouvé un vrai défaut, corrigé : toutes les centrales détruites,
l’alerte accusait le laboratoire alors qu’il existait. Duel de référence `e396da9d` (réglage décoché) identique ;
`testerSauvegarde` 33 réussis à Port-Calmes. À l’écran (1280 × 800, partie réelle, scène montée) : laboratoire détruit,
alerte « 2 bâtiments d’IA à l’arrêt : plus de laboratoire d’IA en service. Reconstruisez-le. », barre « 0 / 10 » en
rouge, fiche « À l’arrêt : pas de laboratoire » ; aucune erreur dans la console.

**Non vérifié / à savoir** : la fiche du centre dépasse son cadre de 3 px (186 pour 183) dans ce volet, **avec
l’ancienne description aussi** : la dernière ligne reste lisible, rien n’a été changé pour cela. Pas d’autres suites
rejouées (galeries, brouillard, confort, en ligne) : seuls `jeu.js` (bâtiments d’IA) et la suite d’essais ont changé.

**Écarts relevés entre le code et les textes** (le guide suit le code ; rien n'a été corrigé ici) :
1. Menu d'accueil : « Cinq cartes, de Port-Calmes au Val des Brunelles » ; il y en a sept (`cartes.js`).
2. Commentaire de `BATIMENTS.extracteur` : « l'extracteur n'existe jamais en ligne » ; il existe en ligne depuis la
   v51 (codec de `reseau.js`).
3. Notes « Galeries de tir » (tableau de départ : 600 / 330 de dégâts, cycle de 16 s) et « Mode Surprises »
   (bouclier 2 000 en Normale) : valeurs d'origine ; le code dit 1 700 / 900, missile lourd, 19,5 s, bouclier 4 000.
4. `TEXTE_COMMANDES` et l'aide du jeu ne parlent que de quatre onglets ; l'onglet IA n'y figure pas (sans touche).
5. Description du dépôt : « en produit » veut dire qu'il produit des collecteurs (pas du minerai).

### Lot IA 1 : centrale, laboratoire d’IA, centres de données (9 décembre 2026, `?v=61`)

Premier lot des « bâtiments d’IA », sur l’accord du propriétaire. Un réglage d’escarmouche **hors ligne**,
« Bâtiments d’IA », **décoché par défaut** (case du menu, ou `?calcul=1` dans l’adresse). Décoché, le jeu rejoue
la version 60 à l’identique (voir « Vérifié »). Dans le code, ces bâtiments s’appellent « calcul » (`optionCalcul`,
`TYPES_CALCUL`, `majCalcul`…), parce que « IA » y désigne déjà l’ordinateur adversaire (`etatIA`, `camps[x].ia`).
Tous les chiffres sont des valeurs de départ, jamais mesurées en partie.

- **Trois bâtiments**, pour Halden et Karsk, dans un cinquième onglet « IA » de la barre de construction, visible
  seulement quand la case est cochée :
  - **Centrale** : 600, 35 s, 1 400 PV, après l’usine de blindés, sans limite. Produit 5 d’électricité, 8 si une
    case d’eau est à 3 cases ou moins de son emprise (carré, diagonales comprises). Décision du propriétaire
    (9 décembre 2026, au lieu de 10 et 13) : loin de l’eau, il faut deux centrales pour tout faire tourner (5 < 8) ;
    près de l’eau, une seule suffit tout juste (8 = 8). Bien placer sa centrale économise un bâtiment.
  - **Laboratoire d’IA** : 700, 35 s, 1 200 PV, après une centrale, un par camp. Consomme 2, produit 0,5 donnée
    par seconde.
  - **Centre de données** : 500, 25 s, 900 PV, après le laboratoire, deux par camp. Consomme 3, produit 1 donnée
    par seconde.
- **Électricité** : recalculée à chaque instant à partir des bâtiments finis et vivants (rien n’est stocké).
  Elle ne sert qu’à ces trois bâtiments. Quand elle manque, les centres s’arrêtent d’abord (le plus récent en
  premier), puis le laboratoire. Le camp est prévenu par une alerte quand un bâtiment de plus s’arrête.
- **Données** : un stock par camp, affiché à côté des réserves (« Données »), avec « Électricité : utilisée /
  produite » (en rouge quand quelque chose est à l’arrêt). Pas d’autre source, aucune dépense : elles ne servent
  encore à rien.
- **Fiche** du bâtiment : son état en une ligne (« Produit 13 (+3 grâce à l’eau) · utilisés : 8 », devenu « Produit 13
  (+3 eau) · demandés : 8 » en phase B, 17 décembre 2026 ; « En service ·
  1 donnée par seconde », « À l’arrêt : électricité insuffisante »). Pour un bâtiment d’un autre camp : le nom seul.
- **Maquettes 3D** (`r3d-batiments.js`), aux couleurs de chaque camp : centrale « tour de refroidissement »
  (salle des turbines, tour évasée avec bassin d’eau, transformateurs, pylône, vapeur quand elle est finie),
  laboratoire « tour à bandeaux » (socle vitré, tour sombre à bandeaux lumineux, antenne), centre de données
  « silo de calcul » (silo nervuré, couronne lumineuse, ventilateur). Les croquis du propriétaire ont servi de
  principe, pas de plan.
- **Sauvegarde** : le stock de données est enregistré et relu (nombre fini entre 0 et 1 milliard, sinon la
  sauvegarde est refusée) ; une sauvegarde qui contient ces bâtiments sans le réglage est refusée ; une partie
  avec le réglage ne peut pas être reprise en ligne (message clair).
- **Pas dans ce lot** : générations de modèles, attaques, défenses, dérive, délégués, ordinateur qui construit ces
  bâtiments, parties en ligne (le réglage n’est pas proposé dans le salon, le codec réseau n’est pas touché),
  campagnes.

**Vérifié** (9 décembre 2026, serveur local sans cache, port 8768, pages neuves) :
- Nouvelle suite `testerBatimentsIA()` (page `?verif`) : 44 / 44 à Port-Calmes (sur le code final) ; 43 / 43 sur
  les Gorges et sur la Couronne (une attente de moins : pas d’eau assez proche ; rejouées avant le raccourcissement
  des textes de la fiche, voir plus bas). Elle couvre : réglage décoché (rien ne change), chiffres, listes et
  onglets, construction, conditions et limites (Halden et Karsk), électricité avec et sans eau (3 cases : bonus,
  4 cases : pas de bonus, plus une vraie case d’eau de la carte), données (+25 en 10 s), ordre des coupures,
  centrale détruite (tout s’arrête, une seule alerte), pénurie partielle, nouvelle centrale, sauvegarde puis
  reprise identique, refus des sauvegardes trafiquées, refus en ligne, trois mutations du code (détectées), parties
  entre ordinateurs avec le réglage coché, maquettes des deux camps.
- Réglage décoché, les six références de la version 60, relevées avant tout changement, sont retrouvées à
  l’identique : duel `e396da9d` (rejoué aussi sur le code final), quatre camps `e2edc1b6`, n° 1 `1538109b`, n° 2
  `c78e2485`, n° 3 `a717905d`, n° 4 `b1f94d92`. Les quatre premières diffèrent des valeurs notées en v58 : changées
  par le minerai à 10 000 de la v60, jamais relevées depuis (voir la section v60).
- Suites existantes rejouées après le commit du lot : `testerSauvegarde` 33 / 33 à Port-Calmes ; brouillard
  61 / 61, satellites 29 / 29, relecture du brouillard 21 / 21, fusée 11 / 11 ; `testerConfort` 69 / 69 en fenêtre
  1280 × 800 ; `testerSauvegardeEnLigne('e')` (page `?echo&perte=0&verif`, réglage par défaut) 13 / 13 : la reprise
  en ligne a été touchée (refus d’une partie avec bâtiments d’IA), elle marche toujours.
- `testerSauvegarde` sur la Couronne : **33 / 34**. L’échec (« reprise identique : huit camps », « La partie est
  terminée » à 471 s) est **identique sur la version 60 d’origine** (extraite du dépôt dans un dossier à part et
  rejouée) : il ne vient pas de ce lot. Probablement le minerai à 10 000 de la v60, qui change le déroulement de
  cette partie ; non corrigé ici.
- À l’écran, partie réelle à Port-Calmes, fenêtre 1280 × 800 : la case du menu, les cinq onglets qui tiennent,
  l’onglet IA (laboratoire et centres grisés une fois leur limite atteinte), la barre (« 8 / 10 », données qui
  montent), la centrale détruite (« 8 / 0 » en rouge, alerte « 3 bâtiments d’IA à l’arrêt »), les fiches. Aucune
  erreur dans la console. L’infobulle de la centrale (vignette 3D, durée, condition, électricité, limite). Les six
  maquettes, une rangée par camp (captures dans les notes de la session ; le bleu au pied des tours est le bassin
  d’eau, pas une couleur de camp).
- **Défaut trouvé à l’écran et corrigé** : à 1280 × 800, la dernière ligne de la fiche de ces bâtiments était
  coupée (le cadre fait une hauteur fixe). Descriptions et ligne d’état raccourcies. Mesuré ensuite (hauteur du
  contenu = hauteur du cadre) : laboratoire et centres, en service et à l’arrêt, avec la nouvelle ligne glissée dans
  la page ; puis, sur le code final rechargé, une centrale bâtie près d’une vraie case d’eau de Port-Calmes
  (« Produit 13 (+3 grâce à l’eau) · utilisés : 8 », une ligne ; devenu « (+3 eau) · demandés » en phase B). La centrale sans eau (« Produit 10 · … », plus
  courte) n’a pas été mesurée sur le code final.
- **Panneau de l’ouvrier** : avec le réglage coché, les trois bâtiments s’y ajoutaient ; il passait de trois à
  quatre rangées et, à 1280 × 800, le centre de données était sous le pli. Corrigé le même jour à la demande du
  propriétaire (la manière, choisie sans lui) : ces bâtiments ne se construisent plus que depuis l’onglet « IA » (comme ils sont déjà absents de
  l’onglet Bâtiments). Vu ensuite à 1280 × 800 : la liste de l’ouvrier est celle de la v60 (huit boutons), les trois
  bâtiments sont dans l’onglet IA ; `testerBatimentsIA` 44 / 44, duel `e396da9d`. Il reste un dépassement de
  5 px (contenu 188, cadre 183), identique réglage décoché : il existait avant ce lot, non touché.
- **Deux retouches de ma propre suite pendant sa mise au point**, à connaître : (1) l’essai donne 9 000 de réserves
  au joueur après le lancement, sinon les 1 000 de départ ne suffisaient pas à poser la scène (rien de plus
  facile pour le code testé) ; (2) j’attendais le même nombre de sommets pour les maquettes Halden et Karsk, à tort
  (le socle diffère d’un camp à l’autre, comme pour les autres bâtiments) : cette attente est remplacée par la
  vérification de la vapeur sur les deux camps. Aucune attente d’une suite existante n’a été modifiée.
- **Centrale à 5 (décision du propriétaire, même jour)** : `testerBatimentsIA` suit la nouvelle règle, ce n’est pas
  un assouplissement. Attentes passées de 10 / 13 à 5 / 8 ; le parc complet est alimenté par deux centrales ; une
  seule centrale est vérifiée dans les deux cas (5 : laboratoire et plus ancien centre seulement ; 8 : tout) ; la
  pénurie partielle se vérifie maintenant avec les vrais chiffres (centrale posée loin de toute eau), sans la
  production d’essai d’avant ; la centrale détruite devient « les deux centrales détruites ». Résultats : 45 / 45 à
  Port-Calmes, 44 / 44 sur les Gorges et sur la Couronne ; duel `e396da9d` (réglage décoché). À l’écran, partie
  sur la Couronne en 1280 × 800 : une centrale, barre « 8 / 5 », un centre à l’arrêt ; deux centrales, « 8 / 10 » ;
  les fiches tiennent (183 / 183). Le texte de la fiche près de l’eau (« Produit 8 (+3 grâce à l’eau) ») est plus
  court que celui mesuré plus haut ; non remesuré.

**Non vérifié** : une partie jouée à la souris du début à la fin avec ces bâtiments ; d’autres tailles de fenêtre
que 1280 × 800 ; les autres suites en ligne (`reseau.js` n’est pas touché) ; les autres suites hors ligne non citées ;
le rendu en qualité Basse et Élevée ; les performances avec ces maquettes.

**Limites** :
- Pas d’aspect 3D « à l’arrêt » : l’arrêt se voit dans la fiche, la barre et l’alerte, pas sur le bâtiment.
- L’alerte n’est pas sauvegardée : après une reprise, un bâtiment déjà arrêté est annoncé de nouveau, une fois
  (phrase corrigée le 10 décembre 2026 : elle disait le contraire du code).
- L’ordinateur ne construit pas ces bâtiments ; les données ne servent à rien.
- **Publication de la v61** : pas encore. Réponse du propriétaire le 9 décembre 2026, mot pour mot : « après  vérification fable 2 ».

**Choix faits sans le propriétaire, à valider** :
1. « Près de l’eau » = une case d’eau à 3 cases ou moins, en carré (diagonales comprises).
2. Pas de touche pour l’onglet IA : F5 recharge la page dans le navigateur.
3. ~~Les centres de données ne dépendent que de l’électricité, pas de la présence du laboratoire une fois construits.~~
   **Remplacé le 9 décembre 2026 (v63) par la décision du propriétaire** : sans laboratoire, les centres s’arrêtent
   (voir « Règle du laboratoire » plus haut).
4. Le centre le plus récent s’arrête en premier.
5. Ces bâtiments ne sont pas dans le panneau de l’ouvrier, seulement dans l’onglet « IA » (demande du
   propriétaire le 9 décembre 2026 de corriger le panneau ; retirer ces boutons est mon choix, à valider).
6. Textes de la fiche raccourcis pour tenir à 1280 × 800 (« utilisés : 8 » plutôt que « électricité du camp :
   8 utilisée sur 10 » ; devenu « demandés : 8 », avec « (+3 eau) », en phase B, 17 décembre 2026).

### 10 000 par champ de minerai sur toutes les cartes (8 décembre 2026, `?v=60`)

Demande du propriétaire : « Chaque zone de minerai, sur chaque carte, doit faire 10000 ». Fait dans `cartes.js` :
les 120 champs des sept cartes d'escarmouche passent à 10 000 (avant : de 2 500 à 5 000 sur les cinq petites cartes,
de 5 000 à 12 000 sur la Couronne, de 5 000 à 10 000 sur Les Trois Rivières). Totaux : Port-Calmes 180 000 (62 000
avant), Gorges 140 000 (48 000), Delta 120 000 (39 000), Cap Morvent 130 000 (42 000), Val des Brunelles 120 000
(44 000), Couronne 290 000 (188 000 ; le champ de la place descend de 12 000 à 10 000), Trois Rivières 220 000
(132 000).

- **Choix faits sans le propriétaire** : les missions des campagnes ne sont pas touchées (elles ont leurs propres
  champs) ; les descriptions qui parlent de « champs riches » (Gorges, Val des Brunelles, Couronne) sont laissées,
  alors que plus aucun champ n'est plus riche qu'un autre (corrigé en phase B, 17 décembre 2026 : descriptions, guide,
  commentaires de `cartes.js` et tableau des cartes plus haut).
- **Effet sur l'équilibre** : le minerai s'épuise deux à quatre fois plus tard ; les parties longues ne manquent
  plus de ressources aussi vite, et les champs avancés ou centraux perdent leur intérêt particulier.
- **Vu passer** : duel de référence à 300 s inchangé (`e396da9d` : aucun champ ne se vidait avant 300 s) ;
  `testerCollecteurs` 12 / 12 ; `testerExtracteurs` 29 / 29 sur la Couronne ; une partie de 600 s entre deux
  ordinateurs sur la Couronne sans erreur, anti-triche à 0.
- **Non vérifié** : les autres références (parties longues, sans doute changées), les autres suites, les essais en
  ligne (`testerGrandeCarteEnLigne` : l'attente « 12 000 au plus » est passée à 10 000 sans être rejouée), une
  partie jouée jusqu'à l'épuisement des champs.

### Extracteurs renommés « Pompe à pétrole » (8 décembre 2026, `?v=59`)

Accord du propriétaire (« Oui, renomme »). Textes seulement (`jeu.js`) : nom du bâtiment, description (pétrole au
lieu de saumure), messages de capture, de refus et d'alerte, aide. Dans le code, le type reste `extracteur`.
Choix fait sans le propriétaire : le nom change sur toutes les cartes, Couronne de Varenne comprise (c'est le même
bâtiment). Correction au passage : les pompes fonctionnent aussi en ligne (voir « Extracteurs en ligne ») ; la
mention « hors ligne » de la carte Les Trois Rivières, écrite à tort le 7 décembre, est retirée de la description,
du README et des limites notées ci-dessous. Essais : `testerExtracteurs()` 29 / 29 sur la Couronne (deux attentes de
texte adaptées, plus deux dans les essais en ligne, non rejoués). Non vérifié : les pompes en ligne sur Les Trois
Rivières, `testerGrandeCarteEnLigne` après le renommage.

### Carte « Les Trois Rivières » et publication de la version 58 (8 décembre 2026)

Accord du propriétaire le 8 décembre 2026 : « Tu peux publier la version 58, en ce compris la nouvelle carte ».
Il a été donné en connaissance des échecs et de l'effet sur l'équilibre notés ci-dessous (collecteurs).

- **Carte** (`cartes.js`, `CARTES.troisRivieres`, 140 × 98 cases comme la Couronne) : demande du propriétaire, « une
  carte 6 joueurs, avec la superficie d'une carte 8 joueurs », avec rivières, ponts, bâtiments civils et pompes à
  pétrole « à capturer, rapportent ». Six bases autour d'un lac en anneau (île du phare), trois rivières, onze ponts,
  onze bâtiments civils, vingt-deux champs, douze pompes (les extracteurs existants). Le bloc est fabriqué par
  `travaux/carte6/fabrique_carte.py` (hors dépôt).
- **Choix faits sans le propriétaire** : le nom ; le lac en anneau ; les pompes des bases du sud derrière la base ;
  le champ riche du sud coupé en deux champs symétriques de 5 000.
- **Vu passer le 7 décembre** (fichiers de la version 58) : chaque base rejoint les cinq autres, et seulement sa
  voisine sans les ponts ; les douze pompes sur terrain libre ; l'écran d'escarmouche propose la carte et cinq
  ordinateurs ; parties à six ordinateurs sans erreur, contrôle anti-triche à 0, ponts franchis, pompes capturées ;
  duel de référence `e396da9d` inchangé ; images 3D du lac, des ponts, d'une pompe, du port, d'une base.
- **Rejoué le 8 décembre avant l'envoi** : `testerFusee` 11 / 11, `testerCollecteurs` 12 / 12, une partie de 600 s à
  deux ordinateurs sur la nouvelle carte (aucune erreur, huit pompes capturées, anti-triche à 0). Les autres suites
  n'ont pas été rejouées ce jour-là : `jeu.js` n'a pas changé depuis les passages du 3 décembre.
- **Limites connues** : les pompes s'appellent encore « Extracteur » et sont décrites comme pompant de la saumure ;
  en ligne, pas de pompes, quatre joueurs au plus, et les boutons rapides du salon sont pensés pour huit camps.
- **Non vérifié** : le jeu à la souris, l'équilibre ressenti, le jeu en ligne sur cette carte, l'allure de nuit.

### Collecteurs qui ne se rentrent plus dedans (3 décembre 2026, `?v=58`)

Demande du propriétaire : « les collecteuses ont tendance à se rentrer dedans ; elles doivent choisir un chemin
qui fait qu'elles ne se touchent pas ».

- **Cause.** Tous les collecteurs visaient le centre du dépôt et s'arrêtaient au même point du même mur ; au
  champ, ils s'arrêtaient à l'entrée de la zone sans gagner leur décalage ; en route, rien ne les écartait
  (`separer` ne repousse qu'après recouvrement).
- **Règles** (`jeu.js`, `majCollecteur`, réglages dans `REGLES_COLLECTE`) : une place réservée par collecteur
  autour du champ (`placesChamp` : six à 42 px du centre, huit à 84 px si les six sont prises ; gardée d'un voyage
  à l'autre) ; un quai réservé le long des murs du dépôt (`quaisDepot`, rendu après le déchargement) ; on laisse
  une place vide entre deux tant qu'il en reste (`choisirPlace`) ; tour du champ plutôt que traversée
  (`contournerChamp`) ; en route, écart sur le côté, à droite si l'autre vient en face (`esquiverCollecteurs`), et
  court arrêt derrière un collecteur au travail ou prioritaire (plus petit numéro), 3 s au plus d'affilée
  (`avancerCollecteur`, `u.halteT`). Aucun tirage au sort ajouté. `REGLES_COLLECTE.places = false` rend l'ancienne
  conduite (comparaison dans les essais seulement). Champs ajoutés à l'ordre de récolte : `pl, pt, sur, qd, qx,
  qy, qt` (sauvegardés par le codec général).
- **Mesures** (`testerCollecteurs()`, « contact » = deux cercles qui se recouvrent de plus d'un demi-pixel, compté
  à chaque pas de 0,05 s, 5 minutes de jeu ; dix passages sur Port-Calmes et Couronne) : deux collecteurs, 0 à 13
  contacts contre 76 à 5 675 sans la règle ; six collecteurs, 301 à 735 contre 5 589 à 7 435 (recouvrement maximal
  6 à 8 px sur 30). Il reste donc des frôlements à six collecteurs, surtout près du dépôt : « ne se touchent
  jamais » n'est pas atteint. Seize collecteurs sur un seul champ (plus que de places) : tous livrent, mais
  environ 3 000 à 4 000 contacts.
- **Effet de bord sur l'équilibre, non demandé.** Les collecteurs perdent moins de temps : récolte de 2 050 à
  2 450 en 5 minutes à deux collecteurs (Port-Calmes), de 5 350-5 650 à 6 000-6 150 à six. Tous les camps en
  profitent, ordinateurs compris ; les parties entre ordinateurs se déroulent autrement et souvent plus vite.
- **Références, toutes changées** (option décochée, pages neuves, une seule passe chacune) : duel `7d442efb` →
  `e396da9d` (à 300 s : J 13 entités et I 20, contre J 23 et I 3 avant ; une seule partie) ; quatre camps
  `2f6c871f` → `a3d7f932` ; n° 1 `4864d7fc` → `e8fb9ac3` ; n° 2 galeries `e9dcb24e` → `2476a6f5`
  (partie non finie à 900 s, J était éliminé à 757 s) ; n° 3 `a83f12c2` → `a717905d` (J éliminé à 316 s) ; n° 4
  Couronne `7eed3271` → `b1f94d92` (J éliminé à 406 s).
- **Essais existants modifiés à cause de ce changement** (à connaître) : dans `testerSatellites`, l'empreinte
  attendue du duel brouillard coché devient `e396da9d` ; dans `scenariosSauvegarde`, le scénario « duel Ultra
  contre Normale, pas irréguliers » passe de t1 300 / t2 480 à 150 / 330 (Ultra bat maintenant Normale avant
  480 s sur les sept graines essayées, et une partie finie ne se sauvegarde pas).
- **Suites rejouées après la version finale du code** : `testerCollecteurs` 12 / 12 (deux cartes), fusée 11 / 11,
  satellites 29 / 29, brouillard 61 / 61, relecture 21 / 21 et 22 / 22, galeries 75 / 75, sauvegarde 33 / 33,
  extracteurs 29 / 29, immeubles 47 / 47, règles 28 / 28 ; en ligne : confort 12 / 12, défense 21 / 21, grande
  carte 19 / 19 (18 au premier passage : un extracteur déjà pris par un ordinateur), immeubles 17 / 17, règles
  7 / 7, sauvegarde 13 / 13, brouillard 20 / 20.
- **Échecs constatés, laissés tels quels** : `avecGraine(7, testerDefense)` 83 / 84 (« Ultra bâtit sa Zénith dès
  sa défense légère complète » : pas bâtie en 600 s sur ce tirage ; 84 / 84 sur les graines 1 à 5) ;
  `testerUltra` Port-Calmes 2 / 3 (3 / 3 avant : un va-et-vient d'armée dans « UU H(J) g1 ») et Gorges 3 / 4
  (comme avant, mais le cas en échec n'est plus le même : « UH(I)-D g1 ») ; collecteur bloqué d'affilée 1 à 3 s
  dans les sept cas ; `testerGaleriesEnLigne` 19 / 20, deux fois (« hôte payé 800 » lit 750 : le collecteur de
  l'invité livre 50 entre les deux lectures de réserves ; l'essai n'a pas été modifié).
- **Aussi rejoués** : `testerConfort` 69 / 69 (fenêtre 1280 × 800) ; les huit missions, 60 s sans joueur, graine 7,
  une page chacune, aucune erreur de console : `halden-1` `2c67c29c` et `karsk-1` `209146c3` inchangées (pas de
  collecteur), les six autres changées (`b260abd8`, `95772d5c`, `4b01249b`, `6778d27f`, `f0e1be41`, `22ce9806`).
- **Non vérifié** : le déplacement vu chez un invité en ligne, la fluidité avec beaucoup de collecteurs, un passage
  étroit sur chaque carte, une mission jouée jusqu'au bout.
- **Publication** : accord du propriétaire donné le 8 décembre 2026, publiée ce jour-là.

### Fusée du lanceur de satellites : construction et décollage (3 décembre 2026, `?v=58`)

Remarque du propriétaire sur la version 57 : « lorsque le satellite peut être lancé, on ne le voit pas décoller ».
Constat reproduit : la fusée faisait partie du décor fixe du bâtiment, rien ne bougeait, seul un message s'affichait.
Ses réponses du 3 décembre : décollage avec fumée au pied, flamme et panache, « ok » ; table vide après le départ et
nouvelle fusée à la commande suivante, « ok », avec en plus « on voit le satellite se construire au fur et à mesure
pendant sa construction » ; en ligne, « les amis le voient juste si leur satellite passe à ce moment-là » (donc
seulement s'ils voient le lanceur : c'est ce que fait déjà le brouillard).

Fait (rendu seulement, r3d-batiments.js ; aucune règle ni aucun échange réseau modifié) : la fusée est sortie du décor
fixe et devient trois étages animés (type « fusee »). `poseFusee(sat, temps)`, fonction pure de `b.sat` : pendant les
45 s de préparation, premier étage, second étage puis coiffe grandissent l'un après l'autre (finis 9 s avant la fin),
fumée au pied 7 s avant la fin, décollage 4 s avant la fin (la fusée monte, flamme et panache, et disparaît en haut) ;
à 45 s, le satellite est en orbite comme avant. Rien en préparation : table vide (lanceur neuf, deux satellites en
orbite, bâtiment seulement gardé en mémoire). L'invité reçoit le délai en secondes entières : il fait courir le compte
entre deux valeurs. Choix fait sans le propriétaire : un lanceur neuf a la table vide (la fusée n'existe que pendant
une préparation), ce qui découle de sa demande de la voir se construire ; la construction dure 36 s. Après avoir vu un
lancement dans le jeu, il a demandé de « voir le satellite monter plus haut. Le reste est parfait » : hauteur de montée
portée de 520 à 1 300 unités, la fusée ne rétrécit plus que dans le dernier dixième du vol.
Essais : `testerFusee()` (11 verdicts). Rejoué en version 58 : les six références brouillard décoché et le duel
coché, inchangés ; satellites 29/29, brouillard 61/61, relecture 21/21 et 22/22, fusée 11/11 (deux cartes), sauvegarde
33/33, brouillard en ligne 20/20. Vu dans le vrai jeu (jeu et dessin avancés pas à pas) : table vide, étages qui
montent, fusée prête, décollage avec flamme et panache, table vide ensuite, sans erreur ; captures 4 à 7 dans
`travaux/brouillard/captures/`. Non vérifié : le décollage vu par un invité (le lissage du compte n'est que relu), les
autres suites (non rejouées : le changement ne touche que le dessin d'un bâtiment), la fluidité sur le portable cible.
Relevé au passage : le verdict « modèle 3D du lanceur » de `testerSatellites` ne s'exécute pas (l'accès qu'il attend
n'existe pas) ; `testerFusee` le remplace par un vrai contrôle (`R3D.Batiments.animsModele`).

### Lot « brouillard de guerre et lanceur de satellites » (2 décembre 2026, `?v=57`)

Demandes du propriétaire du 28 novembre 2026, mot pour mot : « Instaurer une option pour un brouillard de guerre.
Soit on l'active avant la partie ou non. Si on l'active, on voit sa base et l'endroit où nous avons des unités. » et
« En lien avec ce brouillard de guerre, je veux un bâtiment qui peut lancer des satellites. Si on lance un satellite,
il y a une zone qui parcourt la carte et qui montre une zone de haut en bas. Une fois que tout un parcours a été
fait, cela recommence un peu plus à droite et ainsi de suite. Si on lance un deuxième satellite, cela se combine et
fait deux zones de vue. Montre moi un exemple avant de lancer. » L'exemple (maquette
`travaux/brouillard/maquette-brouillard.html`) lui a été montré avant le lot. Chiffres décidés par lui : zone du
satellite 800 px, vitesse 400 px/s, vue des unités 400 px, bâtiments vus gardés en mémoire, deux satellites au plus
par camp à 800 chacun, lanceur à 800 et 1 200 points de vie, un seul modèle aux couleurs du camp, bâtiment absent de
la barre quand l'option est décochée, satellites perdus si le lanceur est détruit, vue partagée en équipe. Huit
points restés ouverts lui ont été posés au début du lot ; il a répondu « ok » aux huit le 2 décembre 2026 : décalage
de 0,85 entre deux passages, second satellite décalé d'un demi-tour, lanceur 35 s et satellite 45 s, un seul lanceur
par camp après l'usine de blindés, pas de lanceur pour l'ordinateur dans ce lot, 650 px de vue autour du quartier
général et 400 px autour des autres bâtiments, brouillard levé pour un joueur éliminé ou à la fin de la partie, une
seule publication pour les deux parties du lot.

**Le brouillard (jeu.js, section « 5 bis » ; voile 3D : `r3d-brouillard.js`).** Option d'escarmouche décochée par
défaut : case « Brouillard de guerre » de l'écran d'escarmouche (`optionBrouillard`, ou `?brouillard=1`), case de
l'hôte dans le salon en ligne (`brouillardEnLigne`, transmise avec les réglages et les données de lancement) ; à lire
par `brouillardActif()`. Jamais en mission ni dans la vitrine.
- C'est un **masque d'affichage**. Chaque équipe voit un disque autour de chacune de ses unités et de chacun de ses
  bâtiments (`sourcesVue`), plus les carrés de ses satellites (`zonesSatellites`). `entiteVue` dit si une entité est
  vue ; le camp neutre (bâtiments de la Régie, extracteurs et immeubles libres) et les envahisseurs du mode Surprises
  sont toujours vus. Les bâtiments adverses déjà vus restent affichés, figés et grisés sur la minicarte, tels qu'on
  les a vus la dernière fois (`memoireVue`, tenue par `majBrouillard` quatre fois par seconde, et à chaque image pour
  le joueur local) ; un souvenir disparaît quand on revoit l'emplacement vide.
- Le rendu reçoit des listes filtrées (`entitesAffichees`, `effetsAffiches`, `projectilesAffiches`) ; barres de vie,
  sélection, pointeur, marqueurs et alertes de la minicarte suivent la même vue.
- **Une seule règle touche le moteur** : un ordre d'attaque (clic droit, attaque-déplacement) ne peut pas désigner un
  ennemi que l'équipe ne voit pas et ne connaît pas (`cibleConnue`, `cibleOrdre`) ; il devient un déplacement vers le
  point. Les unités tirent d'elles-mêmes comme avant.
- Aucun tirage au hasard, rien de ce que lit `empreinteEtat` n'est écrit : option décochée, et option cochée avec des
  ordinateurs voyants, les parties de référence donnent les mêmes empreintes qu'en version 56.
- **En ligne : simple masque à l'écran, pas de filtrage par l'hôte.** L'hôte envoie toujours tout l'état à tous les
  invités ; un invité qui modifierait son jeu verrait toute la carte. Décision prise avec le propriétaire avant le
  lot ; un filtrage par l'hôte serait un autre chantier (codec, instantanés par invité).
- Brouillard levé : joueur local éliminé, partie finie, cinématique du mode Surprises.

**L'ordinateur.** Souhait du propriétaire : « je préfère que le brouillard soit aussi pour lui sauf si impact sur la
difficulté (ennemis moins bons) ». Un interrupteur existe, `BROUILLARD.iaAveugle` (éteint) : allumé, `majIACamp`
remplace le temps de la réflexion le tableau des entités par ce que l'équipe du camp connaît (vues, bâtiments en
mémoire, quartiers généraux adverses). Mesure en miroir, aveugle contre voyant, 114 duels sur Port-Calmes
(`travaux/brouillard/MESURES.md`) : en Normal et Difficile, 35 victoires pour l'aveugle contre 32, 13 parties non
terminées ; en Ultra, 13 contre 19 : l'aveugle y semble plus faible. Facile, les parties à plus de deux camps et les
autres cartes ne sont pas mesurés. **L'interrupteur est donc resté éteint : l'ordinateur voit toute la carte, et le
message de début de partie le dit** (« L'ordinateur, lui, voit toute la carte. »). À décider par le propriétaire.

**Le lanceur de satellites.** `BATIMENTS.lanceur`, non énumérable comme l'extracteur et l'immeuble (la table des
bâtiments du jeu en ligne que les essais comparent ne change pas ; il est en fin de `batimentsCodec`). 800 réserves,
1 200 points de vie, 3 cases sur 3, 35 s, après l'usine de blindés, un par camp (chantier compris), en dernier dans la
barre et seulement brouillard coché. État `b.sat = {stock, fab, fabT}` sur le modèle des munitions de la Batterie
Parasol : ordre `lancerSatellite` (code réseau `satellite`), 800 réserves payées à la commande, 45 s de préparation,
deux satellites au plus (en orbite ou en préparation). Lanceur détruit : satellites perdus, dit au camp.
- Le carré vu (`zoneSatellite`) est une **fonction pure de l'heure de jeu** : 800 px de côté, il entre par le haut,
  descend à 400 px/s, puis recommence 680 px plus à droite (décalage 0,85), et reprend à gauche après un tour (38 s
  sur une carte de 80 × 56 cases). Rien n'est gardé en mémoire : hôte, invité et partie reprise le calculent pareil.
  Conséquence : le premier satellite ne part pas de la colonne de gauche à son lancement, il prend le parcours là où
  l'horloge de la partie le place. Le second a un demi-tour d'avance ; les satellites de coéquipiers sont décalés
  d'un huitième de tour par camp (moins au-delà de quatre camps dans une équipe, pour qu'aucun ne se superpose).
- En ligne, l'état du lanceur voyage dans les trois champs de la batterie antimissile (`para` : un bâtiment n'est
  jamais les deux) et est relu d'après le type du bâtiment (`satelliteRecu`) : le format du codec n'a pas changé.
- Modèle 3D (`lanceurSatellites`, r3d-batiments.js) : le dessin approuvé par le propriétaire n'était pas dans le
  dossier de travail ; le modèle a été refait d'après sa description (poste de contrôle avec antenne, tour de service
  en treillis, lanceur sous coiffe avec bande du camp, réservoir). Pas de vignette dessinée : icône générique.
- L'ordinateur ne construit pas le lanceur.

**Sauvegarde.** Le réglage est dans le résumé de la sauvegarde (seulement quand il est coché) ; la mémoire des bâtiments vus et l'état du lanceur
sont dans l'état, contrôlés à la lecture. Une partie avec brouillard et satellites se sauvegarde et se reprend hors
ligne et en ligne (hôte).

**Choix faits sans le propriétaire, à valider.**
- Le camp neutre et les envahisseurs sont toujours visibles ; les marques de mes propres frappes aussi.
- L'alerte « galerie adverse ouverte » de la minicarte n'apparaît que si la galerie est connue.
- Un bâtiment seulement mémorisé ne se sélectionne pas (pas de fiche) ; on peut le désigner pour l'attaquer.
- Un bâtiment en chantier éclaire comme un bâtiment fini.
- Voile sombre bleu nuit à bord adouci ; cadre clair autour du carré d'un satellite.
- Le satellite suit l'horloge de la partie (voir plus haut) ; décalage d'un huitième de tour entre coéquipiers.
- La fiche d'un lanceur adverse ne dit rien de ses satellites ; on ne voit pas les carrés de l'adversaire.
- Lanceur détruit puis reconstruit : il faut relancer (et repayer) les satellites.
- L'interrupteur de l'ordinateur aveugle est resté éteint (voir plus haut).
- **Brouillard coché, on ne bâtit que là où son équipe voit** (« On ne bâtit pas dans le brouillard. »). Ajouté après la
  relecture : sans cela, le fantôme de placement, rouge sur les cases occupées, dessinait les bases adverses cachées
  case par case. Autre voie possible, écartée : laisser bâtir partout et montrer le fantôme toujours vert hors de vue
  (le refus au clic renseignerait quand même). Ne concerne pas l'ordinateur voyant.
- Galerie adverse jamais vue : la touche Espace n'y mène pas la caméra (le message « (Espace) » reste affiché), et son
  missile est dessiné comme une frappe venue du ciel, sans trajet depuis la galerie.
- Extracteur neutre hors de vue : ni anneau de capture ni ligne « Capture en cours » dans sa fiche.
- Un extracteur à nous pris hors de vue reste à l'écran, en souvenir, au camp qui l'a pris (le message d'alerte nomme
  déjà ce camp).

**Relecture indépendante (2 décembre 2026, agent en lecture seule, rien exécuté par lui).** Aucun défaut bloquant ;
des fuites d'information à l'écran et un contrôle manquant. Corrigé : fantôme de placement (règle ci-dessus,
`emplacementVu`, dans `validerOrdre` avant tout autre contrôle) ; touche Espace et trajet du missile d'une galerie
cachée (`alerteMontrable`, `departGalerieCache`, lu par r3d-effets.js) ; marque d'ordre de l'invité sur une unité
cachée (`retourOrdreLocal`) ; message « Galerie fermée » sur une galerie inconnue (`cibleOrdre` avant le test) ;
capture d'un extracteur neutre hors de vue (`pointVuLocal`) ; extracteur à nous capturé hors de vue qui disparaissait
(`majMemoire` garde une marque « à nous » pour les bâtiments qui changent de main) ; compteurs du lanceur non bornés à
la lecture d'une sauvegarde (`controler` : entiers, deux au plus, délai entre 0 et 45 s) ; zones superposées dans une
équipe de plus de quatre camps ; champ `brouillard` écrit dans le résumé même décoché ; ouverture d'une galerie par un
ordinateur aveugle faite sur le tableau réduit (`ouvrirGalerie` repasse au vrai tableau) ; quatre verdicts qui ne
pouvaient pas échouer, réécrits. Suite nouvelle `testerRelectureBrouillard()` : 21 verdicts (22 sur la Couronne) ; six
mutations (règle de construction, alerte et départ, capture, cible d'ordre, mémoire, décalage) font échouer chacune
ses verdicts, témoin intact avant et après.
Non corrigé, limites connues : la musique de combat monte aussi pour un combat caché près de la caméra ; un effet à
deux bouts vu par un bout montre l'autre ; la mémoire du joueur local est tenue à chaque image (chez l'hôte comme chez
l'invité), celle des autres équipes quatre fois par seconde, et celle de l'invité repart de zéro après une reprise en
ligne (un ordre d'attaque sur un bâtiment mémorisé peut alors être jugé différemment par l'hôte : rare) ; les
compteurs de la batterie et de la galerie (`para`, `gal`) ne sont pas bornés non plus à la lecture d'une sauvegarde
(défaut plus ancien que ce lot) ; ordinateur aveugle : des références gardées d'un tour à l'autre dans sa mémoire
pourraient contourner le masque (soupçon du relecteur, non vérifié). La mesure en miroir n'est pas faussée par le
défaut d'ouverture de galerie : les duels de mesure se jouent sans galeries (vérifié).

**Essais (verif-missions-moteur.js).** `testerBrouillard()` (61 verdicts : décoché, fonctions pures, affichage et
mémoire, ordres, équipes et élimination, empreintes inchangées, sauvegarde, ordinateur aveugle, voile 3D),
`testerSatellites()` (29 verdicts), `testerBrouillardEnLigne()` (20 verdicts, hôte et invité, page
`?echo&brouillard=1&perte=0&verif` : réglage transmis, masque chez l'invité alors qu'il reçoit tout, ordre sur un
ennemi inconnu changé en déplacement par l'hôte, lanceur et satellite commandés par l'invité, sauvegarde par l'hôte
et reprise).

**Publié le 3 décembre 2026** sur accord exprès du propriétaire (commit `bbd246d`) ; vérifié après l'envoi : la page
du site porte les 23 balises `?v=57`, `r3d-brouillard.js` et le nouveau `jeu.js` sont servis. Le jeu publié n'a pas
été rejoué sur le site lui-même. Les sauvegardes de la version 56 ne sont plus reprenables.

**Rejoué sur le code final, après les corrections de la relecture (2 décembre 2026).** Les six parties de référence,
brouillard décoché puis coché (douze pages neuves) : empreintes inchangées. Défense 84/84, galeries 75/75, règles
28/28, immeubles 47/47, extracteurs 29/29, sauvegarde 33/33 et 34/34, confort 69/69, brouillard 61/61 (deux cartes),
satellites 29/29 (deux cartes), relecture 21/21 et 22/22 ; en ligne : galeries 20/20, défense 21/21, grande carte
19/19, immeubles 17/17, règles 7/7, confort 12/12, sauvegarde 13/13, brouillard 20/20. Vu dans le vrai jeu après les
corrections (partie d'escarmouche, brouillard et galeries cochés) : fantôme de placement rouge sur un sol libre dans
le brouillard et vert en vue ; touche Espace sans effet pour une galerie jamais vue ; les deux missiles d'une galerie
jamais vue dessinés comme des frappes venues du ciel, du départ à l'impact, sans erreur dans la console (le jeu et son
dessin avancés pas à pas, l'horloge du volet tournant au ralenti). Non vu : l'interception d'un tel missile par une
batterie ; la marque d'ordre de l'invité (seulement relue dans le code).

**Vérifié le 2 décembre 2026, vu par l'auteur du lot (`?v=57`, serveur d'essai sans cache), avant la relecture.**
Les six parties de référence, brouillard décoché : mêmes empreintes qu'en version 56 (`7d442efb`, `8677a6d5`,
`4864d7fc`, `e9dcb24e`, `a83f12c2`, `7eed3271`) ; les trois premières aussi brouillard coché. Suites existantes, sans
verdict assoupli : défense 84/84, galeries 75/75, règles 28/28, immeubles 47/47, extracteurs 29/29, sauvegarde 33/33
(et 34/34 sur la Couronne), confort 69/69 ; en ligne : galeries 20/20, défense 21/21, grande carte 19/19, immeubles
17/17, règles 7/7, confort 12/12, sauvegarde 13/13. Suites nouvelles : 61/61 et 29/29 (Port-Calmes et Couronne),
20/20 en ligne. Vu dans le vrai jeu : la case de l'écran d'escarmouche, le message de début, le voile et la
minicarte, le lanceur, sa fiche et son bouton, les carrés de deux satellites, la barre de construction à douze
boutons en 1280 × 720 ; trois captures montrées au propriétaire (`travaux/brouillard/captures/`).
**Non vérifié** : `testerUltra` n'a pas été rejoué ; aucune partie jouée à la souris par un humain ; aucun essai
entre deux machines (le mode d'essai fait tourner hôte et invité dans la même page) ; la fluidité avec le voile sur
le portable cible ; les suites en ligne « avant » n'ont pas été relevées par l'auteur du lot (valeurs des notes de la
version 56) ; le brouillard avec le mode Surprises n'a pas d'essai propre.

### Lot « sauvegarde des parties » (2 décembre 2026, `?v=56`) : six emplacements, hors ligne et en ligne

Demande du propriétaire du 2 décembre 2026, mot pour mot : « Possible de prévoir une possibilité de sauvegarde des
parts, en escarmouche en ligne et hors lignes ? Au moins pour 6 parties ». Sept décisions lui ont été soumises avant
toute programmation ; il a répondu « Oui, tes choix » :

1. six emplacements rangés dans le navigateur, plus un fichier que l'on peut enregistrer et recharger ;
2. un septième emplacement « automatique », écrit toutes les 5 minutes ;
3. une sauvegarde est liée à sa version du jeu : après une mise à jour, elle s'affiche « ancienne version, non
   reprenable » (on peut encore la renommer, l'enregistrer dans un fichier ou la supprimer) ;
4. en ligne, seul l'hôte sauvegarde, et tous les joueurs en sont avertis par un message ;
5. reprise en ligne : l'hôte rouvre un salon (nouveau code), chacun reprend un camp ; carte, équipes, camps et
   réglages sont ceux de la sauvegarde ; une place de joueur restée vide est tenue par l'ordinateur ;
6. chaque emplacement montre : nom modifiable, date et heure, carte, durée de jeu, camps, hors ligne ou en ligne
   (pas d'image) ;
7. escarmouche seulement (ni campagnes, ni mode Surprises, ni démonstration).

La règle « aucun stockage navigateur » du projet RGPD ne concerne pas ce jeu, qui rangeait déjà ses préférences dans
le navigateur ; l'accord ci-dessus le couvre.

**Comment c'est fait.**

- `sauvegarde.js` (nouveau, chargé avant `jeu.js`) : objet global `Sauvegarde`.
  - *Codec* (`coder`, `decoder`) : l'état du moteur est un graphe d'objets qui se désignent les uns les autres (une
    unité désigne sa cible, son bâtiment, son nœud de minerai). Chaque objet est écrit une seule fois dans une
    table et désigné par son rang (`{"$":n}`) ; les tables du jeu (`UNITES`, `BATIMENTS`, `FACTIONS`, `POUVOIRS`,
    `DIFFICULTES`, `CYCLE_GALERIE`, `CARTE`) ne sont pas copiées mais désignées par leur chemin (`$c`) ; les nœuds
    de minerai par leur rang (`$a`) ; `NaN`, l'infini, `-0` et `undefined` par `$f` ; `Map`, `Set` et tableaux
    typés par `$m`, `$s`, `$t`. Une fonction ou une classe inconnue fait échouer l'écriture.
  - *Écriture* (`capturer`) : `ents`, `projectiles`, `effets`, `evenements`, `camps`, `temps`, `prochainId`,
    `population`, `RELATIONS`, `alliance`, `pouvoirsActifs`, `statsCamps`, `etatsIA`, `alertes`, `secoursT`,
    `secoursCamps`, `verifT`, `popMax`, `basesCarte`, `issuePartie`, `groupes`, les nœuds de minerai, la grille et
    la vue. Refusée (`empechement`) : hors partie, mission, démonstration, invité, mode Surprises, partie finie.
  - *Relecture* (`probleme`, `controler`, `restaurer`) : marque du jeu, format, version, carte, puis contrôle de
    l'état relu (types d'unités et de bâtiments connus, camps connus du jeu seulement, événements différés connus)
    avant de toucher au moteur. Une sauvegarde refusée ne change rien.
  - *Rangement* : IndexedDB (base `frontDeSel.sauvegardes`, clés `1` à `6` et `auto`) ; à défaut, `localStorage`
    (clé `frontDeSel.sauvegarde.<clé>`), dont la place est comptée. Une seule copie par emplacement.
  - *Interface* : écran « Parties sauvegardées » (menu d'accueil et écran d'escarmouche), bouton « Sauvegarder » en
    jeu (la fenêtre met la partie en pause), suppression et remplacement en deux clics.
- `jeu.js` : les six événements différés qui étaient des fonctions (frappe, essaim, marteau, impact d'un missile de
  galerie, rencontre réussie ou manquée d'un intercepteur) sont devenus des actions nommées (`ACTIONS_DIFFEREES`,
  `planifierAction`) : une fonction ne s'écrit pas dans un fichier. Mêmes calculs, même ordre, mêmes tirages. Le
  septième (destruction du vaisseau du mode Surprises) reste une fonction : ce mode n'est pas sauvegardé.
- La reprise recharge la page (`?carte=<carte>&reprise=<clé>`, et `&ligne=1` pour le salon), parce que le décor 3D
  n'est construit qu'une fois par chargement ; ces paramètres sont ensuite retirés de l'adresse.
- En ligne : `ouvrirSalonReprise`, `configSalonReprise` ; dans le salon de reprise, factions, équipes, difficulté et
  réglages sont figés ; l'hôte choisit seulement, pour chaque camp, « joueur » ou « ordinateur ». Un ami peut donc
  prendre un camp que l'ordinateur tenait, et inversement.

**Ce que « reprendre » garantit.** La partie repart du même état, à la même heure de jeu. La suite n'est pas
écrite d'avance : le hasard du jeu n'est pas sauvegardé (le navigateur ne le permet pas), une reprise ne rejoue donc
pas les mêmes combats au coup près. Dans les essais, où le hasard est fixé, la partie reprise et la partie d'origine
donnent la même empreinte à la même date.

**Vérifié le 2 décembre 2026, vu par l'auteur du lot (code final, `?v=56`, serveur d'essai sans cache).**

- Sans sauvegarde, rien ne change : les six références sont conformes sur pages neuves (`7d442efb`, `8677a6d5`,
  `4864d7fc`, `e9dcb24e`, `a83f12c2`, `7eed3271`) ; `testerGaleries` 75/75, `testerDefense` 84/84 (graine 7),
  `testerRegles` 28/28, `testerImmeubles` 47/47, `testerExtracteurs` 29/29, `testerConfort` 69/69 ; en ligne
  (mode `?echo`) : galeries 20/20, défense 21/21, grande carte 19/19, immeubles 17/17, règles 7/7, confort 12/12.
  (Ces suites ont été rejouées avant les dernières corrections de `sauvegarde.js` issues de la relecture ;
  `jeu.js` n'a plus changé ensuite. Après ces corrections, en `?v=56`, ont été rejoués : les deux premières
  références, `testerSauvegarde` sur les deux cartes, `testerSauvegardeEnLigne` à quatre camps, et à l'écran une
  reprise hors ligne et une reprise en ligne à deux onglets. Après le tout dernier contrôle ajouté (équipe et
  faction d'un camp de joueur) : `testerSauvegarde` sur les deux cartes et une reprise hors ligne par les boutons.)
- `testerSauvegarde()` (page `?verif`) : 33/33 à Port-Calmes, 34/34 sur la Couronne de Varenne. Il compte le codec
  (13 cas), les refus (version, format, autre jeu, carte, table tronquée, unité inconnue, événement inconnu, camp
  inventé, équipe inventée, faction non jouable, difficulté inconnue, empêchements) et des reprises : partie jouée jusqu'à T1, sauvegardée, poursuivie
  jusqu'à T2 ; puis relue et poursuivie jusqu'à T2 avec le même hasard : même photo d'état, même empreinte, et la
  sauvegarde refaite juste après la relecture est identique octet pour octet. Scénarios : duel Difficile ; Ultra
  contre Normale à pas irréguliers ; missile de galerie en vol (deux fois) ; pouvoir en cours ; quatre camps ; huit
  camps sur la Couronne. L'essai sait échouer : un point de vie retiré, les événements vidés, dix de réserves
  ajoutées ou le compteur d'identifiants décalé après la relecture donnent chacun un échec.
- `testerSauvegardeEnLigne()` (page `?echo&perte=0&verif`) : 13/13 à quatre camps et 13/13 à huit camps sur la
  Couronne. L'hôte sauvegarde, tout le monde quitte, l'hôte repart de la sauvegarde ; son état est identique avant
  le premier pas ; l'invité reçoit la partie, voit les mêmes entités et les mêmes réserves, et son ordre est exécuté.
- À l'écran, hors ligne : partie sauvegardée par les boutons, retour au menu, « Reprendre » : même heure de jeu,
  mêmes entités, mêmes réserves, mêmes points de vie, partie en pause avec son message. Renommer, supprimer (deux
  clics), enregistrer dans un fichier et le recharger dans un autre emplacement (copie identique), fichier étranger
  refusé. Sauvegarde d'une version précédente affichée « non reprenable ».
- Sauvegarde automatique : sur une page ordinaire, après 310 s de jeu simulées, l'emplacement « auto » a été écrit
  par le minuteur (« Automatique : Port-Calmes, 5 min 10 s »), puis repris par le bouton « Reprendre » : même
  heure de jeu, mêmes entités, mêmes réserves. (Le temps a été avancé par programme, pas attendu cinq minutes.)
- À l'écran, en ligne, deux onglets par le vrai serveur de salons : partie à trois camps (deux joueurs, un
  ordinateur) sauvegardée par l'hôte ; salon de reprise ; l'invité reprend son camp ; l'hôte repart à la même heure
  avec les mêmes entités et les mêmes réserves. Puis : l'invité prend le camp de l'ordinateur, et le camp de
  l'absent est tenu par l'ordinateur. Puis : sauvegarde en ligne reprise hors ligne, et sauvegarde hors ligne
  reprise en ligne. Le message « Partie sauvegardée par l'hôte » arrive chez l'invité pendant la pause.
- Relecture indépendante en lecture seule (un agent) : aucun état de partie oublié, aucun changement sans
  sauvegarde. Elle a trouvé, et le lot corrige : un fichier fourni par un tiers pouvait inventer un camp dont le nom
  finissait dans le panneau sans échappement (exécution de code) ; une difficulté inconnue acceptée ; une ancienne
  copie IndexedDB qui pouvait masquer la copie de secours ; un remplacement sans confirmation tant que la liste
  n'était pas lue ; le bouton visible en fin de partie.

**Non vérifié, à dire.**

- Le téléchargement réel d'un fichier et le choix d'un fichier dans la fenêtre du système : l'essai a intercepté le
  lien et fourni le fichier par programme, sans passer par les fenêtres du navigateur.
- Le rangement de secours (`localStorage`) et le cas d'un navigateur plein : lus, pas essayés.
- Une reprise avec trois joueurs humains ou plus, une reprise en ligne sur la grande carte par le vrai serveur, une
  très longue partie (les essais sauvegardent entre 5 secondes et 10 minutes de jeu).
- Les comparaisons à l'écran en ligne ont été lues une fraction de seconde après la reprise, pas à l'instant exact
  (l'égalité exacte est prouvée par les essais automatiques).
- Rien n'a été joué à la souris par un humain. Aucune sauvegarde ni reprise n'a été essayée sur le site publié.

**Limites connues.**

- Chaque publication du jeu rend les sauvegardes précédentes non reprenables (décision 3).
- Le mode Surprises, les campagnes et la démonstration ne se sauvegardent pas.
- Ne sont pas sauvegardés : les traces de brûlure et les décombres au sol, les groupes d'unités des invités.
- À la reprise en ligne, les effets visuels en cours (hors marqueurs au sol des frappes) et les propositions
  d'interception en attente ne sont pas renvoyés aux invités.
- Un fichier de sauvegarde n'est pas signé : un fichier reçu d'un tiers peut contenir une partie truquée (l'écran le
  dit). Il est contrôlé avant usage, mais ce contrôle n'a été relu que par l'auteur et un agent.
- La touche P reste active sous la fenêtre « Sauvegarder ».
- La liste des emplacements relit les sept sauvegardes en entier à chaque ouverture (quelques centaines de Ko au
  plus dans les essais ; 163 Ko pour huit camps).

**Choix faits sans le propriétaire, à valider.**

- Hors ligne, la partie reprise s'ouvre **en pause**, avec un message (« appuyez sur P pour continuer »). En ligne,
  elle repart tout de suite.
- La sauvegarde automatique compte 5 minutes **de jeu** (pas d'horloge) : rien ne s'écrit pendant une pause.
- Une sauvegarde hors ligne peut être reprise en ligne, et une sauvegarde en ligne reprise hors ligne (tous les
  autres camps sont alors tenus par l'ordinateur).
- Dans le salon de reprise, l'hôte peut donner à un ami un camp que l'ordinateur tenait.
- Ouvrir la fenêtre « Sauvegarder » met la partie en pause, pour tous les joueurs en ligne.
- Bouton « Parties sauvegardées » aussi sur l'écran d'accueil ; « Charger un fichier ici » seulement sur un
  emplacement vide ; avertissement sur les fichiers reçus d'un tiers ; nom par défaut « carte, durée ».
- Il faut au moins un autre joueur présent pour lancer une reprise en ligne (comme pour toute partie en ligne).

**Publication.** Le 2 décembre 2026, sur l'accord exprès du propriétaire (« Oui, publie »), après qu'il a reçu le
bilan (vu, non vu, choix faits sans lui) ; commits `5fba9ec` et `656ef19`. Vu après l'envoi : la page en ligne porte
22 balises `?v=56` et plus aucune `?v=55` ; la page, `jeu.js` et `sauvegarde.js` servis sont identiques aux fichiers
du dépôt ; la page en ligne s'ouvre sans erreur de console et montre l'écran « Parties sauvegardées ». Aucune partie
n'a été sauvegardée ni reprise sur le site lui-même. Chaque joueur doit recharger la page pour passer en version 56.

### Ordinateur Difficile et Ultra : tous les bâtiments, plus de demi-tour (27 novembre 2026, `?v=51`)

Demande du propriétaire (26 novembre 2026) : « À partir de difficile et ultra, il faut que l'ennemi utilise tous
les bâtiments (y compris galerie de tir et batterie de défense) et élabore de bonnes stratégies. Pas de bug style
l'ennemi attaque puis repart. » Publié avec la grande carte en ligne, dans la même version 51. **Objectifs
atteints en partie seulement** (voir « Non atteint »). Facile, Normale et les missions ne changent pas. Documents
de travail (non publiés) : `travaux/ia-ultra/MESURES-BATIMENTS.md`, `MESURES-RETRAITES.md`,
`DIAGNOSTIC-RETRAITES.md`, `EMPREINTES-FACILE-NORMALE.md`.

- **Méthode** : séries de parties d'ordinateurs à graine fixe, rejouées avant et après ; miroirs nouveau contre
  ancien (même graine, côtés échangés). Tout le nouveau code est derrière `lotIA(id)` et les réglages `LOT_IA`
  (`jeu.js`) ; l'interrupteur d'essai `lotAncien` rend l'ancien comportement à un camp (posé seulement par les
  outils chargés avec `?verif`). Il reste dans `jeu.js`, exprès, pour rejouer les miroirs.
- **Difficile, bâtiments** (`economieIA`, `defenseDueIA`, `zenithVoulueIA`) : son aéroport vide bloquait tout
  son plan (le prix d'un char restait gardé avant l'avion, jamais payé) : après 45 s d'attente ce prix n'est plus
  gardé ; épargne de 4 crédits par seconde pour le bâtiment suivant quand son armée vaut la plus forte armée
  adverse, jamais retenue quand il est en retard ; dépôt avancé pour Halden (deux reconstructions au plus) ;
  Batterie Parasol dès qu'une galerie adverse est terminée ; Batterie Zénith dès qu'un adversaire a une galerie.
- **Difficile, vagues** (`majIACamp`) : une vague au contact (1 100 px) n'est plus rappelée pour une menace
  mineure ni pour aider un allié ; elle garde son camp cible jusqu'à sa chute.
- **Ultra** (`attaquerUltra`, `forcesTeteUltra`, `combattreUltra`, `defendreUltra`, `replierBlessesUltra`,
  `productionUltra`) : plus de retraite pour la seule usure, forces jugées à la tête de l'assaut (hélicoptères
  compris) ; une unité libre proche rejoint l'assaut ; une unité au contact n'est plus renvoyée vers le centre de
  son groupe ; un assaut n'est abandonné que pour une menace d'au moins 300 qui dépasse ce qui reste à la base ;
  un blessé dont l'abri est à plus de 1 000 px recule 300 px derrière son groupe au lieu de rentrer (cause
  principale des assauts qui se vidaient sans aucune perte puis repartaient) ; la défense ne renvoie plus en
  avant une unité qui vient de reculer ; un assaut anéanti laisse une mémoire d'échec ; épargne de 4 crédits par
  seconde pour ses bâtiments après 600 s.
- **Mesures rapportées par les agents** (non rejouées par l'orchestrateur) :
  - aéroport de Difficile qui fait sortir des avions : Port-Calmes 5 sur 18 → 16 sur 22 (case cochée) et 2 sur
    12 → 7 sur 11 (décochée) ; Gorges 9 sur 27 → 17 sur 30 et 1 sur 9 → 6 sur 14 ;
  - Zénith bâtie par des ordinateurs pour la première fois (2 des 4 camps qui avaient vu une galerie adverse à
    Port-Calmes) ;
  - assauts mesurés sur la version 51 d'avant le lot, 320 parties (`mesureAssauts`) : Difficile 438 assauts,
    aucun repli ; Ultra 417 assauts, 90 replis dont 26 sans motif ;
  - replis d'Ultra, avant → final (assauts ; replis ; dont sans motif) : Port-Calmes 95 ; 23 ; 2 → 104 ; 14 ; 0 ;
    Gorges 95 ; 18 ; 11 → 83 ; 12 ; 1 ; grande carte (3 parties) 42 ; 14 ; 2 → 30 ; 10 ; 0 ;
  - va-et-vient de défense d'Ultra : 1 638 → 109 à Port-Calmes, 1 975 → 97 à Gorges (seconde passe) ;
  - miroirs nouveau contre ancien, sur 24 parties par case : Difficile 12,5 ; 11,5 ; 12 ; 12,5 ; Ultra 12 ; 13 ;
    13 ; 14 ;
  - Ultra contre Difficile : 80 → 80,5 sur 96 ; Difficile contre Normale : 72,5 → 69,5 sur 96 ;
  - nulles à 25 min, Ultra contre Difficile sur 32 parties : Port-Calmes 0 → 1, Gorges 1 → 3 ;
  - règle de mesure des replis (choisie par l'agent) : assaut = au moins 3 unités armées valant 400 à moins de
    500 px des bâtiments ennemis ; repli justifié si la défense vaut 1,3 fois l'attaque ou si le groupe a perdu
    la moitié de sa valeur.
- **Vu passer par l'orchestrateur**, code final, pages neuves : duel `7d442efb` inchangé ; quatre camps
  **`2f6c871f`** (avant : `69b4664e` ; cette partie contient Ultra et Difficile) ; partie Normale contre Facile
  `4864d7fc`, inchangée ; `testerDefense()` 84 sur 84 (un verdict ajouté) ; `avecGraine(7, () =>
  testerGaleries())` 72 sur 72 ; `testerExtracteurs()` 29 sur 29 ; `testerUltra()` 3 sur 3 à Port-Calmes ;
  `testerGrandeCarteEnLigne()` 19 sur 19, `testerGaleriesEnLigne()` 19 sur 19, `testerDefenseEnLigne()` 21 sur 21. Après la seconde passe (avant les corrections de
  relecture) : partie de 20 min à huit ordinateurs Difficile et Ultra, galeries cochées, pas irrégulier, sans
  erreur ni écart de réserves.
- **Relecture indépendante** (lecture seule, après la seconde passe) : rien de bloquant ; quatre défauts
  importants corrigés ensuite par l'agent (épargne de Difficile retenue sous attaque ; hélicoptères non comptés
  dans le jugement de retraite d'Ultra ; blessés reculés laissés seuls ; un verdict d'essai assoupli qui cachait
  une défaite, remis à l'origine une fois la cause corrigée). Ces corrections n'ont pas été relues par un tiers.
- **Non atteint** :
  - « tous les bâtiments » : tourelle et bunker restent rares ; la galerie de Halden (Aiguille) rare ; Ultra ne
    pose presque jamais de Parasol, de radar ni de Zénith ; aucune défense antimissile vue sur la grande carte ;
  - « de bonnes stratégies » : aucun gain de force prouvé ; l'ordinateur n'est ni nettement plus fort ni
    nettement plus faible (les écarts ci-dessus sont dans le bruit à ce nombre de parties) ;
  - (17 décembre 2026, phase B : les deux points qui suivaient ici, l'échec assumé de Gorges et les deux cas
    assouplis de `testerUltra`, sont réglés ; voir « Allers-retours d'Ultra corrigés » dans « Reste à faire, phase B ».)
  - le harcèlement d'Ultra (voulu) reste ce qu'un joueur voit le plus comme « attaque puis repart » ; à huit
    camps, Ultra change parfois d'objectif en route (décision laissée au propriétaire).
- **Non vérifié** : le jeu à la souris ; un joueur humain face à ces ordinateurs (toutes les mesures opposent des
  ordinateurs ; Difficile n'y fait aucun repli, la plainte du propriétaire vient peut-être d'une situation que
  ces parties ne reproduisent pas) ; les cartes autres que Port-Calmes, Gorges et la grande carte.
- **Choix faits sans le propriétaire, à valider** : les seuils de `LOT_IA` (45 s, 4 crédits par seconde,
  1 100 px, 300, 250 px, 600 s, 1 000 px et 300 px pour les blessés) ; dépôt avancé pour Halden seulement ;
  Zénith dès qu'une galerie adverse est vue, voulue pour toute la partie ; garder l'interrupteur d'essai dans le
  jeu ; publier malgré l'échec assumé d'un cas d'essai.

### Commandes

Souris pour sélectionner et ordonner, molette ou touches + et − (rangée
principale et pavé numérique), Page précédente et Page suivante pour le zoom.
La vue se déplace avec les flèches ou en amenant le curseur au bord de la
fenêtre ; clic droit sur un allié avec un réparateur sélectionné : le soigner.
Le bouton « Commandes » du jeu donne la liste complète.

## Multijoueur (13 novembre 2026, `?v=25` ; corrigé le 14 novembre 2026, `?v=26`, `?v=27`, `?v=28` : messages signés, puis `?v=29`, `?v=30`, `?v=31` et `?v=32` le 15 novembre, `?v=33` le 16)

Escarmouche en ligne de 2 à 4 joueurs humains, places restantes tenues par l'ordinateur ou fermées. Un
joueur **héberge** : son navigateur fait tourner la partie et fait autorité. Les autres **rejoignent** :
leur navigateur ne simule rien, il reçoit l'état 10 fois par seconde, lisse les mouvements et envoie les
ordres du joueur, que l'hôte vérifie avant de les appliquer. Conception et mesures détaillées :
`travaux/multijoueur/` (`INVENTAIRE-MOTEUR.md`, `ESSAIS-MQTT.md`, `INTERFACE-RESEAU.md`). Code :
`reseau.js` (transport, salon, codec) et `jeu.js`, sections « 11 ter » (instantanés, lissage, mode d'essai
`?echo`) et « 11 quater » (salon, partie en ligne, cas limites).

### Héberger
1. Escarmouche, choisir la carte, puis « Héberger une partie ».
2. Pseudonyme (16 caractères au plus, rien d'autre n'est demandé), difficulté des ordinateurs, camp et
   équipe de l'hôte, puis pour chaque autre place : joueur (en attente), ordinateur Halden, Karsk ou
   aléatoire, ou fermé, et son équipe. Les raccourcis d'équipes de l'escarmouche solo sont repris.
3. « Ouvrir le salon » : le code (6 signes, par exemple `K7M-4QX`) s'affiche en grand, avec le lien
   d'invitation à copier. Les arrivées, les camps choisis, l'état « prêt » et la latence de chacun se
   mettent à jour en direct ; « Retirer » expulse un joueur.
4. « Lancer la partie » s'active quand au moins un autre joueur est là et que tous sont prêts. Une place de
   joueur restée vide au lancement est fermée.

### Rejoindre
- Ouvrir le lien reçu (`…?salon=CODE&srv=h`) : l'écran « Rejoindre » s'ouvre avec le code ; ou bien
  Escarmouche, « Rejoindre une partie », et taper le code (tirets et minuscules acceptés).
- Si l'hôte joue une autre carte, la page se recharge d'elle-même sur cette carte et rejoint seule le salon.
- Depuis `?v=32`, quand le code est tapé à la main, l'adresse de la page reçoit `?salon=CODE` : recharger la page
  (F5) ramène seul dans le salon ou dans la partie, comme avec le lien.
- Choisir Halden ou Karsk, éventuellement une autre place libre, puis « Je suis prêt ». Les équipes sont
  fixées par l'hôte.
- Refus annoncés en clair : version du jeu différente, salon complet, partie déjà commencée, code inconnu,
  salon fermé, serveur injoignable, carte différente (empreinte de la grille), place libérée par l'hôte, et
  (depuis `?v=28`) navigateur sans les fonctions cryptographiques nécessaires (page ouverte hors https).
- Pendant la connexion, le bouton dit où l'on en est : « Connexion au serveur HiveMQ… », « Recherche du salon
  sur HiveMQ et Mosquitto… » (sans serveur indiqué, les deux sont essayés en même temps), « Nouvelle
  tentative… », serveur de secours, « Salon trouvé : en attente de la réponse de l'hôte… ». Un code inconnu a été
  annoncé en 6,6 s puis 7,9 s (deux essais ; 13 s avant le 14 novembre).
- Le pseudonyme tapé est proposé la fois suivante (gardé dans le navigateur, clé `frontDeSel.pseudo`).

### Reprendre son siège (14 novembre 2026)
- **Onglet rechargé, ou fermé puis lien rouvert** dans le même navigateur : le jeu rentre seul dans la partie en
  cours, au même camp, s'il revient **avant 2 minutes** (120 secondes depuis `?v=33`, 60 avant ; ensuite le camp est
  confié à l'ordinateur). Pour cela,
  le navigateur garde, pour chaque salon, un identifiant d'onglet et un « jeton » de siège (clé
  `frontDeSel.reseau.<CODE>`, avec la date). Cette mémoire est effacée à une fin de partie certaine (depuis
  `?v=29` : annoncée par l'hôte dans un message que lui seul peut signer pour ce joueur), quand le joueur quitte, après un refus définitif à l'arrivée (partie commencée, camp confié,
  joueur retiré, salon fermé ou inconnu…) et au bout de 3 heures. Depuis `?v=27`, une fin annoncée par le réseau
  sans être certaine (hôte parti, salon fermé, camp confié) la laisse en place : si l'annonce était fausse, le
  lien rouvert rend le siège ; si elle était vraie, il trouve le salon fermé et l'efface. Sans elle (autre
  navigateur, autre ordinateur, navigation privée fermée), le retour est impossible.
- **Deux onglets ouverts en même temps** sur le même lien : le second ne prend pas le siège du premier. Dans le
  salon, il prend une autre place ; en partie, il affiche « Cette partie est déjà ouverte dans un autre onglet de
  ce navigateur ». Depuis `?v=27`, l'onglet entré tient un **verrou du navigateur** (Web Locks) toute sa vie :
  même figé ou occupé, il garde son siège (avant, il devait répondre en 250 ms). Depuis `?v=28`, ce verrou est
  aussi rendu quand on quitte le salon par le bouton, quand le salon ou la partie se termine, et quand l'onglet
  entre dans un autre salon (avant, un autre onglet pouvait se croire doublon à tort). Si deux connexions tiennent
  quand même le même siège, l'hôte recale la numérotation des ordres de celle qui est en retard au lieu de jeter
  ses ordres en silence : les ordres qu'elle a envoyés pendant ce recalage sont perdus (« doublons jetés » visible
  au F8). Depuis `?v=28`, si les deux connexions n'ont pas la même horloge, les messages de celle qui est en
  retard sont jetés (limite L5 plus bas).
- **Retour au menu après une partie interrompue** (hôte parti, salon fermé) : depuis `?v=28`, la mémoire du siège
  est effacée, puisque le joueur a choisi de partir (avant, elle restait 3 heures).
- **Retour protégé** (`?v=29`) : pendant qu'un invité revient, il n'accepte plus que la réponse de l'hôte signée
  avec sa clé de siège, et liée à cette arrivée précise. Avant, quelqu'un qui écoutait le serveur (même sans le
  code) pouvait rejouer une ancienne réponse de l'hôte, ou un autre joueur pouvait en forger une : l'invité revenait
  avec une clé que l'hôte ne connaissait pas, ses ordres étaient sans effet et son camp passait à l'ordinateur sans
  qu'il le sache. Un « refus » qui ne porte que la signature commune du salon (qu'un autre joueur peut forger) n'est
  plus cru pendant un retour : l'invité attend la vraie réponse 8 s, puis affiche « L'hôte n'a pas confirmé votre
  retour : réessayez dans un instant » et garde sa place mémorisée.
- **Retour protégé dans le salon** (`?v=30`) : quand un invité a quitté le salon sans le dire (onglet fermé ou
  rechargé), l'hôte garde sa clé de siège et n'accepte plus son identifiant qu'avec elle. Avant, un autre joueur
  (qui a le code) pouvait prendre cet identifiant, s'asseoir à sa place sous un faux pseudonyme et l'empêcher de
  revenir pendant 3 heures. Depuis `?v=31`, l'hôte **n'oublie plus jamais** ces clés tant que le salon vit (avant,
  il n'en gardait que 32 : un autre joueur pouvait les faire oublier en entrant et sortant 32 fois, puis refaire
  le même vol). Si la table est pleine (4 096 entrées et sorties : salon attaqué), les nouveaux venus sont refusés
  (« salon complet ») ; un joueur qui revient avec sa place mémorisée entre toujours.
- Après un refus définitif, le lien ouvre l'écran « Rejoindre » avec un message clair et n'essaie plus seul.
- Si l'hôte est en pause (ou la partie finie) au moment du retour, le monde s'affiche quand même tout de suite.

### En partie
- Chacun tient son camp ; les ordinateurs complètent. Bandeau discret en haut : état de la connexion,
  latence, joueurs déconnectés ; F8 ajoute débit, aller-retour, instantanés et, s'il y en a, les messages jetés
  par la vérification des signatures.
- **Pause** : l'hôte seul (touche P, bouton, ou fenêtre Commandes) ; tous voient la pause. Depuis `?v=27`,
  chaque instantané porte l'état de pause de l'hôte et c'est lui qui fait foi chez l'invité (un faux message
  « pause » ne fige plus son affichage plus d'un dixième de seconde). Depuis `?v=28`, l'invité en pause montre
  exactement l'état où l'hôte s'est arrêté (avant, il restait figé un peu plus tôt, d'environ 0,1 s).
- **Ordre refusé** : un pouvoir sans assez de points ou en recharge, ou un ordre d'un camp éliminé, est refusé
  tout de suite chez l'invité, comme en solo (avant, il partait et rien ne se passait) ; si l'hôte le refuse quand
  même (état changé entre-temps), le motif s'affiche chez l'invité.
- **Invité parti** (onglet fermé, coupure) : annonce à tous environ 2,5 s après la coupure (une coupure plus
  brève n'est pas annoncée) ; son camp reste immobile ; s'il revient dans les 2 minutes (même onglet
  rechargé, ou lien rouvert dans le même navigateur : voir « Reprendre son siège »), il reprend son siège ;
  sinon son camp est confié à l'ordinateur, le bandeau des camps l'indique chez tous (« ordinateur (Alice
  parti) ») et un retour est refusé. **Délai porté de 60 à 120 secondes en `?v=33`** (décision du propriétaire, le
  16 novembre 2026) : le bandeau de l'hôte décompte « confié dans … s » à partir de 120. Si c'est la connexion de
  l'invité qui tombe sans qu'il ferme l'onglet, son jeu attend maintenant lui aussi 2 minutes le retour de la
  connexion et reprend seul (avant, il renonçait au bout d'une minute) ; passé ce délai, il affiche « Votre
  connexion au serveur est coupée depuis plus de deux minutes… ». Inchangé : si c'est l'hôte qui ne donne plus de
  nouvelles pendant une minute, la partie se termine pour tous (au pire 3 minutes chez un invité dont la connexion
  tombe et revient sans arrêt pendant ce temps).
- **Hôte parti** : la partie se termine pour tous (écran « Partie interrompue », retour au menu). Si l'hôte
  quitte par le bouton, l'annonce arrive en 3 s environ (vérification : l'invité attend que l'hôte se taise,
  `?v=27` ; elle était immédiate avant) ; s'il ferme brutalement l'onglet, les invités attendent 10 secondes
  son retour.
- **Fin** par équipe : une équipe gagne quand toutes les autres sont éliminées ; un joueur éliminé alors que
  son équipe tient encore reste spectateur. Chaque joueur a son écran de fin, avec la même durée partout et
  ses propres statistiques (unités produites, pertes, ennemis détruits) : l'hôte, qui seul les compte, les
  envoie à tous à la fin de la partie. Un joueur dont l'équipe a perdu avant la fin les voit apparaître à la
  fin de la partie. Depuis `?v=28`, chez un invité, l'écran de fin n'apparaît que sur la fin confirmée par
  l'hôte ou quand l'élimination est restée vraie pendant au moins une seconde de jeu reçue sans interruption ; un
  état reçu qui marquait un camp éliminé à tort est corrigé par le suivant. Depuis `?v=29`, l'hôte confirme la fin
  à chaque invité par un message signé avec sa clé de siège : l'écran de fin arrive donc presque aussitôt (en
  `?v=28`, environ 3 s après). Une fin annoncée sans ce message (qu'un autre joueur aurait pu forger, avec un faux
  état ne laissant qu'une équipe en vie) ne fait plus quitter la partie ni oublier le siège : elle n'est crue que si
  l'hôte se tait ensuite 3 s. La durée affichée reste la même des deux côtés. Depuis `?v=30`, « l'hôte se tait »
  tient aussi compte de ses réponses aux battements de l'invité (signées avec la clé de siège, qu'aucun autre joueur
  ne peut ni forger ni faire jeter), et une telle fin non certaine ne libère plus le siège chez l'hôte.
  **Depuis `?v=31`, chez un invité, l'écran de fin (VICTOIRE ou DÉFAITE) n'apparaît plus que sur la fin confirmée
  par l'hôte.** Une élimination lue dans les états reçus ne donne plus que l'état « spectateur » (message à l'écran),
  qui se défait de lui-même si les états suivants la démentent. Avant, une seconde de faux états, forgés par un
  autre joueur, affichait une DÉFAITE définitive, et le bouton « Retour au menu » faisait alors perdre sa place à la
  victime. Deux conséquences à connaître : (1) l'écran de fin d'un invité arrive un peu après celui de l'hôte :
  environ 3,5 s en `?v=31` (l'hôte annonçait la fin 3 s après le dernier état, et non « presque aussitôt » comme
  écrit plus haut pour `?v=29`), **environ 1,6 s depuis `?v=32`** (l'hôte l'annonce 1,5 s après ; mesuré : VICTOIRE
  chez l'hôte 0,6 s après la destruction, DÉFAITE chez l'invité 2,2 s après) ; depuis `?v=32` aussi, VICTOIRE ou
  DÉFAITE se lit dans l'équipe gagnante que l'hôte annonce, pas dans l'état affiché ; (2) dans une partie à 3 ou 4 équipes, un invité dont
  toute l'équipe est éliminée **reste spectateur jusqu'à la fin générale** (il peut regarder ou quitter), alors que
  l'hôte, lui, voit son écran de fin tout de suite.
- **Onglet caché** : la simulation de l'hôte et la réception des invités continuent par un minuteur de Web
  Worker (le navigateur fige l'affichage et ralentit les minuteries d'un onglet caché) ; le rendu est sauté.
  Le titre de l'onglet de l'hôte devient « partie hébergée en cours » et un message rappelle au retour que
  la fenêtre doit rester ouverte.
- Campagnes et mode Surprises : **solo seulement** (phrase d'explication sur l'écran du salon).
- Le jeu en solo ne charge ni la bibliothèque MQTT ni aucune connexion : `reseau.js` est inclus mais
  n'agit qu'au clic sur « Ouvrir le salon » ou « Rejoindre ».

### Serveurs
Serveurs MQTT publics et gratuits, par WebSocket sécurisé (`wss://`, seul possible depuis GitHub Pages) :
HiveMQ (`broker.hivemq.com:8884`) par défaut, Mosquitto (`test.mosquitto.org:8081`) en secours si HiveMQ
ne répond pas. Le lien d'invitation indique le serveur (`&srv=h` ou `&srv=m`). Pour en imposer un autre,
ajouter à l'adresse, chez l'hôte **et** dans le lien des invités : `&srv=m` (Mosquitto), `&srv=e` (EMQX,
plus limité en cadence) ou `&srv=wss://mon.serveur:port/chemin` (adresse complète, encodée). La liste
est dans `reseau.js` (`SERVEURS_MQTT`, `CHAINE_DEFAUT`).

### Limites, honnêtement
- **Serveurs publics sans aucune garantie** : disponibilité, lenteurs (connexions à HiveMQ de 6 à 7 s une
  fois sur deux le 13 novembre ; un échec de connexion observé pendant les essais), règles qui peuvent
  changer sans préavis.
- **Messages signés depuis `?v=28`, mais pas chiffrés.** Le serveur est public : n'importe qui peut lire tout le
  trafic et y publier. Pour cette raison, chaque message porte désormais une **signature** (un « sceau »), calculée
  avec une clé que seuls les joueurs qui ont le code du salon peuvent obtenir ; le code lui-même ne passe jamais sur
  le serveur. Puis chaque invité, en arrivant, convient avec l'hôte d'une **clé de siège** que personne d'autre ne
  connaît, pas même les autres joueurs : ses ordres, ses demandes et les messages privés de l'hôte vers lui sont
  signés avec elle. Un message sans signature valable, ou déjà vu (rejoué), est jeté sans rien changer (le F8 compte
  « messages jetés : … sans sceau valable, … rejoués »). Ce que cela apporte : **quelqu'un qui n'a pas le code ne
  peut plus rien changer**, ni chez l'hôte ni chez un invité (avant, il pouvait par exemple terminer la partie chez
  tous les invités en moins d'une seconde, ou y afficher une fausse défaite). Les limites qui restent sont dites
  plus bas (L1 à L6). Seul le pseudonyme circule : n'y mettre aucune donnée personnelle.
- **L1 — pas de chiffrement** : quiconque écoute le serveur lit les pseudonymes et tout l'état de la partie.
- **L2 — gêne passagère possible sans le code** : un inconnu peut noyer les sujets du salon de messages faux (jetés
  à faible coût), écraser la description du salon (l'hôte la republie dans la seconde, une arrivée reste possible
  en quelques secondes) ou republier un vieux message. Tant qu'il publie, cela gêne ; cela ne change rien à la partie.
  Depuis `?v=32`, l'annonce d'un salon dit sur quel serveur il vit, et un joueur ignore une annonce qui ne correspond
  pas au serveur où il la lit : avant, un inconnu pouvait recopier une seule fois l'annonce sur l'autre serveur public,
  et un joueur qui tapait le code à la main (le jeu cherche alors sur les deux serveurs) tombait une fois sur deux
  sur « L'hôte ne répond pas ». Le lien d'invitation, qui nomme le serveur, n'était pas touché. Gênes qui restent,
  sans effet sur la partie : le bandeau « hôte injoignable » peut clignoter chez un invité tant qu'un inconnu rejoue
  la dernière annonce de fermeture de l'hôte ; après la fermeture d'un salon, quelqu'un peut rejouer sa dernière
  annonce « ouvert », et un arrivant lit alors « L'hôte ne répond pas » au lieu de « salon fermé » ; un déluge de très
  gros messages faux coûterait du temps de calcul à un invité (6 ms par faux de 256 Ko, mesuré ; non essayé à travers
  les vrais serveurs, qui limitent sans doute ce débit).
- **L3 — un joueur invité (qui a le code) peut tricher contre les autres invités** : il peut forger ce que l'hôte
  diffuse à tous (description du salon, état de la partie, annonces), donc fausser ou figer un moment l'affichage des autres
  invités, ou intercepter l'arrivée d'un nouveau joueur. Il ne peut **pas** donner d'ordres à
  un autre camp, ni prendre ou libérer le siège d'un autre, ni rien changer chez l'hôte autrement que par ses propres
  ordres, vérifiés comme ceux de tout joueur (depuis `?v=29`, ni pendant le retour d'un autre joueur, ni par une
  fausse fin de partie : deux failles trouvées en `?v=28` et corrigées ; depuis `?v=30`, ni en datant ses faux
  messages dans le futur pour faire jeter les vrais pendant des heures, ni en prenant l'identifiant d'un joueur
  sorti du salon : deux failles trouvées en `?v=29` et corrigées). Ce qui reste : tant qu'il publie, il peut faire
  jeter les vrais états de la partie chez les autres invités (au plus 10 s après son dernier message), sans pouvoir
  leur faire quitter la partie tant que l'hôte leur répond. Pour limiter le dégât, depuis `?v=31`, un invité n'affiche
  son écran de fin que sur la fin confirmée par l'hôte (message que ce joueur malveillant ne peut pas forger) : de
  faux états peuvent au plus lui afficher un moment « vous êtes spectateur », ce qui se corrige seul (attention : un
  joueur qui y croit et clique lui-même « Quitter » puis confirme perd bien sa place) ; depuis `?v=32`, VICTOIRE ou
  DÉFAITE se lit dans l'équipe gagnante annoncée par l'hôte, et non dans l'état affiché. Il peut aussi fausser les
  statistiques de l'écran de fin des autres invités, et bloquer l'arrivée de nouveaux joueurs : en entrant et sortant
  sans arrêt pendant un quart d'heure (4 096 fois), il sature le salon, qui refuse alors tout nouveau venu jusqu'à sa
  fermeture (l'hôte n'en est pas averti ; les joueurs déjà venus reviennent toujours). Remède : ouvrir un nouveau
  salon, avec un nouveau code.
  **Ne partagez le code qu'avec des personnes de confiance.**
- **L4 — code devinable par la force** : quelqu'un d'équipé peut essayer tous les codes hors ligne (25 puissance 6
  possibilités, rendues lentes exprès). Ordre de grandeur estimé, **non mesuré** : des heures de carte graphique.
- **L5 — horloge du PC** : si l'horloge de l'ordinateur d'un invité recule entre deux chargements de la page, son
  retour dans la partie peut être refusé.
- **L6 — l'hôte fait autorité** : rien n'empêche un hôte de tricher (c'est son navigateur qui calcule la partie).
- **Ce qui est protégé** (14 novembre 2026). Tout ce qui arrive du réseau est contrôlé deux fois, par
  `reseau.js` (forme des messages) puis par `jeu.js` (sens : camps, factions, équipes, cartes, types d'unités
  connus, nombres bornés à la carte, couleurs des camps toujours locales, texte toujours affiché comme du
  texte). Un message forgé, quel qu'en soit l'auteur (inconnu, invité ou hôte), **ne peut pas** : exécuter du script dans la page, ouvrir une autre adresse (seules
  les cartes du jeu sont admises au rechargement), écrire dans le stockage du navigateur (seuls la mémoire du
  siège et le pseudonyme y sont écrits, par le jeu lui-même), faire planter la page, ni figer un invité
  durablement (un instantané à l'heure aberrante est écarté au bout de 3 instantanés, soit 0,3 s ; une
  description écrasée est republiée par l'hôte dans la seconde).
- **Un seul message ne termine plus une partie** (`?v=27`) : un faux « partie finie », « salon fermé », « camp
  confié » ou « retiré » est vérifié avant d'être cru (depuis `?v=29` : l'hôte me l'a-t-il confirmé par un message
  signé avec ma clé de siège ? sinon, se tait-il ou cesse-t-il de me répondre pendant 3 s ?) et ignoré si l'hôte continue de jouer ; un faux
  lancement publié avant le vrai n'est plus pris (l'invité démarre sur le message privé de l'hôte) ; un faux
  « pause » est démenti par l'instantané suivant ; un battement de cœur capté puis republié est refusé
  (compteur), donc un camp abandonné est bien confié à l'ordinateur. Prix : la fermeture par l'hôte met 3 s à
  arriver chez les invités. Limite : une annonce forgée qui tombe pendant un vrai silence de l'hôte de plus de
  3 s est crue.
- **Ce qui n'était pas protégé avant `?v=28`** (pour mémoire) : les messages n'étant pas signés, quelqu'un qui
  lisait le trafic voyait passer les jetons des sièges et pouvait se faire passer pour un joueur ou forger de
  faux états. Le jeton circule toujours en clair (L1), mais il ne suffit plus à rien : les ordres d'un siège ne
  sont acceptés que signés avec sa clé de siège, qui ne circule jamais.
- **Pare-feu** : un réseau d'entreprise ou d'école peut bloquer les WebSockets vers ces ports ; le message
  « Aucun serveur n'est joignable » s'affiche alors.
- **L'onglet de l'hôte doit rester ouvert** jusqu'à la fin : il porte la partie. Pas de migration d'hôte.
- **Jamais essayé entre deux réseaux ni deux ordinateurs** : tous les essais ont été faits avec plusieurs
  onglets d'un même navigateur, sur un même poste, à travers HiveMQ. Jamais joué à la souris en ligne.
- Latence : 60 à 100 ms d'aller-retour mesurés ce soir-là ; un ordre d'invité met donc au moins un
  aller-retour (plus le lissage de 0,15 s depuis le 14 novembre, 0,12 s avant) à se voir.
- Deux onglets d'un même navigateur dans un même salon : un onglet dupliqué ne vole pas le siège de
  l'autre, il prend une autre place (ou il est refusé).

### Vérifié le 13 novembre 2026 (onglets du navigateur intégré, serveur HiveMQ réel)
Panneau du navigateur caché pendant tous les essais : les onglets étaient donc « cachés » (affichage figé),
la partie a tourné par le minuteur du Worker. L'affichage normal (requestAnimationFrame) et le jeu à la
souris en ligne n'ont **pas** été observés.
- Salon : création en 0,6 s ; lien d'invitation qui ouvre l'écran « Rejoindre » avec le code ; arrivée en
  6,9 s (connexion à HiveMQ) ; choix du camp, « prêt », latence affichée chez l'hôte ; lancement.
- Partie à 3 camps (2 humains, 1 ordinateur) : ordres de l'invité acceptés par l'hôte (construction d'une
  caserne, production d'un ouvrier, d'un collecteur et de deux fantassins, ralliement, déplacement,
  attaque-déplacement) ; ordre sur une unité adverse refusé ; mêmes réserves et même nombre d'entités des
  deux côtés ; pause de l'hôte vue par l'invité (horloges figées), pause refusée à l'invité avec message.
- Rechargement de la page de l'invité en partie : retour au même siège ; coupure franche du transport
  (`couperTransport`) : reconnexion en 1,8 s, 3 événements rattrapés, 0 perdu, entités identiques.
- Fin de partie naturelle à 4 min 30 : « Victoire » chez l'hôte, « Défaite » chez l'invité, salon fermé.
- Partie à 3 humains : invité parti, annonce chez l'autre invité, camp confié à l'ordinateur après 61 s,
  retour ensuite refusé (« Votre camp a été confié à l'ordinateur ») ; puis « Quitter » chez l'hôte :
  l'autre invité voit « L'hôte a fermé la partie » en moins de 0,1 s.
- Refus : salon complet, version différente (24 contre 25), partie commencée, code inconnu (6,5 s),
  serveur inexistant ; messages malformés, au mauvais jeton, trop gros, en rafale (40 sur 60 refusés par
  l'invité lui-même) : rejetés sans erreur JavaScript.
- Carte de l'hôte différente (Gorges de Varsèche) : rechargement automatique de l'invité et retour dans le
  salon (au second essai : le premier a échoué sur la connexion à HiveMQ).
- Règle d'or : empreintes d'état identiques à la copie `travaux/reference-v24` (même hasard fixé) pour un
  duel de 600 s, une partie à 4 camps (Ultra, Difficile, Facile) et une partie en mode Surprises ;
  8 missions jouées par les robots sans erreur (`halden-3` non conclue en 1 800 s et `karsk-4` perdue par le
  robot, comme dans la référence) ; rien laissé dans `localStorage`.

### Vérifié le 14 novembre 2026 (`?v=26`, même poste, onglets cachés du navigateur intégré)
Mesures ponctuelles, une seule séance, d'autres programmes actifs sur le poste : les durées sont bruitées.
Panneau du navigateur caché : l'affichage normal et le jeu à la souris en ligne n'ont **toujours pas** été
observés ; **jamais essayé entre deux ordinateurs ni entre deux réseaux**.
- **Messages forgés**, dans la page réelle du jeu (écran du salon et partie en cours), par un intrus branché sur
  la boucle locale et par injection directe dans `jeu.js` (pour éprouver ses contrôles sans ceux de
  `reseau.js`) : description à index et pseudonyme piégés, couleur piégée dans le lancement, textes HTML dans
  les messages, coordonnées démesurées, faction ou carte « `constructor` », 10 000 unités, nombres non finis,
  types inconnus, identifiants hors bornes, ordres d'invité visant `__proto__` ou une unité adverse. Aucun
  script exécuté, aucune image injectée, aucune erreur JavaScript ; l'invité n'est pas resté figé (temps
  aberrant écarté, flux réel repris) ; siège d'un invité présent conservé malgré une présence vide et un faux
  « parti ». Essais de `reseau.js` (`essai-codec.html?essai=tout`) : 32 verdicts sur 32.
- **Partie entre deux onglets à travers HiveMQ** (3 minutes de jeu) : salon ouvert en 0,4 s, invité arrivé par
  le lien en 0,7 s ; ordres de l'invité appliqués (déplacement, production), sa demande de pause refusée ;
  pause de l'hôte ; **onglet de l'invité fermé pendant la pause, lien rouvert dans un nouvel onglet** : retour
  automatique dans la partie en 5 à 6 s, même camp, monde affiché tout de suite malgré la pause ; un second
  onglet ouvert pendant ce temps n'a pas pris le siège (« déjà ouverte dans un autre onglet ») ; reprise ;
  fin de partie : « Victoire » chez l'hôte, « Défaite » chez l'invité, **durée 03:00 des deux côtés**, et chez
  l'invité ses propres statistiques ; mémoire du siège effacée à la fin.
- **Cadence** (hôte mené par le minuteur du Worker, 20 s par mesure) : avant correction 7,6 instantanés par
  seconde (écart médian 140 ms, 160 prolongations de l'affichage) ; après, 10 par seconde (écart médian 97 à
  100 ms ; 58 puis 99 prolongations, écarts de 100 ou 150 ms) ; avec un retard d'affichage porté à 0,15 s,
  38 prolongations : retard fixé à 0,15 s. L'hôte à l'affichage normal n'a pas pu être mesuré.
- **Bandeau** : camp d'un invité parti confié à l'ordinateur affiché « ordinateur (… parti) » chez l'hôte
  (essai sur la boucle locale, délai raccourci à 8 s pour l'essai) et chez un invité (instantané marquant le
  camp comme ordinateur).
- **Règle d'or** : empreintes identiques à `travaux/reference-v24` (servie sur un autre port, même hasard
  fixé, pages neuves) pour un duel de 300 s (`7d442efb`), une partie à 4 camps Ultra/Difficile/Facile/Normale
  de 600 s (`58b863c6`) et une partie en mode Surprises (`de0bf6e9`), refaites après les dernières
  corrections ; 8 missions jouées par les robots avec les mêmes empreintes que la référence (`halden-3` et
  `halden-4` non conclues en 1 800 s dans les deux ; jouées avant les dernières retouches, qui ne touchent que
  le code en ligne) ; aucune bibliothèque MQTT chargée en solo.

### Vérifié le 14 novembre 2026, second tour (`?v=27`, mêmes conditions, durées bruitées)
- Boucle locale, intrus abonné à `fds/#` : faux `debut` publié avant le lancement (graine 666) → les deux invités
  démarrent sur la vraie (42) ; faux `fin` au numéro suivant → annonce démentie, partie continue, siège « là »,
  le vrai événement de même numéro livré en retard ; faux `ferme` à +20 → jeté par le rattrapage ; faux refus
  `confie` et `expulse` avec la preuve lue dans un battement → démentis ; deux connexions sur un même siège →
  1 doublon, 1 recalage, ordres suivants acceptés ; battements de B rejoués 16 s après son départ → 16 rejets
  `rejeu`, départ puis camp confié (délai raccourci à 8 s) ; vraie fin de l'hôte → vue en 3,1 s.
- Mode `?echo` (jeu réel) : faux `pause` → affichage non figé (horloge 3,9 → 15,0 s avec l'hôte), tampon 1 ou 2 ;
  vraie pause vue, reprise vue ; 200 instantanés injectés d'un coup → tampon 50 ; faux `fin` (équipe B) et faux
  refus `confie` → aucun écran de fin, siège « là ».
- Partie réelle entre deux onglets à travers HiveMQ : salon 1,4 s, arrivée 1,7 s, lancement par le message privé,
  2 ordres acceptés, pause vue ; troisième onglet sur le lien → « déjà ouverte dans un autre onglet » par le
  verrou (BroadcastChannel non utilisé) ; fin : « Victoire » / « Défaite », durée et statistiques identiques,
  mémoire du siège effacée. `essai-codec.html?essai=tout` : 32 verdicts sur 32.
- Règle d'or (référence v24 servie sur un autre port, pages neuves, même hasard) : duel difficile/normal 300 s
  graine 4242 `7d442efb` ; 4 camps Ultra/Difficile/Facile/Normale 600 s graine 99 `ab7323d2` ; missions
  `halden-1` (`6053f9be`, victoire à 549 s) et `karsk-4` (`b81d2921`, victoire à 409 s), sans erreur ni
  avertissement, identiques des deux côtés.

### Vérifié le 14 novembre 2026, troisième tour (`?v=28`, messages signés ; mêmes conditions, durées bruitées)
Onglets du navigateur intégré, cachés (la partie tourne par le minuteur du Worker), d'autres programmes actifs sur
le poste : durées ponctuelles. **Toujours jamais joué à la souris en ligne, jamais entre deux ordinateurs ni entre
deux réseaux.** La signature elle-même (`reseau.js`) a été éprouvée par `travaux/multijoueur/essai-codec.html`
(voir `INTERFACE-RESEAU.md`) ; ce qui suit porte sur le jeu.
- **Mode `?echo`, intrus sans le code branché sur le bus et abonné à tout** : faux « partie finie » (deux formes),
  faux état marquant le camp de l'invité éliminé et en pause, faux « pause », faux lancement privé (« debut ») et
  faux refus privé, plus des messages authentiques rejoués : 7 jetés « sans sceau valable », 11 jetés « rejoués » ;
  à l'écran de l'invité rien n'a changé pendant 4 s (pas d'écran de fin, camp non éliminé, pas de pause, horloge qui
  avance, 35 états appliqués), aucune erreur.
- **Même mode, faux état injecté directement dans `jeu.js`** (ce qu'un joueur qui a le code pourrait envoyer, L3) :
  camp marqué éliminé pendant un instant, puis rétabli par l'état suivant, aucun écran de fin ; contre-épreuve,
  vraie destruction des bâtiments de l'invité chez l'hôte : écran « Défaite » 1,1 s après l'élimination.
- **Pause** (`?echo`) : l'invité affiche l'instant exact où l'hôte s'est arrêté (41,85 s des deux côtés), puis
  reprend. **Ordre refusé** : pouvoir sans assez de points refusé tout de suite chez l'invité ; envoyé quand même
  à l'hôte, refusé par lui et motif affiché chez l'invité.
- **Partie réelle entre deux onglets à travers HiveMQ** (un peu plus de 3 minutes de jeu) : salon ouvert en 0,6 s ;
  invité par le lien d'invitation, arrivé en 6,4 s (connexion à HiveMQ lente, comme souvent) ; bouton « Quitter le
  salon » : verrou du navigateur rendu, mémoire du siège effacée ; retour dans le salon, prêt, lancement ; ordres
  de l'invité acceptés par l'hôte (déplacement, construction d'une caserne, production d'un sapeur, puis un second
  déplacement) ; pause de l'hôte vue au même instant chez l'invité, reprise vue ; **onglet de l'invité fermé, lien
  rouvert dans un nouvel onglet** : retour automatique au même camp en 5 s (moins de 25 s après la fermeture), hôte
  qui le voit « là » ; fin (bâtiments de l'invité détruits chez l'hôte) : « Victoire » chez l'hôte, « Défaite » chez
  l'invité, **durée 03:05 des deux côtés**, mémoire du siège effacée et verrou rendu chez l'invité ; 0 message jeté
  par le sceau chez l'invité ; **aucune erreur JavaScript** dans les deux onglets.
- **Hôte parti** (onglet de l'hôte fermé brutalement, autre partie) : « Partie interrompue » chez l'invité 10,5 s
  plus tard, mémoire du siège encore là, puis « Retour au menu » : mémoire effacée.
- **Règle d'or** (référence v24 servie sur un autre port, pages neuves, même hasard, même position dans la suite
  d'appels) : duel difficile/normale 300 s graine 4242 `7d442efb` ; 4 camps Ultra/Difficile/Facile/Normale 600 s
  graine 99 `58b863c6` ; missions `halden-1` (`6053f9be`, victoire à 549 s) et `karsk-4` (`b81d2921`, victoire à
  409 s), sans erreur ni avertissement, identiques des deux côtés ; refaites sur la version finale. En solo :
  aucune bibliothèque MQTT ni autre fichier téléchargé, mode réseau resté nul et minuteur du réseau jamais démarré
  (la création d'un Worker n'a pas été espionnée directement), rien laissé dans `localStorage`.
  Le mode Surprises n'a pas été rejoué dans ce tour.

### Vérifié le 14 novembre 2026, quatrième tour (`?v=29` : retour et fin protégés ; mêmes conditions, durées bruitées)
Même poste, onglets cachés, d'autres programmes actifs : durées ponctuelles. **Toujours jamais joué à la souris
en ligne, jamais entre deux ordinateurs ni entre deux réseaux.**
- `travaux/multijoueur/essai-codec.html` : nouvel essai (r) qui rejoue les quatre défauts sur la boucle locale
  (accueils captés rejoués pendant le retour par quelqu'un sans le code ; accueil forgé par un joueur qui a le code ;
  refus « camp confié » forgé pendant le retour ; faux état « une équipe en vie » suivi d'un faux « partie finie ») :
  12 verdicts sur 12. Dans chaque cas, l'invité garde sa clé de siège, reprend son siège et ses ordres sont acceptés,
  ou bien sa partie continue, sa mémoire est gardée et l'hôte ne voit aucun départ. Page entière : 74 verdicts sur
  74. Le verdict S1 (essai e1) échouait par intermittence dans la page entière, à cause d'une description de l'hôte
  retardée par le navigateur dans l'onglet caché ; l'essai attend maintenant qu'elle soit partie.
- Partie réelle entre deux onglets à travers HiveMQ, deux fois : salon ouvert en 7,8 s puis 9,3 s, invité par le
  lien en 0,8 s puis 9,3 s (lenteur de connexion à HiveMQ) ; ordres de déplacement de l'invité acceptés par l'hôte
  (unité arrivée au point visé) ; **onglet de l'invité fermé, lien rouvert dans un nouvel onglet** : retour
  automatique au même camp en 5,8 s puis 10,2 s, ordre suivant accepté, hôte qui le voit « là », camp non confié ;
  fin (camp de l'invité détruit chez l'hôte) : « Victoire » chez l'hôte, « Défaite » chez l'invité, même durée des
  deux côtés, fin confirmée chez l'invité par le message privé de l'hôte (relevé dans le code de l'invité : motif
  « fin », mémoire à effacer : oui), mémoire du siège effacée ; aucun message jeté par le sceau (hors l'effacement
  normal d'un message conservé), aucune erreur JavaScript.
- Règle d'or (référence v24 servie sur un autre port, pages neuves, même hasard, même position dans la suite
  d'appels) : duel difficile/normale 300 s graine 4242 `7d442efb` ; 4 camps Ultra/Difficile/Facile/Normale 600 s
  graine 99 (factions Halden, Karsk, Halden, Karsk ; équipes A à D) `d5a481f` ; missions `halden-1` (`6053f9be`,
  victoire à 549 s) et `karsk-4` (`b81d2921`, victoire à 409 s), identiques des deux côtés, sans erreur. En solo :
  bibliothèque MQTT non chargée, mode réseau nul. Le mode Surprises n'a pas été rejoué dans ce tour.

### Vérifié le 15 novembre 2026, cinquième tour (`?v=30` : compteurs datés dans le futur, identifiant d'un joueur sorti du salon ; mêmes conditions, durées bruitées)
Même poste, onglets cachés, d'autres programmes actifs : durées ponctuelles. **Toujours jamais joué à la souris
en ligne, jamais entre deux ordinateurs ni entre deux réseaux.**
- Scénarios des contrôles, rejoués sur la boucle locale par un script injecté dans `essai-codec.html` (pas ajouté
  à la page) : enveloppes de l'hôte forgées à + 24 h (`h/etat`, `h/vie`, `h/evt` « fin ») → jetées (`avance`, 3 sur 3),
  instantanés toujours appliqués, ni fin ni départ ; forgées à + 5 s (sous la borne) → vrais instantanés bloqués
  environ 5 s, « fin » démenti par les réponses aux battements (`finForgee` 1), ni fin ni départ ; enveloppes à
  + 24 h rejouées toutes les 100 ms pendant un retour → siège repris, 65 instantanés appliqués en 6,5 s ; fin non
  sûre (hôte réellement muet) → confirmée, mémoire gardée, aucun départ « volontaire » ; dans le salon, « la »
  forgé à la clé de salon pour l'identifiant d'un joueur sorti → jeté (sceau), le joueur revient avec sa clé et
  son pseudonyme. Contre-épreuve sur une copie de `reseau.js` où ces corrections sont retirées : les deux défauts se
  reproduisent (fin « fin » et départs « volontaire » ; siège pris par « Intrus », retour en `sansReponse`).
- `essai-codec.html` en entier : 72 sur 74. Les deux échecs sont des essais anciens dont la prémisse change avec ce
  tour : (r) « défaut 4 » attend que l'annonce forgée soit lue puis démentie, alors qu'elle est maintenant jetée
  avant d'être lue (compteur + 60 s, au-delà de la borne de 10 s) ; (e) « défaut 5 (contre-épreuve) » arrête les
  minuteries de l'hôte mais le laisse répondre aux battements, que l'invité compte désormais comme signe de vie.
  Le même essai avec un hôte qui ne répond plus du tout donne bien `hoteInjoignable`. Ces deux essais sont à adapter.
- Partie réelle à travers HiveMQ, deux onglets : salon ouvert en 1,0 s, invité entré en 1,2 s au camp I, prêt,
  lancement ; deux ordres acceptés (unité 11 au point visé des deux côtés) ; onglet de l'invité fermé, lien rouvert
  dans un onglet neuf : retour automatique au camp I en 3,2 s, même identifiant ; troisième ordre accepté (hôte :
  3 reçus, 3 acceptés, siège « la ») ; fin (camp I détruit chez l'hôte) : « Victoire » chez l'hôte, « Défaite » chez
  l'invité, même durée (100,854 s), fin par le chemin sûr (motif « fin », mémoire effacée) ; aucun rejet de sceau hors
  un effacement normal, aucune erreur.
- Règle d'or : mêmes quatre empreintes que le tour précédent, identiques à la référence v24 (`7d442efb`, `d5a481f`,
  `6053f9be` victoire à 549 s, `b81d2921` victoire à 409 s). Le mode Surprises n'a pas été rejoué.

### Vérifié le 15 novembre 2026, sixième tour (`?v=31` : écran de fin de l'invité, clés des joueurs partis ; mêmes conditions, durées bruitées)
Même poste, onglets cachés du navigateur intégré, quatre contrôles automatiques actifs en même temps (poste très
chargé : les durées sont ponctuelles et pessimistes). **Toujours jamais joué à la souris en ligne, jamais entre deux
ordinateurs ni entre deux réseaux.**
- Corrections de ce tour : voir « Reprendre son siège » (clés jamais oubliées) et « En partie », Fin (écran de fin
  de l'invité sur la seule fin confirmée). Petites corrections : le bouton « Retour » de l'écran « Rejoindre » ne
  retire plus de l'adresse que `salon` et `auto` (avant, il effaçait toute l'adresse : `?diff=`, `?qualite=`…) ; le
  message « Retour dans la partie… » ne reste plus affiché dans un salon dont la partie n'a pas commencé.
- `essai-codec.html` : les deux essais restés en échec au tour précédent sont adaptés ; nouvelle famille (i),
  `?essai=sixieme` : 40 entrées et sorties n'effacent pas la clé d'un joueur parti, un « la » forgé à la clé de
  salon ne prend pas son identifiant, il revient avec la même clé ; table pleine : nouveau venu refusé « plein »,
  retour du joueur accepté (3 verdicts sur 3). Le même scénario prenait le siège sous le pseudonyme « Intrus » en
  `?v=30` (reproduit par le contrôle du tour précédent).
- Partie réelle à travers HiveMQ, deux onglets, hôte contre invité : salon ouvert en 4,4 s, invité entré par le lien
  en 4,7 s (poste chargé), latence 64 ms ; trois ordres de l'invité acceptés (déplacement, production, construction
  d'une caserne), mêmes entités et mêmes réserves des deux côtés ; 480 états reçus, 480 appliqués, aucun trou ; pause
  de l'hôte vue chez l'invité au même temps de jeu (54,35 s), reprise ; fin (camp de l'invité détruit chez l'hôte) :
  VICTOIRE chez l'hôte 0,4 s après, DÉFAITE chez l'invité 3,5 s après, par la fin confirmée (message privé de l'hôte),
  même durée (01:28) et statistiques des deux côtés ; aucun message jeté par le sceau hors un effacement normal,
  aucune erreur ni avertissement JavaScript.
- Partie réelle à trois équipes (hôte, invité, un ordinateur ; chacun pour soi) : onglet de l'invité fermé, lien
  rouvert dans un onglet neuf : l'hôte voit le départ, puis le retour au même camp avec le même identifiant
  (52 s après la fermeture, dont environ 40 s de chargement de la page sur ce poste chargé : juste sous le délai de
  60 s) ; un ordre de l'invité revenu est accepté ; camp de l'invité détruit en premier : état « spectateur » 1,4 s
  après, **pas d'écran de fin**, la partie continue à s'afficher ; dernier camp adverse détruit : VICTOIRE chez l'hôte
  0,8 s après, DÉFAITE chez l'invité 3,9 s après (fin confirmée), mémoire du siège effacée ; aucune erreur.
- Règle d'or, pages neuves, premier appel : `7d442efb` (duel 300 s, graine 4242), `22f9e99a` (quatre camps 480 s,
  graine 12), `6053f9be` (halden-1, graine 5, victoire à 549 s) : identiques aux valeurs relevées sur la référence
  v24 aux tours précédents. Bibliothèque MQTT non chargée en solo.
- Contrôles indépendants (quatre agents en lecture seule, même soir). « Invité malveillant » : aucun moyen trouvé de
  prendre l'identifiant ou le siège d'un autre, ni d'empêcher son retour ; `essai-codec.html` complet : 77 verdicts sur
  77 ; constats mineurs, repris dans « Limites » (salon saturé, statistiques de fin faussées, faux état spectateur) ou
  corrigés en `?v=32` (issue lue dans l'annonce de l'hôte ; « Retour au menu » et « Quitter » gardent les paramètres de
  l'adresse). « Inconnu sans le code » : tout message forgé, tronqué, rejoué ou déplacé est jeté (265 faux sur 10
  sujets, aucun effet) ; 200 faux par seconde pendant 10 s ne ralentissent pas l'invité (10,0 états par seconde) ; un
  défaut important trouvé et corrigé en `?v=32` : l'annonce du salon recopiée sur l'autre serveur (voir L2).
- `?v=32`, essai `essai-codec.html?essai=septieme` (deux bus locaux d'adresses différentes) : annonce recopiée sur
  l'autre « serveur » → ignorée, salon déclaré introuvable là ; la même copie sous l'adresse de l'hôte est crue
  (contre-épreuve : le défaut d'avant) ; sur le serveur de l'hôte, l'arrivée réussit (3 verdicts sur 3). Non essayé
  entre les deux vrais serveurs publics.
- Contrôle indépendant « vraies parties entre onglets » (HiveMQ, `?v=31`, poste très chargé) : partie honnête à
  deux de bout en bout (lien d'invitation, 4 ordres de l'invité acceptés, pause vue au même temps de jeu, 5
  rechargements de l'onglet de l'invité, onglet fermé puis lien rouvert, 5 coupures de connexion de chaque côté
  réparées en 1,2 s, fin : VICTOIRE et DÉFAITE cohérentes, même durée 08:02, statistiques de chacun, mémoire du siège
  effacée), sans aucune erreur JavaScript. Ses constats : (1) le retour d'un invité prend surtout le temps de
  chargement de la page (20 à 40 s sur ce poste saturé par les essais, non mesuré sur un PC ordinaire) : sur un PC lent,
  le délai de 60 s peut être dépassé, voir « Choix faits sans le propriétaire » ; (2) corrigés en `?v=32` : au retour
  dans une partie en cours, le jeu n'attend plus 2 s les vignettes ; une coupure de 6 s de l'hôte n'annonce plus à tort
  le départ d'un invité ; l'hôte annonce la fin 1,5 s après le dernier état (3 s avant), pour que l'écran de fin des
  invités ne tarde plus ; (3) laissé tel quel : après une reconnexion, le F8 compte un « message rejoué » (c'est le
  serveur qui renvoie l'annonce du salon, pas une attaque).
- Version finale `?v=32`, poste au calme (15 novembre au soir et 16 novembre au matin), HiveMQ, deux onglets :
  entrée en **tapant le code** avec tiret et minuscules (recherche sur les deux serveurs : salon trouvé sur HiveMQ),
  l'adresse reçoit `?salon=` ; page rechargée dans le salon : retour seul à la même place, même identifiant ;
  « Quitter le salon » puis « Retour » : place libérée chez l'hôte, mémoire effacée, adresse rendue sans le salon,
  `?qualite=basse` gardé. Partie : onglet de l'invité fermé, lien rouvert dans un onglet neuf : départ vu par l'hôte
  2,7 s après, siège repris 15 s après la fermeture (dont 10 s de chargement de la page), sans l'attente des
  vignettes ; ordre de l'invité revenu accepté ; fin : VICTOIRE chez l'hôte 0,6 s après la destruction, DÉFAITE chez
  l'invité 2,2 s après, même durée (01:34), statistiques des deux côtés, mémoire du siège effacée ; « Retour au
  menu » : `?diff=facile` gardé chez l'hôte, salon et serveur retirés chez l'invité ; aucune erreur ni avertissement
  JavaScript. Boucle locale : coupure de 7 s de l'hôte (seuil de silence 5 s) : aucun départ annoncé, l'invité reste
  présent. `essai-codec.html` complet sur cette version : 80 verdicts sur 80. Règle d'or refaite sur cette version, pages
  neuves : `7d442efb`, `22f9e99a`, `6053f9be` (victoire à 549 s), identiques à la référence v24, aucune erreur en
  console. Petite curiosité relevée : après une reconnexion de l'hôte, son F8 peut compter un
  message « sans sceau valable » ; c'est la première présence de l'invité, gardée par le serveur et signée avec la clé
  commune, que l'hôte n'accepte plus pour un joueur assis (aucune attaque, aucun effet).
- Remarque de méthode : les pages d'essai effacent en fin d'essai les mémoires de siège créées pendant qu'elles
  tournent, sur la même adresse locale. Un essai de retour mené en même temps doit donc se faire sur une autre
  adresse (par exemple `127.0.0.1` au lieu de `localhost`), sinon la place mémorisée disparaît en cours de route.

### Vérifié le 16 novembre 2026, huitième tour (`?v=33` : délai de retour d'un joueur porté de 60 à 120 secondes)
Même poste, onglets cachés du navigateur intégré. **Toujours jamais joué à la souris en ligne, jamais entre deux
ordinateurs ni entre deux réseaux.**
- Ce qui change : voir « En partie », Invité parti. En plus du délai de l'hôte : l'invité dont la connexion tombe
  en partie attend lui aussi (125 s : les 120 s, plus les 5 s que l'hôte met à remarquer son silence) ; à sa
  reconnexion, l'hôte a au moins 15 s pour répondre avant d'être déclaré injoignable ; sans aucun vrai signe de l'hôte
  pendant 3 minutes, la partie de l'invité se termine quoi que fasse sa connexion ; le refus affiché à la réouverture
  d'un lien trop tardive dit maintenant « (absence de plus de 2 minutes) ».
- `essai-codec.html` complet : 82 verdicts sur 82, dont trois nouveaux ou refaits : invité coupé plus longtemps que
  l'ancien délai et moins que le nouveau (aucune fin, siège gardé, états repris) ; hôte réellement parti et connexion
  de l'invité qui clignote (fin au bout de la borne, 11,9 s pour 12 s avec les délais d'essai) ; coupure de 100 s aux
  délais réels (siège gardé, tous les événements rattrapés).
- Partie réelle à travers HiveMQ, deux onglets : coupure brève de la connexion de l'invité réparée en 1,2 s, sans
  fin ni annonce ; onglet de l'invité fermé : départ vu par l'hôte 2,8 s après, bandeau de l'hôte « confié dans
  91 s » à 30 s ; lien rouvert dans un onglet neuf : **siège repris 72 s après la fermeture** (refusé avant
  `?v=33`), même identifiant, ordre accepté ; fin : VICTOIRE et DÉFAITE, même durée (02:13) ; aucune erreur.
- Contrôles indépendants (deux agents en lecture seule), aucun défaut bloquant ni important. Vrais onglets, délais
  réels : retour à 76 s accepté ; absence de 150 s : camp confié à l'ordinateur 120,0 s après le départ, refus clair
  au retour, mémoire du siège effacée, aucune nouvelle tentative ; annonce « dans 2 minutes » et décompte du bandeau
  relevés mot pour mot. Boucle locale : retour rendu à 0,9 fois le délai, refusé à 1,1 fois ; salon : 60 s inchangé ;
  hôte muet, connexion bonne : fin à 60 s, inchangée. Leurs constats mineurs sont corrigés dans cette version (borne de
  3 minutes ci-dessus, texte du refus, essais renforcés).
- Règle d'or, pages neuves : `7d442efb`, `22f9e99a`, `6053f9be` (victoire à 549 s), identiques à la référence v24 ;
  aucune erreur en console.

## Essais et outils

- `?demo` : vitrine de toutes les unités et de tous les bâtiments. Dans la
  console : `demoVue('combat')`, `'aeroport'`, `'aliens'`, `'baseJ'`…
- `?mission=halden-1` … `karsk-4` : ouvre directement une mission.
- `?surprise=30` : escarmouche avec l'invasion à 30 secondes.
- `?carte=gorgesVarseche` (ou `deltaOmbrine`, `capMorvent`, `valBrunelles`,
  `portCalmes`) : ouvre l'escarmouche sur cette carte ; combinable avec
  `?surprise=30`.
- `?qualite=basse` (ou `moyenne`, `haute`) : impose une qualité graphique.
- `?verif` : charge `verif-missions-moteur.js` (robots de test, duels, parties
  simulées ; `duelIA`, `partieOrdinateurs` et `confierAOrdinateur` pour faire
  jouer le camp J par l'ordinateur à une difficulté donnée).
- `?diff=ultra` (ou `facile`, `normal`, `difficile`) : difficulté imposée.
- `?carte=<carte>&reprise=<1 à 6 ou auto>` : reprend la partie rangée dans cet emplacement (c'est l'adresse que
  l'écran « Parties sauvegardées » ouvre) ; `&ligne=1` ouvre le salon de reprise. Essais : `testerSauvegarde()`
  sur une page `?verif`, `testerSauvegardeEnLigne()` sur une page `?echo&perte=0&verif`.
- `verif-missions.html`, `verif-missions-karsk.html` : contrôle statique des
  fichiers de mission.
- `test-musique.html` : écoute des pistes une à une.

## Ce qui a été vérifié, et comment

Par des robots et par simulation accélérée dans le navigateur de l'outil de
développement, le 11 novembre 2026 :

- les 8 missions se gagnent et se perdent, sans erreur ;
- le cycle complet des trois avions (production, décollage, attaque, retour,
  réarmement) ;
- l'invasion jusqu'au bout, avec alliance et avec refus ; la cinématique,
  passée ou non ;
- les trois qualités graphiques et les quatre ambiances de lumière.

## Limites connues

- Connexion Internet nécessaire au démarrage.
- **Jamais joué à la souris par un humain.** L'équilibre vient de robots.
- **Musique jamais écoutée** : seuls les niveaux sonores ont été mesurés.
- La fluidité n'a pas été mesurée sur le portable cible. En qualité Élevée,
  la scène de combat dépasse un million de triangles.
- Équilibre de l'invasion : avec l'alliance, un robot gagne en 8 à 9 minutes
  dans les deux camps (une seule partie par camp). Seule la difficulté
  Normale a été réglée ; Facile et Difficile ont été baissées dans les mêmes
  proportions sans essai.
- À prix égal, les bazookas perdent encore contre les blindés légers (Lynx,
  Grêle) : ils servent surtout contre les chars et les bâtiments.
- Un camp (joueur compris) qui a un QG ou un dépôt mais plus aucun collecteur,
  ni en service ni en file, et moins de 400 en réserve, reçoit un revenu de
  secours de 7 par seconde (un collecteur en une minute environ) ; le joueur en
  est averti une fois. Escarmouche seulement : les missions n'en ont pas.
- Les cristaux des champs de minerai se détachent mal sur le sable à midi.
- L'ordinateur construit son aéroport mais se sert peu de ses avions : une à
  trois sorties par partie.
- `halden-2` et `karsk-3` restent courtes (4 à 5 minutes pour un robot).
- Pas de bruitages. (Brouillard de guerre : en option depuis la version 57 ; sauvegarde des parties : depuis
  la version 56.)
- Les unités peuvent se bousculer dans les passages étroits et sur les ponts.
- Outil de test seulement : lancer deux missions de suite sans recharger la
  page fausse la seconde.

## Choix faits sans le propriétaire, à valider

(**17 décembre 2026** : tous validés par le propriétaire, sauf ce que la phase B a changé ; voir « Reste à faire,
phase B ».)

- (`?v=42`, 20 novembre 2026, demande du propriétaire) **Difficulté réglable en cours de partie**, en escarmouche
  contre l'ordinateur seulement (ni mission, ni en ligne) : liste déroulante à côté du bouton Pause
  (`changerDifficulte`, `jeu.js`). Choix faits sans lui : le jeu n'a pas de menu Pause, la liste est donc dans la
  barre du haut ; un seul réglage pour tous les ordinateurs ; le vaisseau du mode Surprises garde la force fixée à
  son arrivée ; l'écran de fin ne dit pas que la difficulté a changé. Vérifié par appels directs (passage à Ultra
  puis à Facile, 2 minutes simulées sans erreur, refus en ligne, duel de référence `7d442efb` inchangé) ; jamais
  essayé à la souris, et l'allure de la liste n'a pas été vue à l'écran.
  **En ligne aussi, pour l'hôte seul (21 novembre 2026, décision du propriétaire : « fait le aussi pour le mode en
  ligne »)** : `difficulteReglable` l'accepte quand le monde chargé est celui de l'hôte ; la liste est absente chez
  l'invité ; aucun ordre réseau ne porte ce réglage (un invité ne peut pas le changer, `reseau.js` inchangé) ; le
  message « Difficulté : … » part à tous les joueurs (`notifier`) ; un camp d'invité confié ensuite à l'ordinateur
  prend la difficulté du moment. Vu passer en mode `?echo` à trois camps : refus côté invité, les trois ordinateurs
  passés de Normale à Ultra côté hôte, message reçu chez l'invité, camp confié en Ultra. Pas vu : la liste à l'écran
  d'un vrai hôte, ni un essai entre deux ordinateurs.
- (`?v=41`, 20 novembre 2026, demande du propriétaire) Bouclier du vaisseau-mère doublé (3 000 / 4 000 / 5 000).

- (`?v=40`, 20 novembre 2026, deux demandes du propriétaire) **Missiles des galeries à 1 200 de dégâts** : l'Aiguille
  passe de 600 à 1 200 ; le Brisant de 330 à 600 par missile, soit 1 200 pour la salve de deux (choix fait sans lui :
  « 1 200 sur la zone » compris comme le total de la salve ; à valider). Rien d'autre n'a été adapté, à sa demande :
  ni prix, ni durées, ni ordinateur. Conséquence connue : malgré les demi-dégâts sur les véhicules légers, un missile
  détruit maintenant un collecteur (520 PV). **Un seul réparateur à la fois par bâtiment** (`seulReparateur`, `jeu.js`) :
  ouvriers et réparateurs ; les autres attendent et prennent le relais. Cette règle vaut partout (missions et parties
  en ligne comprises) et change donc les parties de référence : duel `7d442efb` inchangé, quatre camps `d9afd39c`
  (avant : `8e338d28`). `testerGaleries()` 59 sur 59 (quatre essais adaptés aux nouveaux dégâts), `testerDefense()`
  47 sur 47 ; les missions n'ont pas été rejouées.

- (`?v=34`, galeries de tir) Noms « Galerie Aiguille » et « Terrier des Brisants » ; case décochée par défaut ;
  missiles payés en minerai et fabriqués d'avance (400 en 120 s pour Halden, 220 en 60 s pièce pour Karsk) au lieu
  des 60 s et 45 s de l'option C d'origine, jugée trop forte ; galerie jamais réparée ; demi-dégâts sur les
  véhicules légers ; aucun point de commandement pour ses destructions ; une galerie ne compte pas pour rester en
  vie (camp éliminé, galerie effondrée) ; fermée, elle reste visible (le jeu n'a pas de brouillard de guerre) ;
  « escarmouche seulement » compris comme : ni campagne, ni partie en ligne pour l'instant.
- (`?v=31`, `?v=32`) Chez un invité, l'écran de fin n'apparaît que sur la fin confirmée par l'hôte : il arrive
  environ 1,6 s après celui de l'hôte (l'attente de l'hôte avant l'annonce est passée de 3 s à 1,5 s en `?v=32`), et
  un invité dont toute l'équipe est éliminée dans une partie à 3 ou 4 équipes reste spectateur jusqu'à la fin
  générale.
- (`?v=32`) Après une partie en ligne, « Retour au menu » et « Quitter » gardent les paramètres de l'adresse
  (`?diff=`, `?qualite=`…) et n'en retirent que le salon (et le serveur venu avec un lien d'invitation). Quand un
  joueur tape le code à la main, l'adresse de sa page reçoit `?salon=CODE` : un rechargement (F5) le ramène alors
  seul dans le salon ou dans la partie.
- (`?v=33`) Le délai de retour d'un invité est passé de 60 à 120 secondes : **décidé par le propriétaire** le
  16 novembre 2026 (sur un PC lent, le chargement de la page pouvait prendre une bonne partie des 60 secondes).
  Choix d'accompagnement, à valider : l'invité dont la connexion tombe en partie attend lui aussi 120 secondes ;
  le délai laissé à l'hôte, lui, reste à 60 secondes (hôte muet une minute : fin de la partie pour tous).
- (`?v=31`) Le code du salon reste à 6 signes. Un code à 8 signes résisterait bien plus longtemps à la recherche
  par force (limite L4), au prix d'un code plus long à dicter (à décider).
- (`?v=31`) Les messages restent signés mais non chiffrés (limite L1) : les pseudonymes sont lisibles sur le
  serveur public. Les chiffrer est possible (à décider).
- (`?v=30`, revu en `?v=31`) Un invité qui revient sans obtenir de réponse de l'hôte garde sa place mémorisée et
  doit réessayer ; aucun bouton « entrer comme nouveau joueur » n'a été ajouté (proposé par le contrôle, à décider).
  Depuis `?v=31`, l'hôte ne perd plus la clé d'un joueur parti.
- (`?v=30`) « Retour au menu » sur l'écran de fin efface toujours la mémoire du siège, même après une fin non
  certaine : le joueur a choisi de partir (choix de `?v=28`, gardé).

- Les deux camps construisent les trois avions, aux couleurs de leur camp.
- La bombe du Rafale avait été affaiblie quand le Lynx était la parade
  antiaérienne de Halden ; le Rempart a pris ce rôle le 13 novembre 2026,
  sans que la bombe soit revue.
- Valeurs des hélicoptères, des réparateurs et de la batterie (tableau plus
  haut), réglées par duels de robots seulement.
- Une unité au repos sous le feu d'une défense de plus longue portée ne
  charge pas d'elle-même.
- Le vaisseau des envahisseurs est un dessin original.

## Pistes pour la suite (à décider)

1. Jouer de vraies parties et régler l'équilibre.
2. Multijoueur en ligne : fait (voir « Multijoueur »). Reste à faire : un vrai
   essai entre deux maisons, à la souris ; puis, au choix, messages chiffrés,
   code à 8 signes, protection des diffusions de l'hôte contre un invité
   malveillant (limite L3).
3. Copie locale de three.js, pour jouer hors ligne.
4. Bruitages.
5. Troisième camp jouable, le Réseau Mistral.
6. Brouillard de guerre : fait en option (version 57). Reste à décider : l'ordinateur dans le brouillard
   (interrupteur `BROUILLARD.iaAveugle`, éteint), le lanceur de satellites pour l'ordinateur, le filtrage par
   l'hôte en ligne.
7. Galeries de tir, suite : l'ordinateur qui en construit, s'en sert et riposte
   pendant la fenêtre d'ouverture ; les galeries dans les parties en ligne
   (instantanés, ordres validés par l'hôte, réglage du salon) ; réglage des
   chiffres par des parties ; puis, si souhaité, un lanceur destructible à part.

## Réglages de rendu du 13 novembre 2026

À la demande du propriétaire, après des captures d'essai (dossier
`captures/realisme`), quatre réglages légers ont été appliqués dans
`r3d-scene.js` et `r3d-post.js` :

- lumière plus contrastée et ombres de contact plus marquées, réglées par
  ambiance (tables de lumière de `r3d-scene.js`, anciennes valeurs gardées en
  commentaire) ;
- étalonnage plus photographique dans la passe finale (noirs, sable moins
  jaune, grain très léger en qualité Élevée) ;
- brume du lointain renforcée et teintée par le ciel ;
- ombres de nuages sur le terrain et les objets, absentes en qualité Basse.

Le sable est nettement moins jaune qu'avant : c'est un choix de goût, réglable
par la valeur `sable` de chaque ambiance. Non vérifié : la fluidité avant et
après, la qualité Basse à l'écran, les cinématiques. Pistes écartées pour
l'instant : végétation, flou de profondeur, caméra basse, sol plus détaillé.

## Fluidité (13 novembre 2026) : deux passes

Première passe (`?v=22` et `?v=23`) : à-coups supprimés (shaders compilés au chargement, interface
allégée) ; détail ci-dessous. Seconde passe (`?v=24`) : coût de chaque image (carte graphique
saturée) et derniers blocages ; détail dans « Seconde passe » plus bas. Ce qui suit, jusqu'à la
seconde passe, décrit l'état `?v=22` ; les points devenus faux sont signalés.

### Première passe (`?v=22`) : moteur et interface (`jeu.js`)

Le propriétaire signale « quelques lags » sur un portable à carte graphique
intégrée. La mesure « avant » montre que la simulation et l'IA comptent peu
(0,13 à 0,33 ms par pas) : les à-coups viennent de la compilation des
shaders en pleine partie, et le coût de chaque image vient de la carte
graphique (fichiers `r3d-*.js`, traités à part). Dans `jeu.js`, on a
fait ceci, sans toucher aux règles ni aux décisions des ordinateurs.

- **Préchauffage** : `R3D.prechauffer()` est appelé une fois pendant le
  chargement, après le choix de la qualité, puis à chaque changement de
  qualité au menu. S'il n'existe pas, rien ne se passe. Sa durée est lue dans
  `dureePrechauffage`.
- **Vignettes** (`R3D.Vignettes.suspendre`) — *remplacé en `?v=24`, voir
  plus bas* : leur production est suspendue dans trois cas. Pendant le chargement, jusqu'à 1,5 s après la première
  image. Pendant les cinématiques. Pendant les grosses batailles, à partir de
  `SEUIL_BATAILLE` = 40 projectiles et effets en cours ; elle reprend après
  3 s sous ce seuil.
- **Interface** : la barre du haut, le panneau et la barre de construction
  sont rafraîchis 10 fois par seconde, et aussi tout de suite après un clic
  ou une touche. Le DOM n'est modifié que si une valeur change
  (`ecrireTexte`). La minicarte est redessinée au plus 8 fois par seconde,
  et aussi à chaque image où la vue bouge.
- **Boucle** : un pas de simulation reste borné à 0,05 s, sans rattrapage.
  Quand l'onglet est caché puis revient, la première image repart d'un écart
  nul.
- **Allocations** : `projectiles`, `evenements`, `effets` et `ents` sont
  compactés sur place (`compacter`), dans le même ordre de traitement
  qu'avant. `separer` remplit en un seul passage trois tableaux réutilisés.
- **Ordinateurs** : une seule réflexion par pas. Ce garde-fou ne s'est jamais
  déclenché sur 4 800 pas mesurés à quatre camps : les décalages de départ
  suffisent déjà.
- **Réglages** : la case « Résolution adaptative » du menu (décochée par
  défaut depuis le 13 novembre, mémorisée) règle `R3D.adaptatif`. La case « Afficher les
  performances » de la fenêtre Commandes (mémorisée), ou la touche **F8**,
  affiche au-dessus de la minicarte : images par seconde, ms par image, appels
  de dessin, triangles et résolution. Ces chiffres viennent de `R3D.perf()`
  s'il existe, sinon de `renderer.info`.

Mesures (navigateur intégré, onglet en arrière-plan, carte graphique AMD
intégrée partagée avec d'autres essais) :

- **Décisions inchangées** : `avecGraine(7)` 240 s et `avecGraine(11)` 480 s,
  parties à quatre ordinateurs (Ultra, Ultra, Difficile, Ultra) avec
  `partieOrdinateurs`. L'empreinte (valeur d'armée, réserves, collecte,
  éliminations par camp) est identique avant et après.
- **Coût du moteur avant** : un pas coûte au plus 2,8 ms une fois le
  JavaScript optimisé. Une réflexion d'ordinateur coûte au plus 1,7 ms et une
  recherche de chemin au plus 1,4 ms. Les pics de 10 à 17 ms ne viennent
  qu'au premier lancement, tant que le code n'est pas encore optimisé. La
  recherche de chemin n'a donc pas été mise en file d'attente : cela aurait
  changé le comportement des unités pour un gain inférieur à 1 ms.
- **Interface** : comparaison alternée dans la même page, 3 × 120 images, à
  quatre camps avec le QG sélectionné. Mutations du DOM : 9 par image avant,
  0,02 à 0,03 après. Temps des trois fonctions d'interface : 0,30 à
  0,36 ms par image avant, 0,03 à 0,06 ms après. Minicarte : 120 dessins
  pour 120 images avant, 11 à 12 après, vue immobile.
- **Tri des unités dans `separer`** : 10 à 12 µs avant, 3,4 à 4,6 µs après,
  pour 54 unités.

Non mesuré ou pas encore effectif : le gain du préchauffage dépend de
`R3D.prechauffer`, absent des modules au moment de cet essai. Une escarmouche
de 3 minutes montrait encore une première image de 1 096 ms et des images de
109 à 276 ms. La fluidité ressentie sur le portable du propriétaire reste à
confirmer avec F8.

Entre-temps (`?v=23`), les modules de rendu ont reçu leur `prechauffer` :
plus aucun programme de shaders n'est compilé en pleine partie.

### Seconde passe (`?v=24`)

Constat de départ (mesures de l'agent de la première passe, requêtes de
temps GPU) : la carte graphique est saturée à chaque image ; en vue de base,
le shader du sol prend 15 à 20 ms sur 26 à 33 ms de travail GPU ; en Moyenne
et Élevée, avec une densité d'écran de 1,25, le jeu calculait 1707 × 960
pixels pour une fenêtre de 1366 × 768. Décisions : **Moyenne devient le
réglage fluide** (densité plafonnée à 1, sol allégé), **Élevée garde tout**,
**Basse reste le repli le plus léger**. Les fichiers `r3d-*.js` (sol,
densité, modèles, effets) ont été traités par d'autres agents, chacun dans
son fichier ; ce qui suit concerne `jeu.js`, `front-de-sel.html` et
`r3d-vignettes.js`.

- **Vignettes : plus aucune production en pleine partie.** Une vignette
  bloque la page de 40 à 344 ms. Elles sont toutes produites pendant le
  chargement, le menu et le briefing ; leurs shaders sont compilés d'un coup
  dès que le module est prêt (`compilerShaders`). En partie non mise en
  pause : rien, sauf les images manquantes de l'onglet de la barre de
  construction que le joueur vient d'ouvrir (`autoriserVignettesOnglet`),
  une au plus toutes les 3 s. En pause : production normale. Si la partie est
  lancée avant la fin (lien direct `?mission=…`), l'écran de lancement attend
  au plus 2 s de plus (`ATTENTE_VIGNETTES_MS`) ; les vignettes restantes
  gardent leur pictogramme jusqu'à une pause.
- **Lancement d'une partie** (« Lancer la partie », « Commencer », `?demo`) :
  le bouton affiche « Préparation des effets… », puis, au tour suivant, la
  partie est créée, puis `R3D.Unites.preparerCamps()` (modèles aux couleurs
  des camps réels) et `R3D.prechauffer()` sont appelés s'ils existent. La
  première image ne construit ni ne compile rien. Durées dans
  `mesuresLancement`.
- **Changement de qualité au menu** : « Préparation des effets… » s'affiche à
  côté de la liste, puis le travail est lancé au tour suivant.
- **Liste « Graphismes »** : chaque qualité dit en une ligne ce qu'elle
  apporte (Basse : la plus légère ; Moyenne : fluide, recommandée ; Élevée :
  image la plus fine, pour carte graphique puissante).
- **Résolution adaptative** : case gardée, décochée par défaut. Elle ne
  concerne plus que la qualité Élevée sur un écran dense (`r3d-scene.js` ne
  descend jamais sous la résolution native de la fenêtre) ; l'info-bulle le
  dit.
- **Recherche de chemin** (`trouverChemin`) réécrite sans changer son
  résultat : tas binaire dans un tableau typé, voisins en tableaux plats,
  tests de case et heuristique en ligne. Même ordre d'exploration, mêmes
  égalités, même plafond de 7 000 itérations.

Mesures de cette passe (navigateur intégré, onglet en arrière-plan, carte
graphique et processeur partagés avec d'autres agents : temps bruités) :

- **Pics de simulation.** Chronométrage par sous-fonction (`majUnite`,
  `majBatiment`, `majIA`, `trouverChemin`, `compacter`, `separer`,
  `majMission`) et taille du tas mémoire avant et après chaque pas.
  - Missions `karsk-3` et `karsk-4` (robots de `?verif`) : les pas les plus
    longs (13 à 20 ms) tombaient tous sur des rafales de 15 à 40 recherches
    de chemin dans un même pas (ordres donnés à un groupe ; appelant :
    `allerVers`), sans ramassage de mémoire. Ils se reproduisaient au même
    instant d'une partie à l'autre (t = 13,1 s : 17 recherches). C'est donc
    du code. Après la réécriture, sur `karsk-3` : 5,4 ms à t = 13,1 s et
    7,7 ms au pire (39 recherches, 7 ms) au lieu de 20 ms (40 recherches,
    18,6 ms). Rejeu des 19 rafales réelles de `karsk-4` (300 recherches),
    ancienne et nouvelle fonction en alternance dans la même page, 5 fois :
    1,8 à 2,9 ms contre 0,4 à 0,6 ms pour la pire rafale, 9,7 à 14,2 ms
    contre 2,5 à 3,3 ms au total. Chemins identiques : 720 trajets tirés au
    hasard et ces 300 recherches. Décisions identiques : partie à quatre
    ordinateurs `avecGraine(7)` de 240 s, même empreinte (camps, réserves,
    effectifs, valeur d'armée) avec l'ancienne et la nouvelle fonction.
  - Duel `avecGraine(7, duelIA('ultra', 'ultra', 'halden', 300))` : le seul
    pas au-dessus de 15 ms (22,7 ms, t = 68,8 s) contenait une libération de
    131 Mo du tas : un ramassage de mémoire. Rejoué avec la même graine, et
    avec un autre duel (graine 11, Karsk), aucun pas au-dessus de 2,9 ms. Le
    pic de 36 ms à t = 214 s signalé avant cette passe n'a pas été reproduit.
  - Premier pas d'une mission : 5,1 ms (code pas encore optimisé), puis
    1,5 et 0,9 ms. Un premier pas à 43 ms vu une fois sur `karsk-4` ne s'est
    pas reproduit.
- **Vignettes.** Shaders des vignettes : 19 à 20 programmes, compilés en
  1,6 à 3,4 s au chargement (53 modèles). Ensuite, aucun programme nouveau
  pendant les 20 vignettes suivantes ni en partie. Une vignette coûte 38 à
  224 ms dans ces conditions. Escarmouche de 3 minutes simulées, mission
  `karsk-1` lancée par lien direct, `?demo` et `?surprise=30` (invasion,
  cinématique, alliance) : aucune vignette produite en partie non mise en
  pause ; en pause, la production reprend. Onglet ouvert en partie : deux
  images produites à 4,5 s d'écart. Attente au lancement : 2,0 s au plus
  (2001 à 2027 ms mesurées).
- **Lancement.** `preparerCamps` 167 à 359 ms, `prechauffer` 91 à 230 ms ;
  aucun programme compilé pendant les images qui suivent (compteur
  `renderer.info.programs` inchangé).
- **Changement de qualité au menu** (Moyenne vers Élevée) : 550 ms de
  préchauffage, message affiché pendant ce temps.

Non mesuré : le temps GPU par image après les changements des autres
fichiers (voir leurs comptes rendus) ; la fluidité ressentie sur le portable
du propriétaire (touche F8) ; le coût des vignettes produites en pause sur ce
portable. Pendant les essais, `r3d-scene.js`, en cours de modification par un
autre agent, affichait l'avertissement « U_SOLEIL_SOL is not defined » au
préchauffage : à revérifier une fois ce fichier terminé.

## Collecteurs bloqués devant le dépôt (11 décembre 2026, v67, publié le 11 décembre 2026)

Le propriétaire signalait des collecteurs « qui restent immobiles » et « se bousculent ».

- **Sans intervention du joueur, aucun blocage** : 21 parties automatiques (7 cartes ; joueur passif, deux ordinateurs
  Difficile, deux ordinateurs Ultra ; 900 s).
- **Reproduit** avec des unités du joueur arrêtées sur le quai ou sur le passage (Port-Calmes, 240 s) : avec dix
  chars sur le trajet QG → champ, 100 de minerai livré au lieu de 1 850, deux collecteurs figés pleins pour toute la
  partie. Cause : au retour, le collecteur ne décharge qu'à 6 px de son quai, ou à 34 px du mur depuis 2,5 s ; les
  chars l'arrêtaient à 36-37 px, et il ne cherchait ni autre quai ni autre façon de décharger.
- **Correction** (`BLOCAGE_COLLECTE`, `majCollecteur`) : s'il ne se rapproche plus de son quai pendant 5 s alors
  qu'il est à moins de 48 px du mur du dépôt, il décharge sur place. Avec les mêmes dix chars : 1 300 livrés, aucun
  collecteur figé. *Choix fait sans le propriétaire, à valider* : 5 s et 48 px.
- **Pas corrigé** : les unités du joueur ne s'écartent toujours pas du passage d'un collecteur ; un collecteur
  bloqué loin du dépôt (en pleine route) n'est pas concerné par cette règle. Aucun cas de ce genre n'a été mesuré.
- **Essai** : section 6 de `testerCollecteurs` (14 / 14), avec la même scène sans la règle, qui doit montrer le
  défaut (mesuré : 850 livrés et un collecteur figé, contre 1 550 et aucun).
- **Parties de référence** : duel `e396da9d` inchangé ; n° 0 `e2edc1b6`, n° 1 `1538109b`, n° 3 `a717905d`
  inchangées. **Deux changent**, parce que la règle débloque aussi des collecteurs d'ordinateurs : n° 2 (galeries,
  graine 31) devient `b4db44b9` ; n° 4 (Couronne, huit camps) devient `2b52421f`. Vérifié : avec la règle
  neutralisée (`duree: Infinity`), la n° 4 redonne exactement `b1f94d92`. (Correction : la première version de cette
  note donnait `f9b37220` pour la n° 2 ; cette valeur avait été mesurée avec une portée d'essai de 80 px, abandonnée
  avant le commit. Toutes les valeurs ci-dessus ont été remesurées avec la portée finale de 48 px.)
- `testerSauvegarde` : 33 réussis. Les deux champs ajoutés à l'ordre de récolte (`bd`, `bt`) sont facultatifs : une
  sauvegarde plus ancienne se charge et les crée au premier pas.

## Karsk : deux missiles, deux cibles, une ouverture (11 décembre 2026, v67, publié le 11 décembre 2026)

Demande du propriétaire : « que le joueur puisse tirer ces missiles séparément ». Choix du propriétaire parmi trois
propositions : **« Deux cibles, une ouverture »** (une seule ouverture, 19,5 s de vulnérabilité, un point d'impact par
missile).

- **Ordre** : `tirGalerie {id, x, y, x2?, y2?}`. La seconde cible est facultative ; donnée, elle doit être deux nombres
  dans la carte, sinon l'ordre est refusé (code `coordonnees`) et rien n'est engagé. Ignorée pour un missile lourd et
  quand un seul missile part (un seul prêt, ou l'Aiguille de Halden, à un lanceur).
- **Moteur** : `g.cx2 / g.cy2` n'existent que pendant un cycle à deux cibles (effacés à la fermeture) ; le second
  départ les vise, avec la même dispersion qu'avant. Le souvenir d'une galerie (brouillard) n'en garde rien.
- **Souris** : avec deux missiles prêts et pas de lourd, le premier clic pose la cible du premier missile (cercle plein)
  et ne tire rien ; le second clic tire. **Second clic dans le rayon d'impact du premier : les deux missiles au même
  point**, comme avant. Clic droit ou Échap après le premier clic : tout est annulé, rien n'est tiré.
  *Écart avec ce qui avait été annoncé au propriétaire, à valider* : il était prévu « Échap = salve sur le premier
  point » ; Échap annule finalement, comme partout ailleurs dans le jeu, pour qu'aucune touche d'annulation ne tire un
  missile payé et irréversible. La salve sur un point se fait en cliquant deux fois au même endroit.
- **En ligne** : aucun changement de `reseau.js` : les champs simples d'un ordre passent déjà tels quels (16 au plus) ;
  vérifié par l'aller-retour `ordreVersReseau` / `ordreDepuisReseau`. **Non vérifié** : une vraie partie en ligne
  (`?echo`), ni l'affichage chez un invité.
- **Ordinateur** : inchangé (il tire toujours sa salve sur un seul point).
- **Sauvegarde** : la seconde cible d'un cycle en cours survit au chargement (essai : sauvegarde entre les deux
  départs, le second missile part bien vers le second point).
- **Essais** : `testerDeuxCibles` (nouveau, 18 / 18) ; deux mutations volontaires (le moteur ignore la seconde cible ;
  la visée ne fait plus de premier clic) font chacune échouer deux vérifications. `testerGaleries` 75 / 75,
  `testerCollecteurs` 14 / 14, `testerSauvegarde` 33. Parties de référence identiques à celles de la section
  précédente (duel `e396da9d`, n° 0 `e2edc1b6`, n° 1 `1538109b`, n° 2 `b4db44b9`, n° 3 `a717905d`) ; la n° 2 donne la
  même empreinte avec et sans ce changement.
- **Guide** : § 10, une phrase ajoutée (source et fichier publié), sans nouvelle capture d'écran.
- **Vu à l'écran** (navigateur intégré, `?verif`, partie Karsk à Port-Calmes) : après le premier clic, cercle plein
  sur la première cible, cercle en pointillés sous la souris, message « Cible du second missile ». Non vu : le tir
  lui-même à l'écran, ni l'écran 1280 × 720.

## Pouvoirs plus chers et plus lents (11 décembre 2026, v67, publié le 11 décembre 2026)

Demande du propriétaire : « les deux pouvoirs des deux camps demandent le double de point et on triple le temps
d'attente avant utilisation ». Compris comme : coût en points de commandement × 2 et recharge (temps entre deux
utilisations) × 3, pour les quatre pouvoirs. Il n'y a pas d'attente au début de la partie : un pouvoir est prêt dès
que le camp a assez de points (un point toutes les 45 s, plus les primes), ce qui n'a pas changé.

| Pouvoir | Avant | Maintenant |
|---|---|---|
| Frappe de précision (Halden) | 3 points · 35 s | 6 points · 105 s |
| Essaim (Halden, super-arme) | 10 points · 150 s | 20 points · 450 s |
| Renforts (Karsk) | 3 points · 45 s | 6 points · 135 s |
| Marteau (Karsk, super-arme) | 10 points · 150 s | 20 points · 450 s |

- **Code** : la seule table `POUVOIRS` (`jeu.js`). L'ordinateur lit ses coûts et recharges dans cette table : il
  s'adapte seul. Le jeu en ligne transmet les recharges en dixièmes de seconde sur 16 bits (450 s tient) ; la
  sauvegarde ne borne pas les recharges des pouvoirs. Démonstration (F8) : 30 points, assez pour la super-arme.
- **Guide** : tableau du § 9 mis à jour. Les captures d'écran montrent encore « 3 points » / « 10 points » sous les
  boutons du haut (captures de la v63, non refaites).
- **Essais modifiés à cause de ce changement** (à connaître) : l'empreinte attendue du duel de référence devient
  **`30e17252`** dans `testerSatellites` et `testerBatimentsIA` (mesuré : avec les anciennes valeurs remises dans la
  page, le même duel redonne exactement `e396da9d`) ; dans `testerGaleries`, la scène « riposte » donnait 3 et 10
  points (les anciens prix) : elle lit maintenant les prix dans `POUVOIRS` (même scène : « juste le prix »).
- **Résultats** (pages neuves, port 8768) : `testerSauvegarde` 33 ; `testerCollecteurs` 14 / 14 ; `testerDeuxCibles`
  18 / 18 ; `testerConfort` 69 / 69 ; `testerBrouillard` 61 / 61 ; `testerRelectureBrouillard` 21 / 21 ; `testerFusee`
  11 / 11 ; `testerSatellites` 29 / 29 (Port-Calmes et Couronne) ; `testerRegles` 28 / 28 (Couronne) ;
  `avecGraine(7, testerGaleries)` 75 / 75 ; `avecGraine(7, testerDefense)` 84 / 84 ; `testerBatimentsIA` 315 / 315
  (Port-Calmes), 314 / 314 (Couronne, Gorges).
- **Échecs constatés, qui existaient déjà** (rejoués avec les anciens prix remis dans la page, et aussi avec la règle
  des collecteurs bloqués neutralisée : mêmes résultats) : `testerGaleries('parties')` 10 / 15 et
  `testerDefense('parties')` 3 / 6 (galeries ou batteries pas bâties à temps, parties finies plus tôt) ;
  `testerUltra` Port-Calmes 2 / 3 et Gorges 3 / 4 (échecs déjà assumés plus haut). À Port-Calmes, le cas en échec
  change avec les nouveaux prix : « UH(I)-D g2 galeries » (un va-et-vient) au lieu de « UU H(J) g1 ».
- **Non remesuré** : les parties de référence n° 0 à 4 (elles changeront, l'ordinateur se servant des pouvoirs) ;
  l'équilibre des camps avec ces prix (aucune partie jouée par une personne).
