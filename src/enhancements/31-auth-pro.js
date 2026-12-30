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
const AV=["connexion","inscription","oubli","reset"];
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
 oubli:["auth-oubli","Retrouvez l’accès à votre compte","Recevez un lien sécurisé par e-mail pour choisir un nouveau mot de passe. Vous préférez Google ? Un clic suffit."]};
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
// Ligne « Rester connecté » + lien mot de passe oublié (écrans mot de passe).
const remRow='<div class="axlr"><label class="axchk"><input type="checkbox" id="frm" '+(D.rem?"checked":"")+'> Rester connecté</label><a data-axe="tooubli">Mot de passe oublié ?</a></div>';
// Erreur sous un champ (même présentation que 04-auth-security.js).
const ferr=(id,msg)=>{const inp=$q(id);if(!inp)return;const host=inp.closest("label")||inp;let el=app.querySelector('.xer[data-e="'+id+'"]');
 if(!msg){if(el)el.remove();inp.classList.remove("xbad");return}
 if(!el){el=document.createElement("small");el.className="xer";el.dataset.e=id;host.after(el)}
 el.textContent=msg;inp.classList.add("xbad")};
// Même empreinte locale que legacy/14-account-and-auth.js (h$sel$sha256) pour garder le compte de cet appareil à jour.
const localHash=async p=>{const SB=window.crypto&&crypto.subtle;if(!SB)return p;const hx=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");const s=hx(crypto.getRandomValues(new Uint8Array(8)));return "h$"+s+"$"+hx(await SB.digest("SHA-256",new TextEncoder().encode(s+p)))};
const EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const axMsg=(id,msg)=>{const box=$q(id);if(!box)return;box.textContent=msg||"";box.classList.toggle("on",!!msg)};
const authFetch=async(url,body)=>{const r=await fetch(url,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});let j={};try{j=await r.json()}catch(x){}return {r,j}};

// Envoi du lien de réinitialisation (Brevo côté serveur). La réponse est toujours générique.
const sendForgot=async()=>{
 const a=AX();if(a.busy)return;
 const inp=$q("fgm"),btn=app.querySelector('.ax [data-axe="forgot"]');
 const email=(inp?inp.value:"").trim().toLowerCase();
 ferr("fgm","");axMsg("fgmsg","");
 if(!email){ferr("fgm","Entrez votre adresse e-mail");if(inp)inp.focus();return}
 if(!EMAIL_RE.test(email)){ferr("fgm","Adresse e-mail invalide");if(inp)inp.focus();return}
 a.busy=1;const label=btn?btn.textContent:"";
 if(btn){btn.disabled=true;btn.textContent="Envoi en cours…"}
 const fail=m=>{axMsg("fgmsg",m);if(btn){btn.disabled=false;btn.textContent=label}};
 try{
  const {r,j}=await authFetch("/api/auth/forgot",{email});a.busy=0;
  if(r.ok){a.sent=1;a.femail=email;a.id=email;a.remote="";render();try{window.scrollTo(0,0)}catch(x){}return}
  if(j.code==="mail_not_configured")fail("L’envoi d’e-mails n’est pas encore activé sur ce site. Réessayez plus tard ou utilisez « Continuer avec Google ».");
  else fail(j.error||"Envoi impossible pour le moment. Réessayez dans un instant.");
 }catch(e){a.busy=0;fail("Connexion Internet indisponible. Vérifiez votre réseau puis réessayez.")}
};

// Enregistrement du nouveau mot de passe (jeton reçu par e-mail, usage unique).
const doReset=async()=>{
 const a=AX();if(a.rbusy)return;
 const tk=String(S.rid||"").trim();
 const p1=val("rw"),p2=val("rw2"),btn=app.querySelector('.ax [data-axe="resetpw"]');
 ferr("rw","");ferr("rw2","");axMsg("fgmsg","");
 if(!p1){ferr("rw","Choisissez un nouveau mot de passe");$q("rw").focus();return}
 if(p1.length<8){ferr("rw","8 caractères minimum");$q("rw").focus();return}
 if(!(/\d/.test(p1)&&/[a-zA-Z]/.test(p1))){ferr("rw","Mélangez des lettres et des chiffres");$q("rw").focus();return}
 if(p1!==p2){ferr("rw2","Les mots de passe ne correspondent pas");$q("rw2").focus();return}
 a.rbusy=1;const label=btn?btn.textContent:"";
 if(btn){btn.disabled=true;btn.textContent="Enregistrement…"}
 const fail=m=>{axMsg("fgmsg",m);if(btn){btn.disabled=false;btn.textContent=label}};
 try{
  const {r,j}=await authFetch("/api/auth/reset",{token:tk,password:p1});a.rbusy=0;
  if(!r.ok){
   if(j.code==="invalid_token"){a.resetInvalid=1;render();try{window.scrollTo(0,0)}catch(x){}return}
   fail(j.error||"Enregistrement impossible pour le moment. Réessayez dans un instant.");return;
  }
  const em=String(j.email||"").trim().toLowerCase();
  // Le mot de passe du compte local (cet appareil) suit le nouveau mot de passe.
  try{const ac=em&&D.acct&&D.acct[em];if(ac){ac.pw=await localHash(p1);if(window.MBF&&MBF.sv)MBF.sv()}}catch(x){}
  // Si ce compte était connecté ici, on le déconnecte : le serveur a déjà fermé toutes ses sessions.
  try{if(D.user&&em&&String(D.user.email||D.user.key||"").toLowerCase()===em){D.user=null;if(window.MBFNet)MBFNet.setSession(null);if(window.MBF&&MBF.sv)MBF.sv()}}catch(x){}
  a.rbusy=0;a.resetInvalid=0;a.sent=0;a.femail="";a.step=1;a.remote="";a.fresh=0;if(em)a.id=em;
  toast("Mot de passe modifié : connectez-vous avec votre nouveau mot de passe.");
  go("connexion");
 }catch(e){a.rbusy=0;fail("Connexion Internet indisponible. Vérifiez votre réseau puis réessayez.")}
};

