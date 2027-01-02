// 39 — Annonces, panier et commandes branchés sur le serveur (Neon).
// • Les comptes en ligne (e-mail, mot de passe, Google) ont leur catalogue,
//   leurs annonces et leurs commandes dans la base : ce qu'un vendeur publie
//   ici est visible par tous les acheteurs, et une commande apparaît chez le
//   vendeur ET chez l'acheteur. Les boutiques de démonstration (sans compte
//   en ligne) restent en local, comme avant.
// • On ne garde jamais de dataURL dans D : les photos vont sur le serveur
//   (/api/uploads) et on ne stocke que l'URL renvoyée.
{
const mnet=()=>!!(window.MBFNet&&window.MBFNet.enabled());
const mjson=async r=>{try{return await r.json()}catch(e){return {}}};

/* ── État local (mbf2) ──────────────────────────────────────────────── */
D.srvSig=D.srvSig||{};      // signatures de synchro (cat / mine / ord / rec)
D.srvOld=D.srvOld||{};      // prix barré local (promotions vendeur)
D.srvPrice=D.srvPrice||{};  // prix serveur de référence par annonce
D.srvStock=D.srvStock||{};  // stock serveur de référence par annonce
const mIsUuid=id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id||""));

/* ── Cartographie rayon ─────────────────────────────────────────────── */
const RMAP={};(R||[]).forEach(r=>{RMAP[r.id]=r});
const mCat=id=>{const s=String(id||"");if(RMAP[s])return s;return"gadgets"};

/* ── Alignement de la boutique du compte ───────────────────────────── */
const mShop=()=>{
  if(!D.user||!D.srv)return;
  const ukey=()=>D.user.key||D.user.email;
  const sh=D.srv.shopName;
  if(sh&&D.user.boutique==null){D.user.boutique=sh;const a=D.acct[ukey()];if(a&&a.boutique==null)a.boutique=sh}
};

/* ── Enrichissement produit (objet partagé par P et D.ads) ────────── */
const mProd=id=>P.find(p=>String(p.id)==String(id));
const mEnrich=o=>{
  const id=String(o.id),old=mProd(id);
  const imgs=Array.isArray(o.imageKeys)&&o.imageKeys.length?o.imageKeys.slice(0,8):[];
  const a={
    srv:1,id,i:"srv-"+id,sid:o.shopId,
    imgs,img:imgs[0]||A("assets/rayons/rayon-"+mCat(o.category)+".webp"),
    n:o.title||"",d:o.description||"",r:mCat(o.category),c:o.city||D.ville,
    p:o.price||0,v:o.shopName||"Boutique",s:5,t:"Neuf",
    st:o.status=="active"?"En ligne":"Pause",
    video:o.videoUrl||""
  };
  ASSETS["assets/produits/"+a.i+".webp"]=a.img;
  D.srvPrice[id]=o.price||0;
  D.srvStock[id]=o.stock!=null?o.stock:undefined;
  if(old){Object.keys(old).forEach(k=>{if(!(k in a))a[k]=old[k]})}
  a.srv=1;a.id=id;a.i="srv-"+id;a.sid=o.shopId;
  if(D.srvOld[id]){a.old=D.srvOld[id];a.p=Math.round(D.srvPrice[id]*.9)}else{a.p=D.srvPrice[id];delete a.old}
  a.stock=D.srvStock[id];
  const pi=P.findIndex(p=>String(p.id)==id);
  if(pi>=0)P[pi]=a;else if(!P.some(p=>String(p.id)==id))P.push(a);
  const ai=D.ads.findIndex(x=>String(x.id)==id);
  if(ai>=0)D.ads[ai]=a;else D.ads.push(a);
  return a;
};
/* Retire une annonce serveur qui a disparu du catalogue (supprimée ou non active). */
const mDrop=id=>{
  id=String(id);
  const pi=P.findIndex(p=>String(p.id)==id);if(pi>=0)P.splice(pi,1);
  const ai=D.ads.findIndex(x=>String(x.id)==id);if(ai>=0)D.ads.splice(ai,1);
  delete D.srvPrice[id];delete D.srvOld[id];delete D.srvStock[id];
  delete ASSETS["assets/produits/srv-"+id+".webp"];
};

