// Centre juridique (V.legal), pied de page du site et choix du pays (8 pays UEMOA).
{
const LG=()=>window.MBF_LEGAL||[],LEGc=()=>window.MBF_LEG||{};
const fill=s=>{const L=LEGc(),m={B:esc(BRAND),S:L.societe,F:L.forme,CAP:L.capital,RCCM:L.rccm,IFU:L.ifu,SIEGE:L.siege,MAIL:L.email,DPO:L.dpo,LEGAL:L.legal,TEL:L.tel,DIR:L.dir,VILLE:L.ville};
 return String(s).replace(/\{([A-Z]+)\}/g,(a,k)=>m[k]==null?a:m[k]).replace(/\[([^\]<>]{2,80})\]/g,'<span class="lgph" title="À compléter">[$1]</span>')};
const slug=t=>t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const GR=["Utilisation du site","Acheter","Vendre","Vos données","Gagner de l’argent","Aide"];
let lq="";
const hub=()=>{const L=LG(),q=lq.trim().toLowerCase();
 const hit=d=>!q||(d.t+" "+d.s+" "+d.intro+" "+d.sec.map(x=>x[0]+" "+x[1]).join(" ")).toLowerCase().includes(q);
 return '<div class="lgw"><div class="lghd"><p class="lgk">'+I("shield",16)+' Centre juridique</p><h1>Conditions, politiques et informations légales</h1><p>Toutes les règles qui encadrent l’utilisation de '+esc(BRAND)+', expliquées simplement. Dernière mise à jour : '+LEGc().maj+'.</p>'
 +'<label class="lgsr">'+I("search",18)+'<input id="lgq" type="search" placeholder="Rechercher : retour, remboursement, données, enchère…" value="'+esc(lq)+'"></label></div>'
 +GR.map(g=>{const ds=L.filter(d=>d.g==g&&hit(d));return ds.length?'<section class="lgg"><h2>'+g+'</h2><div class="lggr">'+ds.map(d=>'<button class="lgc" data-lg="'+d.id+'"><i>'+I(d.ic,20)+'</i><b>'+fill(d.t)+'</b><span>'+fill(d.s)+'</span></button>').join("")+'</div></section>':""}).join("")
 +(L.some(hit)?"":'<p class="lgnone">Aucun résultat pour « '+esc(lq)+' ».</p>')
 +'<div class="lghelp"><div><b>Une question sur ces règles ?</b><span>Écrivez-nous à '+fill("{MAIL}")+'. Pour vos données personnelles : '+fill("{DPO}")+'.</span></div></div></div>'};
const doc=d=>{const L=LG(),i=L.indexOf(d),pv=L[i-1],nx=L[i+1];
 return '<div class="lgw lgdoc"><nav class="lgbc"><a data-go="legal">Centre juridique</a> '+I("chevr",14)+' <span>'+fill(d.t)+'</span></nav>'
 +'<div class="lgcols"><aside class="lgtoc"><b>Sur cette page</b>'+d.sec.map((s,j)=>'<a data-lgs="s'+j+'">'+(j+1)+'. '+fill(s[0])+'</a>').join("")
 +'<b class="lgtoc2">Autres documents</b><select id="lgsel">'+L.map(x=>'<option value="'+x.id+'"'+(x==d?" selected":"")+'>'+fill(x.t)+'</option>').join("")+'</select></aside>'
 +'<article class="lgart"><p class="lgk">'+I(d.ic,16)+' '+d.g+'</p><h1>'+fill(d.t)+'</h1><p class="lgmeta">Dernière mise à jour : '+LEGc().maj+' · Lecture : '+Math.max(2,Math.round(d.sec.map(s=>s[1]).join(" ").replace(/<[^>]+>/g,"").split(/\s+/).length/200))+' min <button class="lgpr" id="lgpr">'+I("file",14)+' Imprimer</button></p>'
 +'<p class="lgintro">'+fill(d.intro)+'</p>'
 +'<details class="lgsum"><summary>Sommaire ('+d.sec.length+' parties)</summary>'+d.sec.map((s,j)=>'<a data-lgs="s'+j+'">'+(j+1)+'. '+fill(s[0])+'</a>').join("")+'</details>'
 +d.sec.map((s,j)=>'<section id="lg-s'+j+'"><h2>'+(j+1)+'. '+fill(s[0])+'</h2><div>'+fill(s[1])+'</div></section>').join("")
 +'<div class="lgnav">'+(pv?'<button data-lg="'+pv.id+'">'+I("chevl",16)+'<span><small>Précédent</small>'+fill(pv.t)+'</span></button>':"<i></i>")+(nx?'<button data-lg="'+nx.id+'"><span><small>Suivant</small>'+fill(nx.t)+'</span>'+I("chevr",16)+'</button>':"")+'</div></article></div></div>'};
V.legal=()=>{const d=LG().find(x=>x.id==S.rid);return d?doc(d):hub()};

