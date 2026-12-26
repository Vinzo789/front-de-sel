/* Ordre and Command : IA RISE - (c) 2026 Vinzo789. Tous droits réservés. Reproduction, modification et redistribution interdites sans autorisation écrite. */
'use strict';
var CAMPAGNES={
halden:{
id:'halden',
nom:'Le contrat de Varenne',
faction:'halden',
intro:'Le gouvernement de Varenne, ruiné, a confié la sécurité de son eau au Groupe Halden. '+
'Le contrat est clair : tenir la côte. Le prix, lui, ne figure nulle part.',
},
karsk:{
id:'karsk',
nom:'La marche du Nord',
faction:'karsk',
intro:'Le Nord a soif. La République de Karsk a demandé, puis exigé. '+
'Le colonel Brannik a reçu l’ordre de prendre ce qu’on ne voulait pas partager.',
},
};
var MISSIONS_PAR_CAMPAGNE=4;
var MISSIONS={};
function enregistrerMission(m){
try{
if(!m||typeof m!=='object'){console.warn('[Missions] enregistrerMission : objet attendu.',m);return;}
if(!m.id||typeof m.id!=='string'){console.warn('[Missions] mission sans identifiant (id) : ignorée.',m);return;}
const manque=[];
for(const champ of['campagne','numero','titre','carte','joueur','adversaire','objectifs'])if(m[champ]==null)manque.push(champ);
if(manque.length)console.warn('[Mission '+m.id+'] champs manquants : '+manque.join(', ')+'.');
if(m.campagne&&!CAMPAGNES[m.campagne]&&m.campagne!=='test')console.warn('[Mission '+m.id+'] campagne inconnue : « '+m.campagne+' ».');
if(MISSIONS[m.id])console.warn('[Mission '+m.id+'] enregistrée deux fois : la seconde remplace la première.');
MISSIONS[m.id]=m;
}catch(err){
console.warn('[Missions] erreur à l’enregistrement :',err);
}
}
function missionsDeCampagne(idCampagne){
return Object.values(MISSIONS).filter(m=>m.campagne===idCampagne).sort((a,b)=>(a.numero||0)-(b.numero||0));
}