/* ── Fetch catalogue public (actifs seulement) ──────────────────────── */
let mPubBusy=0;
const mPub=async()=>{
  if(!mnet()||mPubBusy)return;
  mPubBusy=1;
  try{
    const r=await fetch("/api/products?limit=100",{credentials:"same-origin",cache:"no-store"});
    if(r.status===401){if(window.MBFNet)MBFNet.setSession(null);mPurge();return}
    if(!r.ok)return;
    const j=await mjson(r),items=Array.isArray(j.items)?j.items:[];
    const sig=items.map(o=>o.id+"|"+o.price+"|"+(o.stock==null?"":o.stock)).join(",");
    if(sig==D.srvSig.pub)return;
    const seen=new Set(items.map(o=>String(o.id)));
    P.filter(p=>p.srv&&mIsUuid(p.id)).forEach(p=>{if(!seen.has(String(p.id)))mDrop(p.id)});
    items.forEach(o=>mEnrich(o));
    D.srvSig.pub=sig;MBF.sv();mSafe();
  }catch(e){}
  mPubBusy=0;
};

/* ── Fetch « mes annonces » (tous statuts, toutes boutiques) ──────── */
let mMineBusy=0;
const mMine=async()=>{
  if(!mnet()||!D.user||mMineBusy)return;
  mMineBusy=1;
  try{
    const r=await fetch("/api/products?mine=1&limit=100",{credentials:"same-origin",cache:"no-store"});
    if(r.status===401){if(window.MBFNet)MBFNet.setSession(null);mPurge();return}
    if(!r.ok)return;
    const j=await mjson(r),items=Array.isArray(j.items)?j.items:[];
    const sig=items.map(o=>o.id+"|"+(o.status||"")+"|"+o.price+"|"+(o.stock==null?"":o.stock)).join(",");
    if(sig==D.srvSig.mine)return;
    const seen=new Set(items.map(o=>String(o.id)));
    // Les annonces « mes annonces » du serveur qui ne sont plus là sont retirées de D.ads.
    D.ads.filter(a=>a.srv&&mIsUuid(a.id)).forEach(a=>{if(!seen.has(String(a.id))){const i=D.ads.indexOf(a);if(i>=0)D.ads.splice(i,1)}});
    items.forEach(o=>{
      const a=mEnrich(o);
      // Seul le flux « mine » gère les annonces non actives (en pause).
      if(o.status!="active"){const pi=P.findIndex(p=>String(p.id)==String(o.id));if(pi>=0)P.splice(pi,1)}
    });
    D.srvSig.mine=sig;MBF.sv();mSafe();
  }catch(e){}
  mMineBusy=0;
};

/* ── Fetch commandes (mes achats / reçues) ─────────────────────────── */
let mOrdBusy={send:0,recv:0};
const mMap=o=>{
  const s={"En attente":"Envoyée","Confirmée":"Confirmée","Livrée":"Terminée","Annulée":"Annulée"}[o.status]||o.status;
  return s;
};
const mOrders=async(recv)=>{
  if(!mnet()||!D.user)return;
  if(mOrdBusy[recv?"recv":"send"])return;
  mOrdBusy[recv?"recv":"send"]=1;
  try{
    const r=await fetch("/api/orders"+(recv?"?received=1":""),{credentials:"same-origin",cache:"no-store"});
    if(r.status===401){if(window.MBFNet)MBFNet.setSession(null);mPurge();return}
    if(!r.ok)return;
    const j=await mjson(r),items=Array.isArray(j.items)?j.items:[];
    const known=new Set(D.orders.filter(o=>o.srvOrder).map(o=>String(o.id)));
    const seen=new Set(items.map(o=>String(o.id)));
    // Commandes serveur disparues du serveur : on les retire de D.orders.
    D.orders.forEach((o,i)=>{if(o.srvOrder&&mIsUuid(o.id)&&!seen.has(String(o.id)))D.orders.splice(i,1)});
    // Fusion : on ne touche que les entrées srvOrder (indices valides par id).
    items.forEach(o=>{
      const id=String(o.id);
      const dl=o.payment&&o.payment.delivery;
      const o2={
        srvOrder:1,id,
        sid:o.shopId,
        no:"LGK-"+id.slice(0,8).toUpperCase(),
        d:new Date(o.createdAt).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"}),
        ts:new Date(o.createdAt).getTime(),
        v:o.shopName||"Boutique",
        l:(o.items||[]).map(x=>({n:x.title||"",q:x.qty,p:x.price,pid:x.productId})),
        t:o.total||0,
        s:mMap(o),
        b:recv?(o.buyer&&o.buyer.name?o.buyer.name:"Client"):(D.user&&D.user.nom),
        pay:o.payment&&o.payment.provider=="Cash"?"Paiement à la livraison":(o.payment&&o.payment.provider||"Paiement à convenir")
      };
      if(dl){o2.liv=dl.method;o2.adr=[dl.quarter,dl.city].filter(Boolean).join(", ")+(dl.landmark?" ("+dl.landmark+")":"");o2.tel=dl.phone}
      const i=D.orders.findIndex(x=>String(x.id)==id);
      if(i>=0)D.orders[i]=Object.assign(D.orders[i],o2,{no:D.orders[i].no||o2.no});
      else D.orders.unshift(o2);
    });
    D.srvSig[recv?"rec":"ord"]=items.map(o=>o.id+"|"+o.status).join(",");
    MBF.sv();mSafe();
  }catch(e){}
  mOrdBusy[recv?"recv":"send"]=0;
};