/* ── Pied de page du site, comme les grandes plateformes ── */
const foot=()=>{const P=window.PAYS||{},L=LG(),f=id=>{const d=L.find(x=>x.id==id);return d?'<a data-lg="'+id+'">'+fill(d.t)+'</a>':""};
 return '<div class="sfin"><div class="sfc"><b>Besoin d’aide ?</b><a data-lg="litiges">Réclamations et litiges</a>'+f("protection")+f("retours")+f("livraison")+f("paiements")+'</div>'
 +'<div class="sfc"><b>Acheter et vendre</b>'+f("cgv")+f("vendeurs")+f("interdits")+f("live")+f("affiliation")+f("dropshipping")+f("promos")+'</div>'
 +'<div class="sfc"><b>Informations légales</b>'+f("cgu")+f("confidentialite")+f("cookies")+f("communaute")+f("pi")+f("sanctions")+f("mentions")+'<a data-go="legal">Tous les documents</a></div>'
 +'<div class="sfc"><b>Votre pays</b><button class="sfpays" data-pays-open>'+(P.f||"")+' '+(P.n||"")+' '+I("chevr",14)+'</button><b class="sfm">Paiement</b><div class="sfmm">'+(window.MM_PAYS||[]).map(m=>'<span>'+m+'</span>').join("")+'<span>À la livraison</span></div></div></div>'
 +'<div class="sfbot"><span>© '+new Date().getFullYear()+' '+esc(BRAND)+' · Bénin · Burkina Faso · Côte d’Ivoire · Guinée-Bissau · Mali · Niger · Sénégal · Togo</span><span>'+I("lock",13)+' Paiements sécurisés · Prix en F CFA</span></div>'};
const putFoot=()=>{let el=document.getElementById("sfoot");const sh=document.querySelector(".shell");if(!sh)return;
 if(!el){el=document.createElement("footer");el.id="sfoot";el.className="sfoot";sh.insertAdjacentElement("afterend",el)}
 const k=(window.PAYS||{}).code+"|"+LG().length;if(el.dataset.k!=k){el.innerHTML=foot();el.dataset.k=k}
 el.hidden=(S.view||"home")!="home"};

/* ── Choix du pays ── */
const paysDlg=()=>{let d=document.getElementById("xpays");const P=window.MBF_PAYS||{},cur=(window.PAYS||{}).code;
 if(!d){d=document.createElement("dialog");d.id="xpays";d.className="xpays";document.body.append(d);d.addEventListener("click",e=>{if(e.target==d)d.close()})}
 d.innerHTML='<form method="dialog"><header><b>Choisissez votre pays</b><button class="ic" value="x" aria-label="Fermer">'+I("x",18)+'</button></header><p>Les villes, la livraison et les moyens de paiement s’adaptent au pays choisi. Tous les prix sont en franc CFA.</p><div class="xpl">'
 +Object.entries(P).map(([k,p])=>'<button type="button" class="xpi'+(k==cur?" on":"")+'" data-pays="'+k+'"><em>'+p.f+'</em><span><b>'+p.n+'</b><small>'+p.mm.slice(0,3).join(" · ")+'</small></span>'+(k==cur?I("check",18):"")+'</button>').join("")+'</div></form>';
 d.showModal()};
// Sélecteur précis : <html> porte data-pays (01-cities.js) et ne doit pas être pris pour un bouton.
document.addEventListener("click",e=>{const t=e.target.closest("[data-lg],[data-lgs],button[data-pays],[data-pays-open],#lgpr");if(!t)return;
 if(t.matches("[data-pays-open]")){e.preventDefault();paysDlg();return}
 if(t.dataset.pays){const k=t.dataset.pays;if(k==(window.PAYS||{}).code){const d=document.getElementById("xpays");if(d)d.close();return}window.setPays&&window.setPays(k);return}
 if(t.id=="lgpr"){window.print();return}
 if(t.dataset.lgs){const s=document.getElementById("lg-"+t.dataset.lgs);if(s){s.scrollIntoView({behavior:"smooth",block:"start"});const dd=t.closest("details");if(dd)dd.open=false}return}
 e.preventDefault();e.stopPropagation();go("legal",t.dataset.lg);window.scrollTo(0,0)},true);
document.addEventListener("input",e=>{if(e.target.id=="lgq"){lq=e.target.value;const p=e.target.selectionStart;render();const n=document.getElementById("lgq");if(n){n.focus();n.setSelectionRange(p,p)}}});
document.addEventListener("change",e=>{if(e.target.id=="lgsel"){go("legal",e.target.value);window.scrollTo(0,0)}});

/* Bouton pays dans l'en-tête PC (à côté de la ville) et dans Compte */
const addPaysBtn=()=>{const P=window.PAYS;if(!P)return;
 const c=document.querySelector(".jz-city");if(c&&!c.querySelector(".jz-pays")){const b=document.createElement("button");b.type="button";b.className="jz-pays";b.dataset.paysOpen="";b.title="Changer de pays";b.innerHTML='<em>'+P.f+'</em>'+esc(P.n);c.prepend(b)}};
const r34=render;render=function(){r34();try{putFoot();addPaysBtn()}catch(e){console.error(e)}};
setTimeout(()=>{try{putFoot();addPaysBtn()}catch(e){}},50);
window.MBF_openPays=paysDlg;
/* Le routage par adresse (#v-legal~cgu) est fait avant que cette page existe : on le refait ici */
{const h=window.__mbfHash||location.hash,m=/^#v-legal(?:~(.+))?$/.exec(h);if(m&&S.view!="legal"){try{go("legal",m[1]?decodeURIComponent(m[1]):null)}catch(e){}}}
}
