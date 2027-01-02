// 38 — Messagerie en ligne (Neon + /api/messages)
// • Les comptes créés avec un e-mail ou Google sont synchronisés avec le serveur
//   (cookie de session httpOnly). Leurs messages sont enregistrés dans la base Neon
//   et arrivent sur tous les appareils : historique au chargement + nouveaux messages
//   toutes les 3,5 s dans une conversation ouverte (20 s ailleurs pour la pastille).
// • Les boutiques de démonstration sans compte en ligne gardent l'ancien
//   fonctionnement local (réponse automatique).
{
const netMBF=window.MBF;
const netSv=()=>netMBF.sv();
const netNote=t=>netMBF.note(t);

// Champs ajoutés à l'état local (mbf2) — toujours initialisés.
D.srv=D.srv||null;
D.peers=D.peers||{};
D.netKeys=Array.isArray(D.netKeys)?D.netKeys:[];
D.netLoaded=D.netLoaded||{};
D.netSig=D.netSig||{};
D.netSeen=D.netSeen||{};
D.unread=D.unread||{};

const netEmailOf=acc=>{
  const a=String((acc&&acc.email)||"").toLowerCase();
  if(a.includes("@"))return a;
  const k=String((acc&&acc.key)||"").toLowerCase();
  return k.includes("@")?k:"";
};

// Session serveur valide uniquement si elle correspond au compte connecté localement.
function netSession(){
  const s=D.srv;
  if(!s||!s.id||!D.user)return null;
  if(netEmailOf(D.user)!==String(s.email||"").toLowerCase())return null;
  return s;
}
const netEnabled=()=>!!netSession();
const netMarkKey=k=>{ if(!D.netKeys.includes(k))D.netKeys.push(k); };

// Efface de l'appareil les conversations en ligne de l'ancien compte (vie privée).
function netWipeSecret(){
  (D.netKeys||[]).forEach(k=>{ delete D.msgs[k]; delete D.unread[k]; });
  D.netKeys=[];D.netLoaded={};D.netSig={};D.netSeen={};D.peers={};D.peerInfo={};
  D.netListSig="";
}

function setSession(user){
  const prev=D.srv&&D.srv.id;
  if(user&&user.id&&prev===user.id){
    D.srv=Object.assign({},D.srv,{email:String(user.email||D.srv.email||"").toLowerCase(),name:user.name||D.srv.name||"",shopName:user.shopName||D.srv.shopName||"",role:user.role||D.srv.role||"Acheteur"});
    netSv();return D.srv;
  }
  netWipeSecret();
  D.srv=user&&user.id?{id:user.id,email:String(user.email||"").toLowerCase(),name:user.name||"",shopName:user.shopName||"",role:user.role||"Acheteur"}:null;
  netSv();
  return D.srv;
}

const netPeerParam=key=>(D.peers&&D.peers[key])||key;
const netJson=async r=>{try{return await r.json()}catch(e){return {}}};

// Mémorise le lien avec le compte en ligne sur le compte local (D.acct[email].srv).
// Après une inscription, l'objet `account` n'est pas celui stocké dans D.acct (copie par fin()) :
// on met donc à jour les deux.
function markSrv(account,user){
  if(!user||!user.id)return;
  account.srv=user.id;
  const k=netEmailOf(account)||String(user.email||"").toLowerCase();
  if(k&&D.acct&&D.acct[k]&&D.acct[k]!==account)D.acct[k].srv=user.id;
  netSv();
}

// Liste des conversations de l'utilisateur connecté → D.msgs / D.unread.
let netListBusy=null;
function syncList(){
  if(!netEnabled())return Promise.resolve();
  if(netListBusy)return netListBusy;
  const p=(async()=>{
    try{
      const r=await fetch("/api/messages",{credentials:"same-origin",cache:"no-store"});
      if(r.status===401){setSession(null);return}
      if(!r.ok)return;
      const j=await netJson(r);
      const items=Array.isArray(j.items)?j.items:[];
      const sig=JSON.stringify(items.map(c=>[c.other&&c.other.id,c.last&&c.last.id,c.unread||0]));
      const changed=sig!==D.netListSig;
      if(!changed)return;
      D.netListSig=sig;
      const present={};
      for(const c of items){
        if(!c||!c.other||!c.other.id||!c.last)continue;
        const label=c.other.label||c.other.shopName||c.other.name;
        if(!label)continue;
        present[label]=1;
        D.peers[label]=c.other.id;
        netMarkKey(label);
        const last={id:c.last.id,me:c.last.fromMe?1:0,t:String(c.last.body||""),ts:new Date(c.last.createdAt).getTime()}; if(c.last.imageUrl)last.img=String(c.last.imageUrl); if(c.last.audioUrl)last.aud=String(c.last.audioUrl);
        const cur=D.msgs[label];
        if(D.netLoaded[label]){
          if(Array.isArray(cur)){ if(!cur.some(x=>x.id===last.id))cur.push(last); }
          else D.msgs[label]=[last];
        }else if(!Array.isArray(cur)||cur.length!==1||cur[0].id!==last.id){
          D.msgs[label]=[last];
        }
        const viewing=S.view==="chat"&&S.rid===label;
        D.unread[label]=viewing?0:(c.unread||0);
        const seen=D.netSeen[label];
        if(seen===undefined){D.netSeen[label]=last.id;}
        else if(seen!==last.id){
          D.netSeen[label]=last.id;
          if(!c.last.fromMe&&!viewing)netNote("Nouveau message de "+label);
        }
      }
      // Conversations en ligne disparues (peu probable) : on remet leur compteur à zéro.
      (D.netKeys||[]).forEach(k=>{ if(!present[k])D.unread[k]=0; });
      netSv();
      const act=document.activeElement;
      if(S.view==="messages"&&!(act&&act.id==="cq"))render_keep();
      else badge();
    }catch(e){/* réseau indisponible : on réessaiera */}
  })().finally(()=>{netListBusy=null;});
  netListBusy=p;
  return p;
}

// Re-rend la conversation sans effacer ce que l'utilisateur est en train de taper.
function netRefreshChat(key){
  if(S.view!=="chat"||S.rid!==key)return;
  const inp=document.getElementById("mt");
  const v=inp?inp.value:"";
  const wasFocus=!!inp&&document.activeElement===inp;
  const st=inp?inp.selectionStart:null,en=inp?inp.selectionEnd:null;
  netChatAt=Date.now();
  render_keep();
  const i2=document.getElementById("mt");
  if(i2){
    i2.value=v;
    if(wasFocus){try{i2.focus({preventScroll:true});if(st!=null)i2.setSelectionRange(st,en)}catch(e){}}
  }
}

// Historique / nouveaux messages d'une conversation → D.msgs[key].
// Renvoie false si le destinataire n'existe pas en ligne (boutique de démonstration).
const netBusy={};
function syncChat(key){
  if(!netEnabled())return Promise.resolve();
  if(netBusy[key])return netBusy[key];
  const me=netSession();
  const target=netPeerParam(key);
  // Premier passage : historique complet. Ensuite : seulement les nouveaux messages
  // (curseur `after` avec 1 s de marge, fusion par identifiant pour éviter les doublons).
  const full=!D.netLoaded[key];
  const before=Array.isArray(D.msgs[key])?D.msgs[key]:[];
  let after="";
  if(!full){
    const known=before.filter(x=>x&&!x.pending&&x.id&&x.ts);
    if(known.length){
      const lastTs=Math.max(...known.map(x=>+x.ts||0));
      if(lastTs>0)after="?after="+encodeURIComponent(new Date(lastTs-1000).toISOString());
    }
  }
  const p=(async()=>{
    try{
      const r=await fetch("/api/messages/"+encodeURIComponent(target)+after,{credentials:"same-origin",cache:"no-store"});
      if(r.status===404||r.status===400)return false;
      if(r.status===401){setSession(null);return}
      if(!r.ok)return;
      const j=await netJson(r);
      if(j.other){
        D.peers[key]=j.other.id;
        D.peerInfo=D.peerInfo||{};
        D.peerInfo[key]={name:j.other.name||"",shopName:j.other.shopName||"",label:(j.other.shopName||j.other.name||key)};
      }
      const incoming=(Array.isArray(j.items)?j.items:[]).map(m=>{const x={id:m.id,me:m.fromUserId===me.id?1:0,t:String(m.body||""),ts:new Date(m.createdAt).getTime()}; if(m.imageUrl)x.img=String(m.imageUrl); if(m.audioUrl)x.aud=String(m.audioUrl); return x;});
      const cur=Array.isArray(D.msgs[key])?D.msgs[key]:[];
      const pending=cur.filter(x=>x&&x.pending);
      let base;
      if(full)base=incoming;
      else{
        const map=new Map();
        cur.filter(x=>x&&!x.pending&&x.id).forEach(x=>map.set(x.id,x));
        incoming.forEach(x=>map.set(x.id,x));
        base=[...map.values()].sort((a,b)=>(+a.ts||0)-(+b.ts||0));
      }
      // Un message encore « en attente » qui est déjà confirmé par le serveur disparaît des doublons.
      const pendingLeft=pending.filter(p=>!base.some(i=>i.me===p.me&&i.t===p.t));
      const next=base.concat(pendingLeft);
      const sig=JSON.stringify(next.map(x=>[x.id||x.ts,x.t]));
      D.netLoaded[key]=1;
      netMarkKey(key);
      if(S.view==="chat"&&S.rid===key){D.unread[key]=0;}
      if(sig!==D.netSig[key]){
        D.netSig[key]=sig;
        D.msgs[key]=next;
        netSv();
        netRefreshChat(key);
        badge();
      }else{
        netSv();
      }
      return true;
    }catch(e){/* réseau indisponible : on réessaiera */}
  })().finally(()=>{delete netBusy[key];});
  netBusy[key]=p;
  return p;
}

// Envoi d'un message : ajout optimiste puis POST. {fallback:true} => boutique locale de démo.
async function send(key,body,extra){
  const me=netSession();
  const text=String(body||"").trim();
  const imageUrl=extra&&typeof extra.imageUrl==="string"?extra.imageUrl:"";
  const audioUrl=extra&&typeof extra.audioUrl==="string"?extra.audioUrl:"";
  if(!me||(!text&&!imageUrl&&!audioUrl))return {fallback:false};
  const target=netPeerParam(key);
  const item={me:1,t:text,ts:Date.now(),pending:1};
  if(imageUrl)item.img=imageUrl;
  if(audioUrl)item.aud=audioUrl;
  (D.msgs[key]=Array.isArray(D.msgs[key])?D.msgs[key]:[]).push(item);
  netMarkKey(key);
  netSv();
  netRefreshChat(key);
  const drop=()=>{
    const arr=D.msgs[key]||[];const i=arr.indexOf(item);if(i>=0)arr.splice(i,1);
    netSv();
  };
  try{
    const payload={body:text};
    if(imageUrl)payload.imageUrl=imageUrl;
    if(audioUrl)payload.audioUrl=audioUrl;
    const r=await fetch("/api/messages/"+encodeURIComponent(target),{
      method:"POST",credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(payload),
    });
    const j=await netJson(r);
    if(r.status===404){
      // Destinataire inconnu du serveur : on repasse en mode démo local.
      drop();
      netRefreshChat(key);
      return {fallback:true};
    }
    if(r.status===401){
      drop();setSession(null);netRefreshChat(key);
      toast("Session expirée : reconnectez-vous pour envoyer des messages en ligne.");
      return {fallback:false,error:"unauthorized"};
    }
    if(!r.ok)throw new Error(j.error||"Envoi impossible");
    if(j.other)D.peers[key]=j.other.id;
    const arr=D.msgs[key]||[];
    const i=arr.indexOf(item);
    const saved={id:j.item.id,me:1,t:String(j.item.body||text),ts:new Date(j.item.createdAt).getTime()};
    if(j.item.imageUrl)saved.img=String(j.item.imageUrl); else if(imageUrl)saved.img=imageUrl;
    if(j.item.audioUrl)saved.aud=String(j.item.audioUrl); else if(audioUrl)saved.aud=audioUrl;
    if(i>=0)arr[i]=saved;else arr.push(saved);
    D.netLoaded[key]=1;
    netSv();
    netRefreshChat(key);
    syncList();
    return {ok:true,item:saved};
  }catch(e){
    drop();
    netRefreshChat(key);
    const inp=document.getElementById("mt");
    if(S.view==="chat"&&S.rid===key&&inp&&!inp.value)inp.value=text;
    toast("Message non envoyé : vérifiez votre connexion Internet puis réessayez.");
    return {fallback:false,error:e.message};
  }
}

// Pastille du nombre de messages non lus dans le menu latéral.
function badge(){
  const n=Object.values(D.unread||{}).reduce((a,b)=>a+(+b||0),0);
  document.querySelectorAll('#side .si[data-go="messages"]').forEach(b=>{
    const o=b.querySelector(".bd");if(o)o.remove();
    if(n)b.insertAdjacentHTML("beforeend",`<span class="bd" style="margin-left:auto">${n}</span>`);
  });
}

// Authentification serveur (comptes e-mail / mot de passe).
async function netLogin(email,password){
  const r=await fetch("/api/auth/login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
  return {r,j:await netJson(r)};
}
async function netRegister(payload){
  const r=await fetch("/api/auth/register",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  return {r,j:await netJson(r)};
}

async function afterRegister(email,password,account){
  const em=String(email||"").toLowerCase();
  if(!em.includes("@"))return null;
  const payload={name:account.nom||em,email:em,password,role:account.role==="Vendeur"?"Vendeur":"Acheteur",shopName:account.boutique||"",city:account.ville||D.ville||"Ouagadougou"};
  try{
    let {r,j}=await netRegister(payload);
    if(r.status===409){const lg=await netLogin(em,password);r=lg.r;j=lg.j;}
    if(r.ok&&j.user){setSession(j.user);markSrv(account,j.user);return j.user;}
    if(r.status===409)toast("Ce compte existe déjà en ligne avec un autre mot de passe.");
    else if(!r.ok)toast(j.error||"Compte créé sur cet appareil, mais pas encore en ligne.");
  }catch(e){toast("Compte créé sur cet appareil. Connexion en ligne indisponible pour le moment.");}
  return null;
}

async function afterLogin(account,password){
  const em=netEmailOf(account);
  if(!em){setSession(null);return null;}
  const payload={name:account.nom||em,email:em,password,role:account.role==="Vendeur"?"Vendeur":"Acheteur",shopName:account.boutique||"",city:account.ville||D.ville||"Ouagadougou"};
  try{
    let {r,j}=await netLogin(em,password);
    if(r.status===401){
      if(account.srv){
        // Compte déjà en ligne avec un autre mot de passe : pas de doublon.
        toast("Ce compte existe en ligne avec un autre mot de passe. Saisissez celui de votre inscription en ligne.");
        setSession(null);return null;
      }
      // Ancien compte local pas encore en ligne : on le crée avec le même mot de passe.
      const rg=await netRegister(payload);r=rg.r;j=rg.j;
      if(r.status===409){
        toast("Ce compte existe en ligne avec un autre mot de passe. Utilisez le mot de passe de votre inscription en ligne.");
        setSession(null);return null;
      }
    }
    if(r.ok&&j.user){setSession(j.user);markSrv(account,j.user);return j.user;}
    if(!r.ok)toast(j.error||"Connexion en ligne impossible pour le moment.");
  }catch(e){toast("Connexion en ligne impossible : vérifiez votre connexion Internet.");}
  return null;
}

// Connexion depuis un nouvel appareil : le compte existe en ligne mais pas encore ici.
async function loginRemote(email,password){
  try{
    const {r,j}=await netLogin(email,password);
    if(r.ok&&j.user)return j.user;
  }catch(e){}
  return null;
}

// Même empreinte locale que legacy/14-account-and-auth.js (h$sel$sha256).
const netPwHash=async p=>{const SB=window.crypto&&crypto.subtle;if(!SB)return p;const hx=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");const s=hx(crypto.getRandomValues(new Uint8Array(8)));return "h$"+s+"$"+hx(await SB.digest("SHA-256",new TextEncoder().encode(s+p)))};
// Compte déjà présent sur cet appareil et en ligne : le mot de passe a pu être changé ou
// réinitialisé sur un autre appareil (mot de passe oublié). On vérifie donc le mot de passe
// auprès du serveur avant la vérification locale ; s'il est bon, l'empreinte de cet appareil
// est mise à jour et la connexion normale continue. Hors ligne, la connexion locale reste possible.
let netLoginBusy=false,netLoginSkip=false;
document.addEventListener("click",async e=>{
  if(netLoginSkip)return;
  const b=e.target.closest('.ax [data-a="login"]');if(!b)return;
  const fid=document.getElementById("fid"),fpw=document.getElementById("fpw");if(!fid||!fpw)return;
  const em=fid.value.trim().toLowerCase();if(!em.includes("@"))return;
  const ac=D.acct&&D.acct[em];if(!ac||!ac.srv)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(netLoginBusy)return;netLoginBusy=true;
  const pw=fpw.value;
  let v;
  try{const {r,j}=await netLogin(em,pw);v={ok:r.ok&&!!(j&&j.user),user:j&&j.user||null,status:r.status,error:(j&&j.error)||""};}
  catch(x){v={ok:false,offline:true,status:0,error:""}}
  netLoginBusy=false;
  if(v.ok){
    ac.pw=await netPwHash(pw);ac.srv=v.user.id;if(window.MBF&&MBF.sv)MBF.sv();
    netLoginSkip=true;b.click();netLoginSkip=false;return;
  }
  if(v.offline){netLoginSkip=true;b.click();netLoginSkip=false;return}
  toast(v.error||(v.status===401||v.status===403?"Identifiant ou mot de passe incorrect":"Connexion en ligne impossible pour le moment. Réessayez dans un instant."));
},true);

// Un compte en ligne existe-t-il pour cette adresse ? (aucune donnée personnelle renvoyée)
async function lookupEmail(email){
  try{
    const r=await fetch("/api/auth/lookup",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({email})});
    const j=await netJson(r);
    return !!(r.ok&&j&&j.exists);
  }catch(e){return false;}
}

// Changement de mot de passe en ligne (session + mot de passe actuel exigés).
async function changePassword(current,next){
  try{
    const r=await fetch("/api/auth/password",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({current,next})});
    const j=await netJson(r);
    return {ok:r.ok,error:(j&&j.error)||""};
  }catch(e){return {ok:false,error:"Connexion Internet indisponible."};}
}

async function afterLogout(){
  try{await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});}catch(e){}
  setSession(null);
}