/* ── Purge (changement de session / déconnexion / 401) ─────────────── */
const mPurge=()=>{
  D.orders=D.orders.filter(o=>!o.srvOrder);
  D.ads=D.ads.filter(a=>!a.srv);
  P.filter(p=>p.srv&&mIsUuid(p.id)).forEach(p=>mDrop(p.id));
  Object.keys(S.cart||{}).forEach(id=>{const p=mProd(id);if(!p)delete S.cart[id]});
  D.srvSig={};D.srvOld={};D.srvPrice={};D.srvStock={};
  save();MBF.sv();
};

/* ── Re-rend prudent ────────────────────────────────────────────────── */
const mSafeViews=new Set(["home","rayons","rayon","search","favs","boutiques","boutique","annonces","vendre","recues","tableau","stock","produit","commande"]);
const mSafe=()=>{
  if(document.querySelector("dialog[open]"))return;
  if($("#m")&&$("#m").open)return;
  if($("#dg")&&$("#dg").open)return;
  if($("#cd")&&$("#cd").open)return;
  if($("#cart")&&$("#cart").classList.contains("open"))return;
  const ae=document.activeElement;if(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName))return;
  if(!mSafeViews.has(S.view))return;
  const y=scrollY;render();scrollTo({top:y});
};

/* ── Détection de changement de session ────────────────────────────── */
let mLastSrvId=D.srv&&D.srv.id;
const mTick=()=>{
  const id=D.srv&&D.srv.id;
  if(id==mLastSrvId)return;
  mLastSrvId=id;
  mPurge();
  mShop();
  if(id){mPub();mMine();mOrders(false);mOrders(true)}
};
setInterval(mTick,2500);

/* ── Polling (pause si onglet caché) ───────────────────────────────── */
let mT={pub:0,mine:0,ord:0,rec:0};
const mPoll=()=>{
  if(document.hidden||!mnet())return;
  const n=Date.now();
  if(S.view=="annonces"||S.view=="vendre"){if(n-mT.mine>30000){mT.mine=n;mMine()}}
  if(S.view=="panier"||S.view=="commande"||S.view=="home"){if(n-mT.pub>45000){mT.pub=n;mPub()}}
  if(S.view=="commandes"){if(n-mT.ord>20000){mT.ord=n;mOrders(false)}}
  if(S.view=="recues"||S.view=="tableau"){if(n-mT.rec>25000){mT.rec=n;mOrders(true)}}
};
setInterval(mPoll,5000);

/* ── Sync immédiate à l'entrée des vues (wrapper render) ──────────── */
const mR0=render;
render=function(){
  mR0();
  if(!D.user)return;
  mShop();
  const v=S.view;
  if(v=="annonces"||v=="vendre")mMine();
  else if(v=="panier"||v=="commande")mPub();
  else if(v=="commandes")mOrders(false);
  else if(v=="recues"||v=="tableau")mOrders(true);
};

