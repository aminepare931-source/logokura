// La pintade, mascotte de Lôgôkura, animée : à côté du logo, devant les titres des sections de l'accueil, et en assistant (bouton flottant).
// Images détourées dans public/assets/mascotte/ ; les animations sont dans public/css/enhancements/21-mascotte.css.
{
const PM=s=>"/assets/mascotte/pintade-"+s+".webp";
const pmImg=(s,c)=>'<img src="'+PM(s)+'" alt="" class="'+c+'" width="'+s+'" height="'+Math.round(s*1.31)+'" decoding="async">';
// 1. À côté du logo
const pmLogo=()=>{const l=$q("logo");if(!l||document.querySelector(".lkm-hd"))return;const box=l.parentElement;if(box)box.insertAdjacentHTML("afterend",'<span class="lkm-hd" aria-hidden="true">'+pmImg(96,"")+"</span>")};
// 2. Devant les titres des sections de l'accueil
const pmTitres=()=>{if((S.view||"home")!="home")return;app.querySelectorAll("h2:not([data-lkm])").forEach((h,i)=>{if(h.closest("footer,.footer,.site-footer,.lk-footer,.lkb,dialog,.lkm-as"))return;h.dataset.lkm=1;const t='<span class="lkm-t lkm-p'+(i%4)+'" aria-hidden="true">'+pmImg(96,"")+"</span>";
  // Le titre peut être une ligne flex (titre + « Tout voir ») : la pintade reste collée au texte du titre.
  const tn=[...h.childNodes].find(n=>n.nodeType==3&&n.textContent.trim());
  if(tn){const w=document.createElement("span");w.className="lkm-w";h.insertBefore(w,tn);w.insertAdjacentHTML("afterbegin",t);w.appendChild(tn)}else h.insertAdjacentHTML("afterbegin",t)})};
// 3. L'assistant
const pmRep={
 acheter:"Tape ce que tu cherches dans la barre de recherche, ouvre l’article, puis « Ajouter au panier ». Tu paies à la livraison ou par Mobile Money, selon le vendeur.",
 vendre:"Clique sur « Publier une annonce », ajoute des photos, un prix et ta ville. Ton annonce est en ligne tout de suite.",
 livraison:"Le vendeur te contacte pour fixer la livraison. Vérifie toujours l’article avant de payer en main propre."};
const pmAs=()=>{if(document.querySelector(".lkm-as"))return;
 document.body.insertAdjacentHTML("beforeend",'<div class="lkm-as"><div class="lkm-bulle" id="lkmb" hidden role="dialog" aria-label="Assistant Lôgôkura">'
 +'<button type="button" class="lkm-x" data-lkm="x" aria-label="Fermer">×</button>'
 +'<p class="lkm-msg" id="lkmm">Salut ! Je suis la pintade de Lôgôkura. Comment je peux t’aider ?</p>'
 +'<div class="lkm-ch"><button type="button" data-lkm="acheter">Comment acheter ?</button><button type="button" data-lkm="vendre">Comment vendre ?</button><button type="button" data-lkm="livraison">La livraison</button><button type="button" data-lkm="aide">Centre d’aide</button><button type="button" data-lkm="support">Contacter le support</button></div></div>'
 +'<button type="button" class="lkm-btn" data-lkm="open" aria-label="Ouvrir l’assistant" aria-expanded="false">'+pmImg(192,"")+'</button></div>');
 const w=document.querySelector(".lkm-as"),b=$q("lkmb"),m=$q("lkmm"),btn=w.querySelector(".lkm-btn");
 const tog=o=>{b.hidden=!o;btn.setAttribute("aria-expanded",o);w.classList.toggle("lkm-on",o)};
 w.addEventListener("click",e=>{const t=e.target.closest("[data-lkm]");if(!t)return;const k=t.dataset.lkm;
  if(k=="open")tog(b.hidden);else if(k=="x")tog(false);
  else if(pmRep[k]){m.textContent=pmRep[k];if(k=="vendre"){const p=$q("pub");if(p)setTimeout(()=>p.click(),900)}}
  else if(k=="aide"){tog(false);HD.showModal()}else if(k=="support"){tog(false);supportGo()}})};
let pmq=0;const pmRun=()=>{if(pmq)return;pmq=requestAnimationFrame(()=>{pmq=0;try{pmLogo();pmTitres()}catch(e){}})};
const pmSt=()=>{if(!document.body)return setTimeout(pmSt,200);new MutationObserver(pmRun).observe(app,{childList:true,subtree:true});pmRun()};
pmSt();
}
