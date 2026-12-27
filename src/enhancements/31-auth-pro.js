// Connexion et inscription façon grandes plateformes (Jumia, Amazon, AliExpress) — décembre 2026.
// • Page dédiée plein écran : plus d'en-tête ni de barre du bas, juste le logo, un retour et l'aide.
// • Connexion en deux temps : on saisit d'abord son téléphone ou e-mail, puis le mot de passe.
//   Si aucun compte n'existe pour cet identifiant, on passe directement à l'inscription, identifiant déjà rempli.
// • Inscription sur une seule page (profil, rôle acheteur/vendeur, mot de passe, récupération du compte).
// • Sur PC, un panneau illustré à gauche rappelle les avantages ; sur mobile, formulaire seul.
// Les contrôles de sécurité (force du mot de passe, anti-robot, blocage après échecs) restent ceux de 04-auth-security.js.
{
const AV=["connexion","inscription","oubli"];
const CCL=(()=>{const a=Object.values(window.MBF_PAYS).map(p=>[p.cc,p.f]),c=window.PAYS.cc;return a.filter(x=>x[0]==c).concat(a.filter(x=>x[0]!=c))})();
const QS=["Quel est le prénom de votre mère ?","Quel est le nom de votre premier animal ?","Dans quelle ville êtes-vous né(e) ?","Quel est le nom de votre école primaire ?"];
const AX=()=>S.ax=S.ax||{step:1,id:""};
const logo=()=>{const l=$q("logo");return l&&l.innerHTML.trim()?l.innerHTML:esc(BR)};
const ccSel=()=>'<select id="cc" class="axcc" aria-label="Indicatif">'+CCL.map(([c,f])=>'<option value="'+c+'">'+f+' '+c+'</option>').join("")+'</select>';
// même calcul de clé que l'app d'origine (14-account-and-auth.js)
const keyOf=v=>{v=(v||"").trim().toLowerCase();return v.includes("@")?v:((document.getElementById("cc")||{}).value||"")+v.replace(/\D/g,"")};
const idErr=x=>{x=(x||"").trim();if(!x)return"Entrez votre numéro de téléphone ou votre e-mail";if(x.includes("@"))return/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)?"":"Adresse e-mail invalide";return/^\d{8,12}$/.test(x.replace(/[\s.-]/g,""))?"":"Numéro invalide (ex : "+window.PAYS.ex+")"};
const mask=x=>{x=x||"";if(x.includes("@")){const[a,b]=x.split("@");return a.slice(0,2)+"•••@"+b}const d=x.replace(/\D/g,"");return d.length>4?d.slice(0,2)+" •• •• "+d.slice(-2):x};
const ini=n=>(n||"?").split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase();
const SIDE={
 connexion:["auth-connexion","Tout votre marché, dans votre poche","Retrouvez vos commandes, vos messages et vos favoris sur tous vos appareils."],
 inscription:["auth-inscription","Achetez et vendez en toute confiance","Créez votre compte gratuit en 1 minute. Ouvrez votre boutique quand vous voulez."],
 oubli:["auth-oubli","On vous aide à retrouver votre compte","Répondez à votre question secrète puis choisissez un nouveau mot de passe."]};
const BEN=[["truck","Livraison dans votre ville","ou retrait directement chez le vendeur"],["card","Paiement simple",((window.MM_PAYS||["Orange Money","Moov Money","Wave"]).slice(0,3).join(", "))+" ou à la livraison"],["shield","Vendeurs vérifiés","avis clients et protection des achats"],["play","Shopping en direct","achetez pendant les lives de vos boutiques"]];
const shell=(v,h,p,body,below)=>{const[im,t,s]=SIDE[v];
 return '<div class="au ax ax-'+v+'"><div class="axw">'
 +'<aside class="axside axphoto"><img src="'+A("assets/auth/"+im+".webp")+'" alt="" class="axbg" fetchpriority="high"><span class="axshade"></span><a class="axlogo axl-side" data-go="home">'+logo()+'</a><h2>'+t+'</h2><p>'+s+'</p>'
 +'<ul class="axben">'+BEN.map(([i,a,b])=>'<li><span>'+I(i,20)+'</span><div><b>'+a+'</b><small>'+b+'</small></div></li>').join("")+'</ul></aside>'
 +'<section class="axmain"><div class="axtop"><button type="button" class="axback" data-axb aria-label="Retour">'+I("back",22)+'</button><a class="axlogo" data-go="home">'+logo()+'</a><a class="axhelp" href="#v-legal" target="_blank" rel="noopener">'+I("shield",16)+'<span>Aide<i> et règles</i></span></a></div>'
 +'<div class="axbox">'+(v!="inscription"?'<img class="axmimg" src="'+A("assets/auth/"+im+".webp")+'" alt="">':'')+'<h1>'+h+'</h1><p class="axsub">'+p+'</p><div class="fc">'+body+'</div>'+(below||"")+'</div>'
 +'<footer class="axft"><span>'+I("lock",14)+' Connexion sécurisée</span><a href="#v-legal~cgu" target="_blank" rel="noopener">Conditions d’utilisation</a><a href="#v-legal~confidentialite" target="_blank" rel="noopener">Confidentialité</a><a data-go="home">Retour au marché</a><span>© '+new Date().getFullYear()+' '+esc(BR)+'</span></footer></section></div></div>'};