/* ── V.commandes (override complet du legacy 12) ───────────────────── */
const mOList=()=>{
  const q=(S.oq||"").toLowerCase(),tab=S.ot||"Toutes";
  const l=D.orders.map((o,i)=>({o,i})).filter(({o})=>{
    if(o.srvOrder&&!o.srvRole)return false;
    if(o.srvRole=="recv"&&!(D.srv&&o.userId&&o.userId==D.srv.id))return false;
    const okT=tab=="Toutes"||(tab=="En cours"&&["Envoyée","Confirmée","Expédiée"].includes(o.s))||(tab=="Terminées"&&o.s=="Terminée")||(tab=="Annulées"&&o.s=="Annulée");
    if(!okT)return false;
    return(o.v+" "+o.no+" "+o.l.map(x=>x.n).join(" ")).toLowerCase().includes(q);
  });
  const ST=["Envoyée","Confirmée","Expédiée","Terminée"],ini=n=>(n||"?")[0].toUpperCase()+((n||"")[1]||"").toLowerCase();
  return l.length?l.map(({o,i})=>{const k=ST.indexOf(o.s);
    return '<div class="cb"><div style="display:flex;align-items:center;gap:12px"><b style="width:40px;height:40px;border-radius:50%;background:var(--soft);color:var(--pri);display:grid;place-items:center">'+ini(o.v)+'</b><span style="flex:1">'+esc(o.v)+'</span><span class="pl">'+o.s+'</span></div>'
    +'<div style="color:var(--mut);font-size:.88rem;margin:16px 0 14px">N° '+esc(o.no||"—")+' · '+esc(o.d||"")+'</div>'
    +o.l.map(x=>'<div style="font-weight:600;font-size:.88rem;margin-top:8px">• '+x.q+'× '+esc(x.n)+'</div>').join("")
    +'<div class="bars">'+ST.map((_,j)=>'<i class="'+(j<=(k<0?0:k)?"on":"")+'"></i>').join("")+'</div>'
    +'<div class="bl">'+ST.map((s,j)=>'<span class="'+(j==(k<0?0:k)?"on":"")+'">'+s+'</span>').join("")+'</div>'
    +'<div style="display:flex;gap:22px;align-items:center;margin-top:22px"><button class="btn o" data-x="chat" data-v="'+esc(o.v)+'">'+I("msg",16)+' Discussion</button>'
    +(o.srvOrder&&o.srvRole!="recv"&&o.s=="Envoyée"?'<button data-x="cancel" data-v="'+i+'" style="color:#e11d48;font-weight:600">Annuler</button>':"")
    +'</div></div>'
  }).join(""):empty("Aucune commande","Vos demandes envoyées aux vendeurs apparaîtront ici.",exploreBtn);
};
const mCmd=()=>`<h1 style="font-size:2rem;font-weight:800;letter-spacing:-.02em">Mes commandes</h1><p style="color:var(--mut);margin:2px 0 20px">Retrouvez toutes vos demandes, au même endroit.</p><div class="tb">${["Toutes","En cours","Terminées","Annulées"].map(t=>'<button data-k="ot" data-v="'+t+'" class="'+((S.ot||"Toutes")==t?"on":"")+'">'+t+'</button>').join("")}</div><div class="search" style="max-width:none;margin-bottom:18px;padding-left:20px;background:var(--card)">${I("search",18)}<input id="oq" placeholder="Rechercher une commande" value="${esc(S.oq||"")}" aria-label="Rechercher une commande"></div><div id="ol">${mOList()}</div>`;
if(V.commandes){const c0=V.commandes;V.commandes=()=>need(()=>{mOrders(false);return mCmd()})}

/* ── V.recues / V.tableau : commandes reçues (vendeur) ─────────────── */
if(V.recues){const r0=V.recues;V.recues=()=>need(()=>{mOrders(true);return r0()})}

/* ── #oq : interception avant le legacy 12 ─────────────────────────── */
document.addEventListener("input",e=>{
  if(e.target&&e.target.id=="oq"){S.oq=e.target.value;const ol=$("#ol");if(ol)ol.innerHTML=mOList()}
},true);

/* ── Favoris / comparateur / « Mettre de côté » : UUID ─────────────── */
window.addEventListener("click",e=>{
  const f=e.target.closest('[data-f]');
  if(f&&f.classList.contains("fav")&&mProd(f.dataset.f)){
    e.stopImmediatePropagation();e.preventDefault();
    const id=String(f.dataset.f);
    const i=(S.fav||[]).indexOf(id);
    if(i<0)S.fav.push(id);else S.fav.splice(i,1);
    save();badges();toast(i<0?"Ajouté aux favoris":"Retiré des favoris");mSafe();
    return;
  }
  const c=e.target.closest('[data-x="cmp"]');
  if(c&&mProd(c.dataset.v)){
    e.stopImmediatePropagation();e.preventDefault();
    const id=String(c.dataset.v);
    if(!(D.cmp||[]).includes(id)){if((D.cmp||[]).length>=4)return toast("4 produits maximum");(D.cmp=D.cmp||[]).push(id)}
    MBF.sv();closeAll();go("compare");
    return;
  }
  const later=e.target.closest('[data-jc="later"]');
  if(later&&mProd(later.dataset.v)){
    e.stopImmediatePropagation();e.preventDefault();
    const id=String(later.dataset.v);
    if(!(S.fav||[]).includes(id))(S.fav=S.fav||[]).push(id);
    delete S.cart[id];save();badges();toast("Mis de côté dans vos favoris");mSafe();
    return;
  }
},true);