// Au chargement : si un cookie de session existe pour le compte local, on le retrouve.
function restore(){
  if(!D.user)return;
  fetch("/api/auth/me",{credentials:"same-origin",cache:"no-store"})
    .then(async r=>{
      if(!r.ok)return;
      const j=await netJson(r);const u=j&&j.user;
      if(!u||!u.id)return;
      if(netEmailOf(D.user)!==String(u.email||"").toLowerCase())return;
      if(!D.srv||D.srv.id!==u.id)setSession(u);
      syncList();
    }).catch(()=>{});
}

// Synchronisation périodique : 3,5 s dans une conversation ouverte, 20 s ailleurs.
let netChatRid="",netChatAt=0,netListAt=0,netBootFor="";
function netTick(){
  if(document.hidden||!netEnabled())return;
  const now=Date.now();
  if(S.view==="chat"&&S.rid){
    netChatRid=S.rid;netChatAt=now;syncChat(S.rid);
  }else if(now-netListAt>20000){
    netListAt=now;syncList();
  }
}
setInterval(netTick,3500);

const netRender0=render;
render=function(){
  netRender0();
  if(!netEnabled())return;
  const me=netSession();
  if(netBootFor!==me.id){netBootFor=me.id;netListAt=Date.now();syncList();}
  const now=Date.now();
  if(S.view==="chat"&&S.rid){
    if(netChatRid!==S.rid||now-netChatAt>1500){netChatRid=S.rid;netChatAt=now;syncChat(S.rid);}
  }else{
    netChatRid="";
    if(S.view==="messages"&&now-netListAt>1500){netListAt=now;syncList();}
  }
  badge();
};

window.MBFNet={
  enabled:netEnabled,
  session:netSession,
  setSession,
  send,
  syncChat,
  syncList,
  afterRegister,
  afterLogin,
  afterLogout,
  loginRemote,
  lookupEmail,
  changePassword,
  peerKey:key=>(D.peers&&D.peers[key])||null,
  wipe:netWipeSecret,
};

restore();
}