V.connexion=()=>{const a=AX();
 if(a.step==2&&D.acct[a.key]){const ac=D.acct[a.key],adm=(ac.role||"").startsWith("Admin"),gonly=!!(ac.google&&!ac.pw);
  const who='<div class="axwho"><span class="axav">'+ini(ac.nom)+'</span><div><b>'+esc(ac.nom||"")+'</b><small>'+esc(mask(ac.email||ac.id||ac.key||""))+'</small></div><button type="button" class="axedit" data-axe="edit">Modifier</button></div>'
   +'<div hidden><select id="cc">'+CCL.map(([c])=>'<option '+(c==a.cc?"selected":"")+'>'+c+'</option>').join("")+'</select><input id="fid" autocomplete="username" value="'+esc(a.id)+'"><input id="fsp" value="'+(adm?"Administrer":"Acheter")+'"></div>';
  if(gonly)return shell("connexion","Bon retour"+(ac.prenom?", "+esc(ac.prenom):"")+" !","Ce compte a été créé avec Google. Continuez avec Google pour vous connecter, sans mot de passe.",
   who+(GID()?'<div class="axnote">'+I("shield",16)+'<span>Google vérifie votre identité en un clic. Aucun mot de passe n’est nécessaire pour ce compte.</span></div>'+gbox("continue_with"):'<div class="axnote">'+I("lock",16)+'<span>La connexion Google n’est pas disponible sur ce site pour le moment. Choisissez « Modifier » pour utiliser un autre identifiant.</span></div>'));
  return shell("connexion","Bon retour"+(ac.prenom?", "+esc(ac.prenom):"")+" !","Entrez votre mot de passe pour continuer.",
   who
   +'<label class="fl">Mot de passe<input class="fi" id="fpw" type="password" autocomplete="current-password" placeholder="Votre mot de passe"></label>'
   +remRow
   +'<button class="btn go" data-a="login">Se connecter</button>'+(ac.google?gbox("continue_with"):"")+terms)}
 // Nouvel appareil : le compte existe en ligne (vérifié par /api/auth/lookup) mais pas encore ici.
 if(a.step==2&&a.remote&&!D.acct[a.key]){
  const who='<div class="axwho"><span class="axav">'+ini(a.remote)+'</span><div><b>'+esc(mask(a.remote))+'</b><small>Compte en ligne '+esc(BR)+'</small></div><button type="button" class="axedit" data-axe="edit">Modifier</button></div>'
   +'<div hidden><select id="cc">'+CCL.map(([c])=>'<option '+(c==a.cc?"selected":"")+'>'+c+'</option>').join("")+'</select><input id="fid" autocomplete="username" value="'+esc(a.id)+'"><input id="fsp" value="Acheter"></div>';
  return shell("connexion","Bon retour !","Entrez le mot de passe de votre compte pour vous connecter sur cet appareil.",
   who
   +'<label class="fl">Mot de passe<input class="fi" id="fpw" type="password" autocomplete="current-password" placeholder="Votre mot de passe"></label>'
   +remRow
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

V.oubli=()=>{const a=AX(),sent=!!a.sent;
 const pre=(a.femail||(String(a.id||"").includes("@")?a.id:"")).trim();
 if(sent)return shell("oubli","Vérifiez vos e-mails","Nous avons fait le nécessaire pour vous envoyer un lien de réinitialisation.",
  '<div class="axok">'+I("send",22)+'<div><b>Si un compte existe pour '+esc(pre)+'</b><span>un e-mail vient de partir avec un lien pour choisir un nouveau mot de passe. Le lien est valable 30 minutes et ne peut servir qu’une seule fois.</span></div></div>'
  +'<div class="axnote">'+I("shield",16)+'<span>Rien reçu au bout de 2 minutes ? Regardez dans vos courriers indésirables (spams), puis réessayez. Si votre compte a été créé avec Google, vous pouvez aussi continuer avec Google ci-dessous.</span></div>'
  +gbox("continue_with")
  +'<button type="button" class="btn go" data-axe="tolog">Retour à la connexion</button>'
  +'<div class="axswitch"><a data-axe="again">Utiliser une autre adresse</a></div>');
 return shell("oubli","Mot de passe oublié ?","Entrez l’adresse e-mail de votre compte : nous vous enverrons un lien pour choisir un nouveau mot de passe.",
  '<div class="axnote">'+I("lock",16)+'<span>Le lien est valable 30 minutes et ne peut servir qu’une fois. Comptes créés avec Google : utilisez le bouton Google ci-dessous, sans mot de passe.</span></div>'
  +'<label class="fl">Adresse e-mail<input class="fi" id="fgm" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="nom@exemple.com" value="'+esc(pre)+'"></label>'
  +'<div class="axerr" id="fgmsg" role="alert"></div>'
  +'<button type="button" class="btn go" data-axe="forgot">Envoyer le lien</button>'
  +gbox("continue_with")
  +'<div class="axswitch"><a data-axe="tolog">'+I("back",14)+' Retour à la connexion</a></div>'
  +'<div class="axswitch">Pas encore de compte ? <a data-axe="toreg">Créer un compte</a></div>')};

V.reset=()=>{const a=AX(),tk=String(S.rid||"").trim(),bad=!/^[A-Za-z0-9_-]{20,200}$/.test(tk)||!!a.resetInvalid;
 if(bad)return shell("oubli","Lien expiré ou invalide","Ce lien de réinitialisation n’est plus utilisable : il a expiré, a déjà servi ou a été remplacé.",
  '<div class="axnote">'+I("shield",16)+'<span>Pas d’inquiétude : demandez simplement un nouveau lien, il est valable 30 minutes.</span></div>'
  +'<button type="button" class="btn go" data-axe="tooubli">Demander un nouveau lien</button>'
  +'<div class="axswitch"><a data-axe="tolog">'+I("back",14)+' Retour à la connexion</a></div>');
 return shell("oubli","Nouveau mot de passe","Choisissez un mot de passe solide pour retrouver l’accès à votre compte.",
  '<div class="axnote">'+I("lock",16)+'<span>Au moins 8 caractères, avec des lettres et des chiffres. Votre ancien mot de passe ne fonctionnera plus et vos autres appareils seront déconnectés.</span></div>'
  +'<label class="fl">Nouveau mot de passe<input class="fi" id="rw" type="password" autocomplete="new-password" placeholder="Au moins 8 caractères"></label>'
  +'<label class="fl">Confirmer le mot de passe<input class="fi" id="rw2" type="password" autocomplete="new-password" placeholder="Retapez le mot de passe"></label>'
  +'<div class="axerr" id="fgmsg" role="alert"></div>'
  +'<button type="button" class="btn go" data-axe="resetpw">Enregistrer le mot de passe</button>'
  +'<div class="axswitch"><a data-axe="tolog">'+I("back",14)+' Retour à la connexion</a></div>')};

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
 else if(k=="tolog"){const a=AX(),x=val("fid");if(x&&!idErr(x))a.id=x.trim();a.step=1;a.fresh=0;a.sent=0;a.femail="";a.resetInvalid=0;go("connexion")}
 else if(k=="tooubli"){const a=AX();a.step=1;a.sent=0;a.femail="";a.resetInvalid=0;a.remote="";go("oubli")}
 else if(k=="again"){const a=AX();a.sent=0;a.femail="";a.id="";render()}
 else if(k=="forgot")sendForgot();
 else if(k=="resetpw")doReset();
});
document.addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id=="fid"&&app.querySelector(".ax [data-axe=next]")){e.preventDefault();e.stopPropagation();goStep()}},true);
document.addEventListener("input",e=>{if(e.target.id=="fid"&&app.querySelector(".ax")){const m=app.querySelector('.xer[data-e="fid"]');if(m)m.textContent="";e.target.classList.remove("xbad");const cc=app.querySelector(".ax select.axcc");if(cc)cc.hidden=e.target.value.includes("@")}
 if(e.target.id=="fgm"){ferr("fgm","");axMsg("fgmsg","")}
 if(e.target.id=="rw"||e.target.id=="rw2"){ferr(e.target.id,"");axMsg("fgmsg","")}});
// Liens directs (#v-reset~JETON reçu par e-mail, #v-oubli, #v-connexion, #v-inscription) : le routage
// initial (15-refresh-notifs-chat.js) passe avant que les nouvelles pages existent et afficherait
// l'ancienne version. Comme pour les pages légales (34-legal-pays.js), on refait le routage ici.
{const h=window.__mbfHash||location.hash,m=/^#v-(reset|oubli|connexion|inscription)(?:~(.+))?$/.exec(h);
 if(m){const w=m[1],r=m[2]?decodeURIComponent(m[2]):null;if(S.view!==w||!app.querySelector(".au.ax")){try{go(w,r)}catch(e){}}}}
}