/* ── Édition d'une annonce serveur (data-j="edit") ─────────────────── */
document.addEventListener("click",e=>{
  const t=e.target.closest('[data-j="edit"]');if(!t)return;
  const id=String(t.dataset.v);const a=D.ads.find(x=>String(x.id)==id);
  if(!a||!a.srv)return;
  e.stopImmediatePropagation();e.preventDefault();
  S.pv={step:2,r:a.r,n:a.n,p:D.srvPrice[id]!=null?D.srvPrice[id]:a.p,c:a.c,d:a.d||"",t:a.t||"Neuf",g:a.g?1:0,min:a.min,imgs:(a.imgs||[]).slice(),a:a.a||{},video:a.video||"",edit:id,srv:1};
  go("vendre");
},true);

/* ── Photos du flux vendeur : upload serveur (jamais de dataURL dans D) ── */
const mUpload=(f,name)=>new Promise((ok,ko)=>{
  const fd=new FormData();fd.append("file",f,name||f.name);
  fetch("/api/uploads",{method:"POST",credentials:"same-origin",body:fd})
    .then(async r=>{const j=await mjson(r);if(!r.ok)ko(new Error(j.error||"upload"));ok(j.url)})
    .catch(ko);
});
const mIsDataUrl=s=>typeof s=="string"&&s.startsWith("data:");
const mBlobFromDataUrl=async s=>{
  const r=await fetch(s);return await r.blob();
};
document.addEventListener("change",async e=>{
  const t=e.target;if(t.id!="ph"||!t.files||!t.files.length)return;
  const v=S.pv;if(!v)return;
  const srvFlow=mnet();
  if(!srvFlow)return;
  e.stopImmediatePropagation();e.preventDefault();
  const imgs=v.imgs=v.imgs||[];
  const room=3-imgs.length;
  for(const f of[...t.files].slice(0,room)){
    if(f.size>4e6)return toast("Photo trop lourde (4 Mo maximum)");
    try{
      const url=await mUpload(f);
      imgs.push(url);
      MBF.sv();
      if(S.view=="vendre"&&S.pv==v)render_keep();
      toast("Photo ajoutée");
    }catch(err){toast("Photo non envoyée : "+(err.message||"réessayez"))}
  }
  t.value="";
},true);

