// Connexion et inscription façon grandes plateformes (Jumia, Amazon, AliExpress) — décembre 2026.
// • Page dédiée plein écran : plus d'en-tête ni de barre du bas, juste le logo, un retour et l'aide.
// • Connexion en deux temps : on saisit d'abord son e-mail ou son téléphone, puis le mot de passe.
//   Si aucun compte n'existe pour cet identifiant (ni sur l'appareil, ni en ligne), on passe directement
//   à l'inscription, identifiant déjà rempli. Un compte en ligne trouvé sur un autre appareil affiche
//   l'écran mot de passe.
// • Inscription sur une seule page (profil, rôle acheteur/vendeur, mot de passe). L'e-mail suffit : le téléphone est facultatif.
// • Connexion / inscription avec Google (bouton officiel) : voir 37-google.js, actif si NEXT_PUBLIC_GOOGLE_CLIENT_ID est configuré.
// • Sur PC, un panneau illustré à gauche rappelle les avantages ; sur mobile, formulaire seul.
// Les contrôles de sécurité (force du mot de passe, anti-robot, blocage après échecs) restent ceux de 04-auth-security.js.
{
const AV=["connexion","inscription","oubli"];
const CCL=(()=>{const a=Object.values(window.MBF_PAYS).map(p=>[p.cc,p.f]),c=window.PAYS.cc;return a.filter(x=>x[0]==c).concat(a.filter(x=>x[0]!=c))})();
const AX=()=>S.ax=S.ax||{step:1,id:""};
const logo=()=>{const l=$q("logo");return l&&l.innerHTML.trim()?l.innerHTML:esc(BR)};
const ccSel=hide=>'<select id="cc" class="axcc" aria-label="Indicatif"'+(hide?" hidden":"")+'>'+CCL.map(([c,f])=>'<option value="'+c+'">'+f+' '+c+'</option>').join("")+'</select>';
// même calcul de clé que l'app d'origine (14-account-and-auth.js)
const keyOf=v=>{v=(v||"").trim().toLowerCase();return v.includes("@")?v:((document.getElementById("cc")||{}).value||"")+v.replace(/\D/g,"")};
const idErr=x=>{x=(x||"").trim();if(!x)return"Entrez votre e-mail ou votre numéro de téléphone";if(x.includes("@"))return/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)?"":"Adresse e-mail invalide";return/^\d{8,12}$/.test(x.replace(/[\s.-]/g,""))?"":"Numéro invalide (ex : "+window.PAYS.ex+")"};
const mask=x=>{x=x||"";if(x.includes("@")){const[a,b]=x.split("@");return a.slice(0,2)+"•••@"+b}const d=x.replace(/\D/g,"");return d.length>4?d.slice(0,2)+" •• •• "+d.slice(-2):x};
const ini=n=>(n||"?").split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase();
// Bouton Google : affiché seulement si l'identifiant client OAuth est configuré (37-google.js le remplit).
const GID=()=>String(window.__GOOGLE_CLIENT_ID||"").trim();
const gbox=m=>GID()?'<div class="axgoogle"><div class="axor"><span>ou</span></div><div class="gbtn" data-gbtn="'+m+'"></div><small class="axgerr2" data-gerr hidden></small></div>':"";
const SIDE={
 connexion:["auth-connexion","Tout votre marché, dans votre poche","Retrouvez vos commandes, vos messages et vos favoris sur tous vos appareils."],
 inscription:["auth-inscription","Achetez et vendez en toute confiance","Créez votre compte gratuit en 1 minute. Ouvrez votre boutique quand vous voulez."],
 oubli:["auth-oubli","Retrouvez l’accès à votre compte","Avec Google, pas de question secrète : reconnectez-vous en un clic, sans mot de passe à retenir."]};
