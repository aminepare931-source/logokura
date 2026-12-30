// Connexion et inscription avec Google (Google Identity Services) — décembre 2026.
// • Actif dès que NEXT_PUBLIC_GOOGLE_CLIENT_ID est défini (window.__GOOGLE_CLIENT_ID, voir app/layout.tsx).
//   Sans identifiant client, aucun bouton et aucun script Google n'est chargé.
// • Le bouton officiel « Continuer avec Google » / « S'inscrire avec Google » est posé dans les blocs
//   [data-gbtn] des pages de connexion et d'inscription (31-auth-pro.js).
// • Le jeton d'identité renvoyé par Google est vérifié côté serveur par POST /api/auth/google
//   (signature, audience, expiration, e-mail vérifié), puis le compte local est créé ou retrouvé
//   avec cette adresse e-mail — sans mot de passe ni numéro de téléphone.
{
const MBF=window.MBF;
const GID=()=>String(window.__GOOGLE_CLIENT_ID||"").trim();
let gLoad=null,gInit="",gPending=false,gRaf=0;

const gLib=()=>{
 if(window.google&&window.google.accounts&&window.google.accounts.id)return Promise.resolve();
 if(gLoad)return gLoad;
 gLoad=new Promise((ok,ko)=>{
  const sc=document.createElement("script");
  sc.src="https://accounts.google.com/gsi/client";sc.async=true;sc.defer=true;
  sc.onload=()=>{if(window.google&&window.google.accounts&&window.google.accounts.id)ok();else{gLoad=null;ko(new Error("google"))}};
  sc.onerror=()=>{gLoad=null;ko(new Error("google"))};
  document.head.append(sc);
 });
 return gLoad;
};

// Message d'état / d'erreur sous le bouton Google (toutes les pages ouvertes).
const gStatus=(msg,bad)=>{
 app.querySelectorAll(".axgerr2").forEach(el=>{
  if(!el.closest(".ax"))return;
  el.hidden=!msg;el.textContent=msg||"";el.classList.toggle("axbad",!!bad);
 });
};

// Crée ou retrouve le compte local à partir du profil Google vérifié par le serveur.
const gEnter=(p,srvUser)=>{
 const email=String(p&&p.email||"").trim().toLowerCase();
 if(!email){gStatus("Google n’a pas transmis d’adresse e-mail. Réessayez avec un autre compte.",1);return}
 const accts=MBF.D.acct||(MBF.D.acct={});
 const existing=accts[email];
 let acct;
 if(existing){
  acct=existing;
  acct.google=true;
  if(!acct.key)acct.key=email;
  if(!acct.role)acct.role="Acheteur";
  if(!acct.prenom&&p.givenName)acct.prenom=String(p.givenName).slice(0,60);
  if(!acct.famille&&p.familyName)acct.famille=String(p.familyName).slice(0,60);
  if(!acct.nom)acct.nom=[acct.prenom||p.givenName||"",acct.famille||p.familyName||p.name||""].join(" ").trim()||email.split("@")[0];
 }else{
  const rg=(S.view=="inscription"&&S.rg)||{role:"Acheteur"};
  const role=rg.role=="Vendeur"?"Vendeur":"Acheteur";
  const full=String(p.name||"").trim();
  const prenom=String(p.givenName||"").trim()||full.split(/\s+/)[0]||email.split("@")[0];
  const famille=String(p.familyName||"").trim()||full.split(/\s+/).slice(1).join(" ");
  const nom=[prenom,famille].filter(Boolean).join(" ")||email.split("@")[0];
  const shop=(role=="Vendeur"&&$q("rs")&&String(val("rs")||"").trim())||nom;
  acct={key:email,nom,prenom,famille,email,mail:email,tel:"",pw:"",role,ville:MBF.D.ville||window.BF_VILLES[0],boutique:shop,google:true};
  accts[email]=acct;
 }
 if(acct.susp){gStatus("Ce compte est suspendu.",1);return}
 if(srvUser&&srvUser.id)acct.srv=srvUser.id;
 MBF.D.user=acct;
 MBF.D.rem=email;
 MBF.note(existing?"Connexion avec Google":"Bienvenue sur "+BR);
 MBF.sv();
 S.rg=null;S.ax=null;
 const next=S.next||((acct.role||"").indexOf("Admin")===0?"admin":"compte");
 S.next=null;
 go(next);
};

const gCredential=res=>{
 const cred=res&&res.credential?String(res.credential):"";
 if(!cred||gPending)return;
 gPending=true;gStatus("Connexion à Google…",0);
 const payload={credential:cred};
 const rg=(S.view=="inscription"&&S.rg)||null;
 if(rg){
  const role=rg.role=="Vendeur"?"Vendeur":"Acheteur";
  payload.role=role;
  if(role=="Vendeur")payload.shopName=String(($q("rs")&&val("rs"))||"").trim();
  payload.city=String(($q("rv")&&val("rv"))||MBF.D.ville||"").trim();
 }else{
  // Compte local antérieur (créé avant la synchronisation en ligne) : on transmet
  // rôle / boutique / ville pour que le compte en ligne soit créé à l'identique.
  try{
   const seg=String(cred.split(".")[1]||"").replace(/-/g,"+").replace(/_/g,"/");
   const jp=JSON.parse(decodeURIComponent(escape(atob(seg))));
   const em=String((jp&&jp.email)||"").toLowerCase();
   const loc=(MBF.D.acct||{})[em];
   if(loc){
    payload.role=loc.role=="Vendeur"?"Vendeur":"Acheteur";
    if(payload.role=="Vendeur")payload.shopName=String(loc.boutique||"").trim();
    payload.city=String(loc.ville||MBF.D.ville||"").trim();
   }
  }catch(e){}
 }
 fetch("/api/auth/google",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
  .then(r=>r.json().catch(()=>({})).then(j=>({ok:r.ok,j:j||{}})))
  .then(({ok,j})=>{
   gPending=false;
   if(!ok||!j.profile){gStatus(j.error||"Connexion Google impossible pour le moment. Réessayez.",1);return}
   if(window.MBFNet)MBFNet.setSession(j.user||null);
   gEnter(j.profile,j.user);
  })
  .catch(()=>{gPending=false;gStatus("Connexion Google impossible : vérifiez votre connexion Internet puis réessayez.",1)});
};

const gRender=()=>{
 if(!GID()||!app)return;
 const boxes=Array.from(app.querySelectorAll(".ax [data-gbtn]"));
 if(!boxes.length)return;
 gLib().then(()=>{
  if(gInit!==GID()){
   window.google.accounts.id.initialize({client_id:GID(),callback:gCredential,ux_mode:"popup",auto_select:false,context:"signin"});
   gInit=GID();
  }
  boxes.forEach(b=>{
   if(!b.isConnected||b.dataset.gdone)return;
   b.dataset.gdone="1";b.innerHTML="";
   const w=Math.max(220,Math.min(400,Math.round(b.clientWidth||(b.parentElement&&b.parentElement.clientWidth)||320)));
   try{
    window.google.accounts.id.renderButton(b,{type:"standard",theme:document.documentElement.dataset.theme==="dark"?"filled_black":"outline",size:"large",text:b.dataset.gbtn==="signup_with"?"signup_with":"continue_with",shape:"rectangular",logo_alignment:"left",width:w,locale:"fr"});
   }catch(e){b.dataset.gdone="";gStatus("Le bouton Google n’a pas pu s’afficher. Rechargez la page pour réessayer.",1)}
  });
 }).catch(()=>{
  gStatus("Le bouton Google n’a pas pu se charger : vérifiez votre connexion Internet puis rechargez la page.",1);
 });
};

const gSchedule=()=>{
 if(!GID()||gRaf)return;
 gRaf=requestAnimationFrame(()=>{gRaf=0;gRender()});
};
new MutationObserver(gSchedule).observe(app,{childList:true});
gSchedule();
}