/* ── Publication / édition (data-q="pub") : interception avant le legacy ── */
document.addEventListener("click",async e=>{
  const t=e.target.closest('[data-q="pub"]');if(!t)return;
  const v=S.pv;if(!v)return;
  /* Édition d'une annonce serveur : PATCH (images seulement si nouvelles photos). */
  if(v.edit&&v.srv){
    e.stopImmediatePropagation();e.preventDefault();
    const a=D.ads.find(x=>String(x.id)==String(v.edit));if(!a)return;
    const body={};
    if((v.n||"").trim()&&v.n!=a.n)body.title=v.n.trim();
    if(v.c&&v.c!=a.c)body.city=v.c;
    if(v.d!=null&&v.d!==a.d)body.description=v.d;
    if(v.t)body.t=v.t;
    if(v.g!=null)body.g=v.g?1:0;if(v.min!=null)body.min=v.min;
    const np=+v.p;if(np>0&&np!==D.srvPrice[String(v.edit)])body.price=np;
    if(v.stock!=null&&v.stock!==""&&v.stock!==a.stock)body.stock=+v.stock;
    if((v.imgs||[]).length&&(JSON.stringify(v.imgs)!=JSON.stringify(a.imgs||[])))body.imageKeys=await Promise.all(v.imgs.map(u=>mIsDataUrl(u)?mUpload(await mBlobFromDataUrl(u),"photo.webp"):u));
    if(v.video&&mIsDataUrl(v.video))body.videoUrl=await mUpload(await mBlobFromDataUrl(v.video),"video.webm");
    else if(v.video&&v.video!==a.video)body.videoUrl=v.video;
    else if(!v.video&&a.video)body.videoUrl="";
    if(!Object.keys(body).length)return toast("Rien à modifier");
    try{
      const r=await fetch("/api/products/"+encodeURIComponent(v.edit),{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const j=await mjson(r);if(!r.ok)throw new Error(j.error||"modif");
      delete D.srvOld[String(v.edit)];
      mEnrich(j.item||Object.assign({},j.item,{id:v.edit}));
      MBF.sv();toast("Annonce modifiée");S.pv=null;go("annonces");mMine();
    }catch(err){toast("Modification impossible : "+(err.message||"réessayez"))}
    return;
  }
  /* Création : compte en ligne → POST ; boutique de démo → legacy. */
  if(!v.edit&&mnet()&&D.user){
    e.stopImmediatePropagation();e.preventDefault();
    const imgs=(v.imgs||[]).filter(Boolean).slice(0,8);
    const body={
      title:(v.n||"").trim(),description:v.d||"",price:+v.p||0,category:v.r||"divers",
      city:v.c||D.ville,stock:+v.stock||((v.var&&v.var.length)?v.var.reduce((x,y)=>x+(+y.stock||0),0):1)
    };
    if(imgs.length)body.imageKeys=await Promise.all(imgs.map(u=>mIsDataUrl(u)?mUpload(await mBlobFromDataUrl(u),"photo.webp"):u));
    if(v.video&&mIsDataUrl(v.video))body.videoUrl=await mUpload(await mBlobFromDataUrl(v.video),"video.webm");
    else if(v.video&&!mIsDataUrl(v.video))body.videoUrl=v.video;
    if(!body.title||!(body.price>0))return toast("Indiquez un titre et un prix");
    try{
      const r=await fetch("/api/products",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const j=await mjson(r);if(!r.ok)throw new Error(j.error||"pub");
      const o=j.item||{};
      mEnrich(o);
      MBF.sv();toast("Annonce publiée");S.pv=null;go("annonces");mMine();
    }catch(err){toast("Publication impossible : "+(err.message||"réessayez"))}
    return;
  }
},true);

/* ── Statuts de commande vendeur + annulation acheteur ─────────────── */
const mStatusMap={"Confirmée":"Confirmée","Expédiée":"Livrée","Terminée":"Livrée","Annulée":"Annulée"};
document.addEventListener("click",async e=>{
  const st=e.target.closest('[data-y="st"]');
  if(st&&st.dataset.v){
    const[i,s]=st.dataset.v.split("|");const o=D.orders[+i];
    if(o&&o.srvOrder){
      e.stopImmediatePropagation();e.preventDefault();
      const to=mStatusMap[s]||s;
      const orig=o.s;
      try{
        const r=await fetch("/api/orders/"+encodeURIComponent(o.id),{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:to})});
        const j=await mjson(r);if(!r.ok)throw new Error(j.error||"statut");
        o.s=to;MBF.sv();toast("Commande "+s.toLowerCase());mSafe();
      }catch(err){o.s=orig;toast("Statut non mis à jour : "+(err.message||"réessayez"))}
      return;
    }
  }
  const cx=e.target.closest('[data-x="cancel"]');
  if(cx&&cx.dataset.v!=null&&S.view=="commandes"){
    const o=D.orders[+cx.dataset.v];
    if(o&&o.srvOrder&&o.srvRole!="recv"){
      e.stopImmediatePropagation();e.preventDefault();
      const orig=o.s;
      try{
        const r=await fetch("/api/orders/"+encodeURIComponent(o.id),{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:"Annulée"})});
        const j=await mjson(r);if(!r.ok)throw new Error(j.error||"annul");
        o.s="Annulée";MBF.sv();toast("Commande annulée");mSafe();
      }catch(err){o.s=orig;toast("Annulation impossible : "+(err.message||"réessayez"))}
      return;
    }
  }
},true);