const BEN=[["truck","Livraison dans votre ville","ou retrait directement chez le vendeur"],["card","Paiement simple",((window.MM_PAYS||["Orange Money","Moov Money","Wave"]).slice(0,3).join(", "))+" ou à la livraison"],["shield","Vendeurs vérifiés","avis clients et protection des achats"],["play","Shopping en direct","achetez pendant les lives de vos boutiques"]];
const shell=(v,h,p,body,below)=>{const[im,t,s]=SIDE[v];
 return '<div class="au ax ax-'+v+'"><div class="axw">'
 +'<aside class="axside axphoto"><img src="'+A("assets/auth/"+im+".webp")+'" alt="" class="axbg" fetchpriority="high"><span class="axshade"></span><a class="axlogo axl-side" data-go="home">'+logo()+'</a><h2>'+t+'</h2><p>'+s+'</p>'
 +'<ul class="axben">'+BEN.map(([i,a,b])=>'<li><span>'+I(i,20)+'</span><div><b>'+a+'</b><small>'+b+'</small></div></li>').join("")+'</ul></aside>'
 +'<section class="axmain"><div class="axtop"><button type="button" class="axback" data-axb aria-label="Retour">'+I("back",22)+'</button><a class="axlogo" data-go="home">'+logo()+'</a><a class="axhelp" href="#v-legal" target="_blank" rel="noopener">'+I("shield",16)+'<span>Aide<i> et règles</i></span></a></div>'
 +'<div class="axbox">'+(v!="inscription"?'<img class="axmimg" src="'+A("assets/auth/"+im+".webp")+'" alt="">':'')+'<h1>'+h+'</h1><p class="axsub">'+p+'</p><div class="fc">'+body+'</div>'+(below||"")+'</div>'
 +'<footer class="axft"><span>'+I("lock",14)+' Connexion sécurisée</span><a href="#v-legal~cgu" target="_blank" rel="noopener">Conditions d’utilisation</a><a href="#v-legal~confidentialite" target="_blank" rel="noopener">Confidentialité</a><a data-go="home">Retour au marché</a><span>© '+new Date().getFullYear()+' '+esc(BR)+'</span></footer></section></div></div>'};
const idField=(v,lab)=>'<label class="fl">'+(lab||"E-mail ou téléphone")+'<div class="ph2 axph">'+ccSel((v||"").includes("@"))+'<input class="fi" id="fid" inputmode="email" autocomplete="username" value="'+esc(v||"")+'" placeholder="nom@exemple.com ou '+esc(window.PAYS.ex)+'"></div></label>';
const terms='<small class="xlgt axterms">En continuant, vous acceptez les <a href="#v-legal~cgu" target="_blank" rel="noopener">Conditions d’utilisation</a> et la <a href="#v-legal~confidentialite" target="_blank" rel="noopener">Politique de confidentialité</a> de '+esc(BR)+'.</small>';

