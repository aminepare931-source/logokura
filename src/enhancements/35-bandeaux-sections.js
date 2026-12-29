// Bandeaux photo en tête des sections de l'accueil (ventes flash, offres du jour, live, petits prix, boutiques, tendances, nouveautés).
// Visuels 3D de la pintade mascotte ; elle bouge doucement (voir 20-bandeaux-sections.css). Les visuels sont dans public/assets/sections/ ; le fond du bandeau reprend la couleur du studio de chaque photo.
{
const BD=[
 ["flash",".hp-fl",".hp-flh","#fb431c",1,"Ventes flash","Les plus grosses remises, pour quelques heures seulement"],
 ["offres",".amh",".amh-h","#fdc642",0,"Offres du jour","Chaque jour, de nouvelles bonnes affaires"],
 ["live",".xlhome",".xhhead","#0234c8",1,"Shopping en direct","Regardez, posez vos questions et achetez en direct"],
 ["petits",".hp-px",".hp-h","#fd9e9a",0,"Petits prix","Se faire plaisir sans casser sa tirelire"],
 ["boutiques",".hp-sh",".hp-h","#fecc3f",0,"Boutiques à la une","Les vendeurs de chez nous qui font la différence"],
 ["tendances","h2#tend",null,"#aa1cd5",1,"Tendances de la semaine","Ce que tout le monde s’arrache en ce moment"],
 ["nouveautes","h2",null,"#43d0d7",0,"Nouveautés","Fraîchement arrivés sur "+(typeof BRAND!="undefined"?BRAND:"Lôgôkura")]
];
const ban=([k,,,c,dk,t,s])=>'<div class="lkb'+(dk?' lkb-dk':'')+'" data-lkb="'+k+'" style="--lkb:'+c+'"><img src="/assets/sections/'+k+'.webp" alt="" width="1080" height="600" loading="lazy" decoding="async"><div class="lkb-t"><small>'+t+'</small><b>'+s+'</b></div></div>';
const put=()=>{const app=document.getElementById("app");if(!app)return;
 BD.forEach(d=>{const [k,sel,hd,,,t]=d;
  let el;if(k=="nouveautes")el=[...app.querySelectorAll(":scope>h2")].find(h=>/^Nouveautés/.test(h.textContent.trim()));else el=app.querySelector(sel);
  if(!el||el.hidden||app.querySelector('[data-lkb="'+k+'"]'))return;
  if(hd){const h=el.querySelector(":scope>"+hd);if(h)h.insertAdjacentHTML("afterend",ban(d));else el.insertAdjacentHTML("afterbegin",ban(d))}
  else el.insertAdjacentHTML("afterend",ban(d))})};
let lkq=0;const lkr=()=>{if(lkq)return;lkq=requestAnimationFrame(()=>{lkq=0;put()})};
const lkst=()=>{const app=document.getElementById("app");if(!app)return setTimeout(lkst,200);new MutationObserver(lkr).observe(app,{childList:true,subtree:true});put()};
lkst();
}