/* ── Checkout : commande serveur (groupée par boutique) ────────────── */
document.addEventListener("click",async e=>{
  const c=e.target.closest('[data-jc="confirm"]');
  if(!c||!c.closest("#app"))return;
  if(S.view!="commande")return;
  const srvIds=Object.keys(S.cart||{}).filter(id=>{const p=mProd(id);return p&&p.srv});
  if(!srvIds.length)return; // panier 100 % local : le legacy 29 + 12 gèrent tout.
  e.stopImmediatePropagation();e.preventDefault();

  const gv=i=>{const el=document.getElementById(i);return el?el.value.trim():""};
  const nom=gv("ckn"),tel=gv("ckt").replace(/\D/g,""),ville=gv("ckv")||D.ville||"Ouagadougou",q=gv("ckq"),rep=gv("ckr");
  const pay=S.pay&&S.pay!="À convenir"?S.pay:"Orange Money";
  const liv=document.querySelector('[data-jc="liv"].on')?document.querySelector('[data-jc="liv"].on').dataset.v:"dom";
  const foc=(id,t)=>{toast(t);const el=document.getElementById(id);if(el){el.focus();el.classList.add("jcerr");el.scrollIntoView({block:"center",behavior:"smooth"});setTimeout(()=>el.classList.remove("jcerr"),2500)}};
  if(!nom)return foc("ckn","Indiquez votre nom");
  if(tel.length<8)return foc("ckt","Indiquez un numéro de téléphone valide (8 chiffres)");
  if(liv=="dom"&&!q)return foc("ckq","Indiquez votre quartier pour la livraison");

  const adr=[q,ville].filter(Boolean).join(", ")+(rep?" ("+rep+")":"");

  // 1) Articles non serveur : commande locale (réplique du legacy 12).
  const localIds=Object.keys(S.cart).filter(id=>{const p=mProd(id);return p&&!p.srv});
  const last=[];
  if(localIds.length){
    const g={};localIds.forEach(id=>{const p=mProd(id);(g[p.v]=g[p.v]||[]).push({n:p.n,q:S.cart[id],p:p.p})});
    Object.entries(g).forEach(([vv,l])=>{
      const o={no:"LGK-L",d:new Date().toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"}),v:vv,l,t:l.reduce((a,x)=>a+x.p*x.q,0),s:"Envoyée",b:D.user?D.user.nom:"",pay,liv,adr,tel};
      D.orders.unshift(o);
      (D.msgs[vv]=D.msgs[vv]||[]).push({me:1,ts:Date.now(),t:"Bonjour, je souhaite commander : "+l.map(x=>x.q+"× "+x.n).join(", ")+" ("+fmt(o.t)+"). Ville : "+ville+"."});
      last.push(o);
    });
  }
  // 2) Articles serveur : un POST par boutique.
  const byShop={};srvIds.forEach(id=>{const p=mProd(id);byShop[p.v]=byShop[p.v]||[];byShop[p.v].push({productId:p.id,qty:S.cart[id]})});
  let ok=0;
  for(const[vn,items]of Object.entries(byShop)){
    const delivery={name:nom,phone:tel,city:ville,quarter:q,landmark:rep,address:"",method:liv,note:""};
    try{
      const r=await fetch("/api/orders",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({items,provider:pay,delivery})});
      const j=await mjson(r);if(!r.ok)throw new Error(j.error||"cmd");
      const it=j.item||{};
      items.forEach(x=>delete S.cart[x.productId]);save();badges();
      const shop=(j.shop&&j.shop.name)||vn;
      const txt="Bonjour, je viens de passer la commande "+it.id+" ("+items.map(x=>x.qty+"×").join(" ")+" article(s)) — total "+(it.total||0)+" F CFA. "+(liv=="dom"?"Adresse : "+nom+", "+adr+". Tél : "+tel:".":"Je viendrai retirer la commande à la boutique. Tél : "+tel+".")+" Paiement souhaité : "+(it.payment&&it.payment.provider=="Cash"?"à la livraison":pay)+".
      if(window.MBFNet&&mnet())window.MBFNet.send(shop,txt);
      (D.msgs[shop]=D.msgs[shop]||[]).push({me:1,ts:Date.now(),t:txt});
      MBF.note("Commande envoyée à "+shop);ok++;
      last.push({no:it.id,v:shop,l:(it.items||[]).map(x=>({n:x.title,q:x.qty,p:x.price})),t:it.total||0,s:"Envoyée",d:new Date(it.createdAt).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"}),liv,adr,tel,pay:it.payment&&it.payment.provider=="Cash"?"Paiement à la livraison":pay});
    }catch(err){
      toast("Commande chez "+vn+" non envoyée : "+(err.message||"réessayez"));
    }
  }
  if(ok>0||localIds.length>0){
    D.ville=ville;S.pay=pay;MBF.sv();
    S.last=last;S.promo=null;save();badges();
    go("confirmation");
  }
},true);

/* ── Stock / prix : PATCH débouncé ─────────────────────────────────── */
const mPatchQueue={};
const mPatchProduct=(id,body,then)=>{
  if(!mnet())return;
  clearTimeout(mPatchQueue[id]);
  mPatchQueue[id]=setTimeout(()=>{
    fetch("/api/products/"+encodeURIComponent(id),{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})
      .then(async r=>{const j=await mjson(r);if(!r.ok)throw new Error(j.error||"patch");then&&then(j.item)})
      .catch(err=>{toast("Mise à jour impossible : "+(err.message||"réessayez"))});
  },600);
};
document.addEventListener("change",e=>{
  const t=e.target;if(!t||!t.dataset||t.dataset.zv!="qty")return;
  const id=String(t.dataset.v);const p=mProd(id);if(!p||!p.srv)return;
  const nv=t.value===""?0:+t.value;
  if(nv===(D.srvStock[id]!=null?D.srvStock[id]:0))return;
  mPatchProduct(id,{stock:nv},it=>{if(it){mEnrich(it);MBF.sv()}});
},false);
document.addEventListener("click",e=>{
  const t=e.target.closest('[data-zv="inc"],[data-zv="dec"]');if(!t)return;
  const id=String(t.dataset.v);const p=mProd(id);if(!p||!p.srv)return;
  const nv=Math.max(0,(p.stock!=null?p.stock:0)+(t.dataset.zv=="inc"?1:-1));
  mPatchProduct(id,{stock:nv},it=>{if(it){mEnrich(it);MBF.sv()}});
},false);
// Prix éditable (06-seller-listings) : on intercepte le commit (focusout).
window.addEventListener("focusout",e=>{
  const t=e.target;if(!(t&&t.classList&&t.classList.contains("xpi")))return;
  const id=String(t.dataset.v||"");const p=mProd(id);if(!p||!p.srv)return;
  const nv=parseInt(String(t.value).replace(/\D/g,""),10);
  if(nv>0&&nv!==D.srvPrice[id]){
    mPatchProduct(id,{price:nv},it=>{if(it){mEnrich(it);MBF.sv();toast("Prix mis à jour")}});
  }
},false);

/* ── Centre vendeur : exclure les annonces serveur des campagnes ──── */
// Les campagnes de la plateforme ne doivent jamais toucher le prix/old des
// annonces serveur : le prix serveur de référence est dans D.srvPrice et la
// promotion locale dans D.srvOld. On filtre donc les annonces serveur hors
// des listes de produits et on nettoie au passage les pids / campo / live.
if(window.MBF.camps&&window.MBF.camps.applyC){
  const _39c=window.MBF.camps.applyC;
  window.MBF.camps.applyC=function(){
    const r=_39c();
    const srvIds=new Set(Object.keys(D.srvPrice||{}));
    if(r)Object.keys(r).forEach(id=>{if(srvIds.has(id))delete r[id]});
    Object.keys(D.campo||{}).forEach(id=>{if(srvIds.has(id))delete D.campo[id]});
    Object.entries(D.camp||{}).forEach(([s,l])=>(l||[]).forEach(j=>{
      if(Array.isArray(j.pids))j.pids=j.pids.filter(x=>!srvIds.has(String(x)))
    }));
    return r;
  };
}
// myP() de 23-centre-vendeur : on retire les produits srv de la liste.
// (on ne peut pas patcher la closure, on patche donc l'objet MBF.sv pour
//  forcer le filtrage après chaque mise à jour, et on nettoie au démarrage.)
const mStripSrvFromCamps=()=>{
  const srvIds=new Set();P.forEach(p=>{if(p.srv)srvIds.add(String(p.id))});
  Object.entries(D.camp||{}).forEach(([s,l])=>(l||[]).forEach(j=>{
    if(Array.isArray(j.pids))j.pids=j.pids.filter(x=>!srvIds.has(String(x)))
  }));
  Object.keys(D.campo||{}).forEach(id=>{if(srvIds.has(id))delete D.campo[id]});
};
mStripSrvFromCamps();

/* ── Démarrage ──────────────────────────────────────────────────────── */
mShop();mPub();mMine();mOrders(false);mOrders(true);
}