V.connexion=()=>{const a=AX();
 if(a.step==2&&D.acct[a.key]){const ac=D.acct[a.key],adm=(ac.role||"").startsWith("Admin"),gonly=!!(ac.google&&!ac.pw);
  const who='<div class="axwho"><span class="axav">'+ini(ac.nom)+'</span><div><b>'+esc(ac.nom||"")+'</b><small>'+esc(mask(ac.email||ac.id||ac.key||""))+'</small></div><button type="button" class="axedit" data-axe="edit">Modifier</button></div>'
   +'<div hidden><select id="cc">'+CCL.map(([c])=>'<option '+(c==a.cc?"selected":"")+'>'+c+'</option>').join("")+'</select><input id="fid" autocomplete="username" value="'+esc(a.id)+'"><input id="fsp" value="'+(adm?"Administrer":"Acheter")+'"></div>';
  if(gonly)return shell("connexion","Bon retour"+(ac.prenom?", "+esc(ac.prenom):"")+" !","Ce compte a été créé avec Google. Continuez avec Google pour vous connecter, sans mot de passe.",
   who+(GID()?'<div class="axnote">'+I("shield",16)+'<span>Google vérifie votre identité en un clic. Aucun mot de passe n’est nécessaire pour ce compte.</span></div>'+gbox("continue_with"):'<div class="axnote">'+I("lock",16)+'<span>La connexion Google n’est pas disponible sur ce site pour le moment. Choisissez « Modifier » pour utiliser un autre identifiant.</span></div>'));
  return shell("connexion","Bon retour"+(ac.prenom?", "+esc(ac.prenom):"")+" !","Entrez votre mot de passe pour continuer.",
   who
   +'<label class="fl">Mot de passe<input class="fi" id="fpw" type="password" autocomplete="current-password" placeholder="Votre mot de passe"></label>'
   +'<label class="axchk"><input type="checkbox" id="frm" '+(D.rem?"checked":"")+'> Rester connecté et retenir mon identifiant</label>'
   +'<button class="btn go" data-a="login">Se connecter</button>'+(ac.google?gbox("continue_with"):"")+terms)}
 // Nouvel appareil : le compte existe en ligne (vérifié par /api/auth/lookup) mais pas encore ici.
 if(a.step==2&&a.remote&&!D.acct[a.key]){
  const who='<div class="axwho"><span class="axav">'+ini(a.remote)+'</span><div><b>'+esc(mask(a.remote))+'</b><small>Compte en ligne '+esc(BR)+'</small></div><button type="button" class="axedit" data-axe="edit">Modifier</button></div>'
   +'<div hidden><select id="cc">'+CCL.map(([c])=>'<option '+(c==a.cc?"selected":"")+'>'+c+'</option>').join("")+'</select><input id="fid" autocomplete="username" value="'+esc(a.id)+'"><input id="fsp" value="Acheter"></div>';
  return shell("connexion","Bon retour !","Entrez le mot de passe de votre compte pour vous connecter sur cet appareil.",
   who
   +'<label class="fl">Mot de passe<input class="fi" id="fpw" type="password" autocomplete="current-password" placeholder="Votre mot de passe"></label>'
   +'<label class="axchk"><input type="checkbox" id="frm" '+(D.rem?"checked":"")+'> Rester connecté et retenir mon identifiant</label>'
   +'<button class="btn go" data-a="login">Se connecter</button>'+gbox("continue_with")+terms
   +'<div class="axswitch">Pas encore de compte ? <a data-axe="toreg">Créer un compte</a></div>')}
 a.step=1;
 return shell("connexion","Connexion ou inscription","Saisissez votre e-mail ou votre numéro de téléphone pour vous connecter ou créer un compte.",
  idField(a.id||D.rem||"")+'<button type="button" class="btn axgo" data-axe="next">Continuer</button>'+gbox("continue_with")+terms
  +'<div class="axor"><span>Nouveau sur '+esc(BR)+' ?</span></div><button type="button" class="btn o axalt" data-axe="toreg">Créer un compte gratuit</button>',
  '<div class="axperks"><span>'+I("checks",16)+' Gratuit</span><span>'+I("clock",16)+' 1 minute</span><span>'+I("lock",16)+' Données protégées</span></div>')};

V.inscription=()=>{const r=S.rg=S.rg||{role:"Acheteur",l:"Acheter",step:2},a=AX(),pre=a.id||"";
 const roles=[["Acheteur","cart","Acheter"],["Vendeur","store","Vendre"],["Vendeur","users","Les deux"]];
 return shell("inscription","Créez votre compte",(a.fresh?'<span class="axnote">'+I("sparkles",16)+'<span>Aucun compte avec <b>'+esc(mask(pre))+'</b> pour l’instant : créons-le ensemble en 1 minute.</span></span>':"Rejoignez des milliers d’acheteurs et de vendeurs en Afrique de l’Ouest."),
  '<div class="g2">'+'<label class="fl">Prénom<input class="fi" id="rfn" autocomplete="given-name" placeholder="Awa"></label><label class="fl">Nom<input class="fi" id="rn" autocomplete="family-name" placeholder="Ouédraogo"></label></div>'
  +idField(pre)
  +'<div class="fl">Vous souhaitez<div class="axrole">'+roles.map(([k,i,l])=>'<button type="button" data-axr="'+k+'" data-l="'+l+'" class="'+((r.l||"Acheter")==l?"on":"")+'">'+I(i,18)+l+'</button>').join("")+'</div></div>'
  +'<label class="fl axshop" '+(r.role=="Vendeur"?"":"hidden")+'>Nom de votre boutique<input class="fi" id="rs" placeholder="Ex : Boutique Awa Mode"></label>'
  +'<label class="fl">Ville<select class="fi" id="rv">'+window.BF_VILLES.map(c=>'<option '+(c==D.ville?"selected":"")+'>'+c+'</option>').join("")+'</select></label>'
  +'<label class="fl">Mot de passe<input class="fi" id="rw" type="password" autocomplete="new-password" placeholder="Au moins 8 caractères"></label>'
  +'<button class="btn go" data-a="rdone">Créer mon compte</button>'+gbox("signup_with"),
  '<div class="axswitch">Vous avez déjà un compte ? <a data-axe="tolog">Se connecter</a></div>')};