const idField=(v,lab)=>'<label class="fl">'+(lab||"Téléphone ou e-mail")+'<div class="ph2 axph">'+ccSel()+'<input class="fi" id="fid" inputmode="email" autocomplete="username" value="'+esc(v||"")+'" placeholder="'+esc(window.PAYS.ex)+' ou nom@exemple.com"></div></label>';
const terms='<small class="xlgt axterms">En continuant, vous acceptez les <a href="#v-legal~cgu" target="_blank" rel="noopener">Conditions d’utilisation</a> et la <a href="#v-legal~confidentialite" target="_blank" rel="noopener">Politique de confidentialité</a> de '+esc(BR)+'.</small>';

V.connexion=()=>{const a=AX();
 if(a.step==2&&D.acct[a.key]){const ac=D.acct[a.key],adm=(ac.role||"").startsWith("Admin");
  return shell("connexion","Bon retour"+(ac.prenom?", "+esc(ac.prenom):"")+" !","Entrez votre mot de passe pour continuer.",
   '<div class="axwho"><span class="axav">'+ini(ac.nom)+'</span><div><b>'+esc(ac.nom||"")+'</b><small>'+esc(mask(a.id))+'</small></div><button type="button" class="axedit" data-axe="edit">Modifier</button></div>'
   +'<div hidden><select id="cc">'+CCL.map(([c])=>'<option '+(c==a.cc?"selected":"")+'>'+c+'</option>').join("")+'</select><input id="fid" autocomplete="username" value="'+esc(a.id)+'"><input id="fsp" value="'+(adm?"Administrer":"Acheter")+'"></div>'
   +'<label class="fl"><span class="axlr">Mot de passe<a data-a="oubli">Mot de passe oublié ?</a></span><input class="fi" id="fpw" type="password" autocomplete="current-password" placeholder="Votre mot de passe"></label>'
   +'<label class="axchk"><input type="checkbox" id="frm" '+(D.rem?"checked":"")+'> Rester connecté et retenir mon identifiant</label>'
   +'<button class="btn go" data-a="login">Se connecter</button>'+terms)}
 a.step=1;
 return shell("connexion","Connexion ou inscription","Saisissez votre numéro de téléphone ou votre e-mail pour vous connecter ou créer un compte.",
  idField(a.id||D.rem||"")+'<button type="button" class="btn axgo" data-axe="next">Continuer</button>'+terms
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
  +'<fieldset class="axrec"><legend>'+I("lock",16)+' Récupération du compte</legend><small>Elle vous permettra de retrouver votre compte si vous oubliez votre mot de passe.</small>'
  +'<label class="fl">Question secrète<select class="fi" id="rq">'+QS.map(q=>'<option>'+q+'</option>').join("")+'</select></label><label class="fl">Votre réponse<input class="fi" id="ra" autocomplete="off" placeholder="Votre réponse"></label></fieldset>'
  +'<button class="btn go" data-a="rdone">Créer mon compte</button>',
  '<div class="axswitch">Vous avez déjà un compte ? <a data-axe="tolog">Se connecter</a></div>')};

const v0=V.oubli;
V.oubli=()=>{const f=S.fg=S.fg||{t:0,ok:0};
 if(f.ok)return shell("oubli","Nouveau mot de passe","Choisissez un nouveau mot de passe pour votre compte.",'<label class="fl">Nouveau mot de passe<input class="fi" id="np" type="password" autocomplete="new-password" placeholder="Au moins 8 caractères"></label><button class="btn go" data-a="reset">Enregistrer</button>');
 return shell("oubli","Mot de passe oublié","Retrouvez votre compte grâce à votre question secrète.",
  idField(AX().id||"")+'<label class="fl">Votre question secrète<select class="fi" id="fq">'+QS.map(q=>'<option>'+q+'</option>').join("")+'</select></label><label class="fl">Votre réponse<input class="fi" id="fa" autocomplete="off" placeholder="Votre réponse"></label>'
  +'<small class="axtries">'+f.t+'/5 essais utilisés</small><button class="btn go" data-a="verif">Vérifier ma réponse</button>',
  '<div class="axswitch"><a data-axe="tolog">'+I("back",14)+' Retour à la connexion</a></div>')};

// Page plein écran : on masque l'en-tête et la barre du bas, et on oublie l'étape quand on quitte ces pages
const axTag=()=>{const on=AV.includes(S.view)&&!!app.querySelector(".ax");document.documentElement.classList.toggle("axv",on);if(!AV.includes(S.view)){S.ax=null}
 if(on){const a=S.ax;const sel=app.querySelector("select.axcc");if(sel&&a&&a.cc)sel.value=a.cc;const pw=$q("fpw");if(pw&&S.view=="connexion"&&!mob())setTimeout(()=>pw.focus({preventScroll:true}),0)}};
new MutationObserver(axTag).observe(app,{childList:true});axTag();

const goStep=()=>{const x=val("fid"),e=idErr(x),inp=$q("fid");
 if(e){let m=app.querySelector('.xer[data-e="fid"]');if(!m){m=document.createElement("small");m.className="xer";m.dataset.e="fid";inp.closest("label").after(m)}m.textContent=e;inp.classList.add("xbad");inp.focus();return}
 const a=AX(),k=keyOf(x);a.id=x.trim();a.cc=(document.getElementById("cc")||{}).value||"";a.key=k;
 if(D.acct[k]){a.step=2;render()}else{a.fresh=1;S.rg={role:"Acheteur",l:"Acheter",step:2};go("inscription")}};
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
document.addEventListener("input",e=>{if(e.target.id=="fid"&&app.querySelector(".ax")){const m=app.querySelector('.xer[data-e="fid"]');if(m)m.textContent="";e.target.classList.remove("xbad")}});
}
