# Ordre and Command : IA RISE

(Nom du jeu depuis le 20 novembre 2026 ; il s'appelait « Front de Sel », nom que gardent
l'adresse de la page, le dépôt et les fichiers.)

Jeu de stratégie en temps réel en 3D, jouable dans le navigateur, sans
installation. Univers original : en 2034, sur la côte de Varenne, le Groupe
Halden et la République de Karsk se disputent les usines de dessalement.

C'est un prototype de loisir.

## Jouer

Ouvrir la page du jeu (`index.html`). Une connexion Internet est nécessaire :
la bibliothèque 3D three.js est chargée au démarrage.

- Deux campagnes de quatre missions.
- Escarmouche contre un à trois ordinateurs, sur cinq cartes, avec des équipes
  libres et quatre niveaux de difficulté.
- Une grande carte à huit camps, « Couronne de Varenne » : huit bases en couronne
  autour d'une ville, jusqu'à sept ordinateurs. En ligne aussi : quatre joueurs au plus,
  des ordinateurs pour les autres camps.
  Dix extracteurs neutres s'y capturent : clic droit d'un ouvrier, dix secondes à côté ;
  chacun rapporte ensuite des réserves à son propriétaire.
  Les dix immeubles de la ville s'occupent : clic droit de l'infanterie de combat sur un immeuble vide
  (cinq fantassins au plus) ; ils tirent de l'intérieur sans rien risquer tant que l'immeuble tient. Détruit,
  il reste en ruine et ses occupants sortent blessés. Le bouton « Faire sortir » le rend neutre.
- Une grande carte à six camps, « Les Trois Rivières » (même taille que la Couronne) : six bases autour d'un lac,
  trois rivières qui coupent la carte en trois secteurs, onze ponts pour les franchir, des villages, un port et
  un phare. Douze pompes neutres à capturer comme les extracteurs (hors ligne seulement). Jusqu'à cinq
  ordinateurs ; en ligne, quatre joueurs au plus.
- Réglages de l'escarmouche : réserves de départ (de 0 à 2 500) et charge des
  collecteurs (50 ou 100 par voyage).
- Mode « Surprises », à cocher sur l'écran de l'escarmouche.
- « Galeries de tir », à cocher sur le même écran (et, en ligne, par l'hôte
  dans le salon) : un abri enterré d'où sortent des lanceurs de
  missiles. Fermé, il est intouchable ; on ne peut le détruire que pendant les
  19,5 secondes où il tire. Pour s'en défendre : la Batterie Parasol et ses
  radars de veille, qui tentent d'abattre les missiles en vol. La galerie peut
  aussi fabriquer un missile lourd, plus cher et plus lent, qui vole en haute
  altitude : seule la Batterie Zénith peut l'arrêter (15 % de chances sans
  radar, jusqu'à 75 % avec trois).
- « Brouillard de guerre », à cocher sur le même écran (et, en ligne, par l'hôte
  dans le salon) : on ne voit que les alentours de ses bâtiments et de ses
  unités, et de ceux de ses coéquipiers ; les bâtiments adverses déjà vus
  restent affichés tels qu'on les a vus. On ne bâtit que là où l'on voit.
  Avec cette option, le Lanceur de
  satellites (800 réserves, un par camp, après l'usine de blindés) lance
  jusqu'à deux satellites (800 chacun) : chacun montre un carré de la carte qui
  descend de haut en bas, puis recommence un peu plus à droite. On voit la
  fusée se construire sur le lanceur, puis décoller. Si le lanceur
  est détruit, ses satellites sont perdus. L'ordinateur, lui, voit toute la
  carte. En ligne, le brouillard est un simple masque à l'écran.
- Escarmouche en ligne, de 2 à 4 joueurs (voir plus bas).
- Sauvegarde des parties d'escarmouche, hors ligne et en ligne : six emplacements, plus une
  sauvegarde automatique toutes les 5 minutes de jeu (voir plus bas).

Groupes d'unités : sélectionner des unités, puis tenir 2 secondes une touche
du pavé numérique (0 à 9) pour enregistrer le groupe ; un appui court sur la
même touche le rappelle. Un clavier sans pavé numérique n'a pas de groupes.
Le pointeur devient un viseur rouge quand un clic droit donnerait l'ordre
d'attaquer.

Règles à connaître (escarmouche et jeu en ligne) : un camp qui perd tous ses
bâtiments est éliminé et ses unités sont détruites avec lui. Une unité en
déplacement qui se fait tirer dessus riposte en marchant si l'agresseur est à
sa portée, sans s'arrêter ni le poursuivre. Missiles des galeries : 1 700 de
dégâts (Halden), deux fois 900 (Karsk), 2 500 pour le missile lourd.

Le bouton « Commandes », en jeu, donne la liste des touches. La touche F11 du
navigateur passe en plein écran, ce qui rend le défilement à la souris plus
confortable.

## Sauvegarder et reprendre une partie

En escarmouche (pas dans les campagnes ni dans le mode « Surprises ») :

- **Sauvegarder** : bouton « Sauvegarder » en haut de l'écran pendant la partie. Choisir un des six
  emplacements, donner un nom si l'on veut. Le jeu écrit aussi, tout seul, une sauvegarde
  « automatique » toutes les 5 minutes de jeu.
- **Reprendre** : « Parties sauvegardées », sur l'écran d'accueil ou sur l'écran d'escarmouche, puis
  « Reprendre ». La partie repart en pause, au même point ; la touche P la relance.
- **En ligne** : seul l'hôte sauvegarde (les autres joueurs en sont avertis). Pour reprendre, l'hôte
  choisit « Reprendre en ligne » : un nouveau salon s'ouvre, avec un nouveau code à donner aux amis ;
  chacun reprend son camp. Le camp d'un absent est tenu par l'ordinateur.
- Les sauvegardes sont rangées dans le navigateur, sur l'ordinateur où l'on joue. « Enregistrer dans un
  fichier » en fait une copie à garder ailleurs ou à porter sur un autre ordinateur (« Charger un
  fichier ici », sur un emplacement vide). N'ouvrez que des fichiers venant de personnes de confiance.
- Une sauvegarde ne se reprend qu'avec la version du jeu qui l'a écrite : après une mise à jour du jeu,
  les anciennes s'affichent « non reprenables ».
- La partie reprend dans le même état, mais la suite n'est pas rejouée à l'identique : le hasard des
  combats est neuf.

## Jouer à plusieurs en ligne

Un joueur héberge la partie, les autres le rejoignent. Rien à installer, aucun
compte : seul un pseudonyme est demandé.

- **Héberger** : « Escarmouche », choisir la carte, puis « Héberger une
  partie » et « Ouvrir le salon ». Un code de 6 signes s'affiche, avec un lien
  d'invitation à envoyer aux amis. Quand tout le monde est prêt, « Lancer la
  partie ». L'onglet de l'hôte doit rester ouvert jusqu'à la fin : c'est lui
  qui fait tourner la partie.
- **Rejoindre** : ouvrir le lien reçu, ou « Escarmouche », « Rejoindre une
  partie », et taper le code. Choisir son camp, puis « Je suis prêt ».

À savoir :

- La partie passe par un serveur de messages public et gratuit, sans garantie
  de disponibilité.
- Les messages sont signés (personne ne peut les falsifier sans le code du
  salon) mais pas chiffrés : ne mettez aucune donnée personnelle dans le
  pseudonyme, et ne donnez le code qu'à des personnes de confiance.
- Un joueur qui ferme son onglet par erreur, ou dont la connexion tombe, retrouve
  sa place s'il revient en moins de 2 minutes (en rouvrant le lien dans le même
  navigateur) ; ensuite, l'ordinateur prend son camp. Si l'hôte part, la partie
  s'arrête pour tous.
- Les galeries de tir et la défense antimissile se jouent en ligne si l'hôte
  coche « Galeries de tir » dans le salon, avant de lancer la partie.
- L'hôte peut changer la difficulté des ordinateurs en cours de partie (liste
  à côté du bouton Pause) ; tous les joueurs en sont prévenus.
- L'hôte règle aussi, dans le salon, les réserves de départ (de 0 à 2 500) et
  la charge des collecteurs (50 ou 100 par voyage). Les invités voient ces
  réglages dans le salon avant de se dire prêts. À 100, le revenu de tous les
  camps double et les parties sont nettement plus courtes.
- Les campagnes et le mode « Surprises » restent en solo.

Le détail, les limites connues et ce qui a été vérifié sont dans
`NOTES-CONCEPTION.md`, section « Multijoueur ».

## Pour aller plus loin

`NOTES-CONCEPTION.md` décrit l'organisation des fichiers, le contenu du jeu,
les outils de test et les limites connues.