V.oubli=()=>shell("oubli","Mot de passe oublié ?","Pas de question secrète : avec Google, vous retrouvez votre compte en un clic.",
 (GID()?'<div class="axnote">'+I("sparkles",16)+'<span>Choisissez le compte Google qui utilise la même adresse e-mail que votre compte '+esc(BR)+' : vous entrez directement, sans mot de passe à retenir.</span></div>'+gbox("continue_with"):'')
 +'<div class="axnote">'+I("lock",16)+'<span>Votre compte a été créé avec une adresse e-mail et un mot de passe ? Revenez à la connexion pour saisir votre mot de passe. Pour votre sécurité, nous ne pouvons pas vous l’envoyer par message.</span></div>',
 '<div class="axswitch"><a data-axe="tolog">'+I("back",14)+' Retour à la connexion</a></div>');

// Page plein écran : on masque l'en-tête et la barre du bas, et on oublie l'étape quand on quitte ces pages
const axTag=()=>{const on=AV.includes(S.view)&&!!app.querySelector(".ax");document.documentElement.classList.toggle("axv",on);if(!AV.includes(S.view)){S.ax=null}
 if(on){const a=S.ax;const sel=app.querySelector("select.axcc");if(sel&&a&&a.cc)sel.value=a.cc;const pw=$q("fpw");if(pw&&S.view=="connexion"&&!mob())setTimeout(()=>pw.focus({preventScroll:true}),0)}};
new MutationObserver(axTag).observe(app,{childList:true});axTag();

const goStep=async()=>{const x=val("fid"),e=idErr(x),inp=$q("fid");
 if(e){let m=app.querySelector('.xer[data-e="fid"]');if(!m){m=document.createElement("small");m.className="xer";m.dataset.e="fid";inp.closest("label").after(m)}m.textContent=e;inp.classList.add("xbad");inp.focus();return}
 const a=AX(),k=keyOf(x);a.id=x.trim();a.cc=(document.getElementById("cc")||{}).value||"";a.key=k;a.remote="";
 if(D.acct[k]){a.step=2;render();return}
 // Compte créé sur un autre appareil : on demande le mot de passe au lieu de renvoyer vers l'inscription.
 if(k.includes("@")&&window.MBFNet&&await MBFNet.lookupEmail(k)){a.remote=k;a.step=2;render();return}
 a.fresh=1;S.rg={role:"Acheteur",l:"Acheter",step:2};go("inscription")};
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-axe],[data-axr],[data-axb]");if(!b||!b.closest(".ax"))return;e.preventDefault();
 if(b.dataset.axb!==undefined){if(S.ax&&S.ax.step==2&&S.view=="connexion"){S.ax.step=1;return render()}return go("home")}
 if(b.dataset.axr){const r=S.rg=S.rg||{step:2};r.role=b.dataset.axr;r.l=b.dataset.l;app.querySelectorAll(".axrole button").forEach(x=>x.classList.toggle("on",x==b));const s=app.querySelector(".axshop");if(s)s.hidden=r.role!="Vendeur";return}
 const k=b.dataset.axe;
 if(k=="next")goStep();
 else if(k=="edit"){AX().step=1;render()}
 else if(k=="toreg"){const a=AX(),x=val("fid");if(x)a.id=x.trim();a.fresh=0;S.rg=null;go("inscription")}
 else if(k=="tolog"){const a=AX(),x=val("fid");if(x&&!idErr(x))a.id=x.trim();a.step=1;a.fresh=0;go("connexion")}
});
document.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id=="fid"&&app.querySelector(".ax [data-axe=next]")){e.preventDefault();e.stopPropagation();goStep()}},true);
document.addEventListener("input",e=>{if(e.target.id=="fid"&&app.querySelector(".ax")){const m=app.querySelector('.xer[data-e="fid"]');if(m)m.textContent="";e.target.classList.remove("xbad");const cc=app.querySelector(".ax select.axcc");if(cc)cc.hidden=e.target.value.includes("@")}});
}
