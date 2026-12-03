"use strict";
const $app=document.getElementById("app");
function h(tag,a,...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(a||{})){if(v==null||v===false)continue;if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else if(k==="class")e.className=v;else if(["value","checked","disabled","hidden","selected"].includes(k))e[k]=v;else e.setAttribute(k,v===true?"":v)}for(const c of kids.flat(Infinity))if(c!=null&&c!==false)e.append(c);return e}
const btn=(t,fn,cls,extra)=>h("button",{type:"button",class:cls,onclick:fn,...extra},t);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clone=o=>JSON.parse(JSON.stringify(o));
const pref={get(k,d){try{return localStorage.getItem("cine."+k)??d}catch{return d}},set(k,v){try{localStorage.setItem("cine."+k,v)}catch{}}};
function toast(t){const e=h("div",{class:"toast",role:"status"},t);document.body.append(e);setTimeout(()=>e.remove(),3800)}
function errText(e){const c=e&&e.code;if(e instanceof TypeError)return"Sem ligação ao servidor. Tente de novo.";return({quota_exceeded:"O espaço da base de dados está cheio.",quota_or_state:"O espaço para fotografias está cheio.",too_large:"O ficheiro é demasiado grande.",rate_limited:"Demasiados pedidos seguidos ou limite de utilização atingido. Tente daqui a pouco.",not_granted:"Não foi dada permissão para esta ação.",declined:"Operação cancelada.",invalid_json:"A resposta não veio no formato esperado. Tente de novo."})[c]||("Não foi possível concluir: "+((e&&e.message)||c||"erro desconhecido"))}
async function busy(text,fn){const b=h("div",{class:"busy",role:"status"},text);document.body.append(b);try{return await fn(t=>b.textContent=t)}catch(e){console.error(e);toast(errText(e));return false}finally{b.remove()}}

/* ---------- camadas ---------- */
const layers=[];
/* telemóvel: fechar a página deslizando para baixo (pelo topo, ou pelo conteúdo quando está no início) */
function swipeDown(panel,body,close){
  let start=null,dy=0;
  const reset=()=>{start=null;dy=0;panel.style.transition="transform .2s";panel.style.transform=""};
  panel.addEventListener("touchstart",e=>{start=null;dy=0;if(e.touches.length!==1)return;const t=e.target;
    if(t.closest("input,textarea,select,.sf,.stage,.ac,.grip"))return;if(body.contains(t)&&body.scrollTop>0)return;
    start=[e.touches[0].clientX,e.touches[0].clientY]},{passive:true});
  panel.addEventListener("touchmove",e=>{if(!start)return;if(e.touches.length!==1)return reset();const x=e.touches[0].clientX-start[0],y=e.touches[0].clientY-start[1];
    if(!dy){if(Math.abs(x)<8&&Math.abs(y)<8)return;if(y<0||Math.abs(x)>y){start=null;return}}
    dy=Math.max(1,y);if(e.cancelable)e.preventDefault();panel.style.animation="none";panel.style.transition="none";panel.style.transform=`translateY(${dy}px)`},{passive:false});
  panel.addEventListener("touchend",()=>{if(!start)return;const shut=dy>110;reset();if(shut)close()});
  panel.addEventListener("touchcancel",reset)}
function sheet(title,{dlg,onClose}={}){
  const body=h("div",{class:"sb"}),foot=h("div",{class:"sf"}),head=h("h2",{},title);
  const L={body,foot,head};
  L.close=()=>{const i=layers.indexOf(L);if(i>-1)layers.splice(i,1);el.remove();document.body.style.overflow=layers.length?"hidden":""};
  L.ask=onClose||L.close;L.el=null;
  const el=h("div",{class:"layer"+(dlg?" dlg":"")},h("div",{class:"sheet",role:"dialog","aria-modal":"true"},h("div",{class:"sh"},head,btn("✕ Fechar",()=>L.ask(),"sm close",{"aria-label":"Fechar"})),body,foot));
  L.el=el;swipeDown(el.firstChild,body,()=>L.ask());
  document.body.append(el);document.body.style.overflow="hidden";layers.push(L);return L}
/* barra por cima do teclado: deslizar para baixo (ou tocar) fecha o teclado */
{const bar=h("div",{id:"kbbar",hidden:true,"aria-label":"Fechar o teclado"},h("span",{class:"grab"}),h("span",{class:"kt"},"Deslize para baixo para fechar o teclado"));document.body.append(bar);
 const vv=window.visualViewport,isField=e=>e&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)&&!["checkbox","radio","file","button"].includes(e.type);
 const place=()=>{const open=isField(document.activeElement)&&vv&&(innerHeight-vv.height>120);bar.hidden=!open;if(open)bar.style.bottom=Math.max(0,innerHeight-vv.height-vv.offsetTop)+"px"};
 if(vv){vv.addEventListener("resize",place);vv.addEventListener("scroll",place)}
 document.addEventListener("focusin",()=>setTimeout(place,250));document.addEventListener("focusout",()=>setTimeout(place,250));
 let y0=null;const shut=()=>{document.activeElement?.blur();bar.hidden=true};
 bar.addEventListener("touchstart",e=>{y0=e.touches[0].clientY},{passive:true});
 bar.addEventListener("touchmove",e=>{if(y0!==null&&e.touches[0].clientY-y0>18){y0=null;shut()}},{passive:true});
 bar.addEventListener("click",shut);bar.addEventListener("mousedown",e=>e.preventDefault())}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&layers.length)layers[layers.length-1].ask()});
function confirmBox(title,msg,ok="Confirmar",danger){return new Promise(res=>{const done=v=>{L.close();res(v)};const L=sheet(title,{dlg:true,onClose:()=>done(false)});L.body.append(h("div",{},msg));L.foot.append(btn("Cancelar",()=>done(false)),btn(ok,()=>done(true),danger?"bad":"pri"))})}

function askSave(msg){return new Promise(res=>{const done=v=>{L.close();res(v)};const L=sheet("Guardar as alterações?",{dlg:true,onClose:()=>done("cancel")});L.body.append(h("div",{},msg));
  L.foot.append(btn("Continuar a editar",()=>done("cancel")),btn("Sair sem guardar",()=>done("discard"),"bad"),btn("Guardar",()=>done("save"),"pri"))})}
/* alterações por guardar: aviso ao fechar e cópia de recurso da ficha em edição */
const unsaved={form:null,settings:null};
let leaving=false,exiting=false,used=false;
addEventListener("beforeunload",e=>{if(!leaving&&(used||unsaved.form?.dirty()||unsaved.settings?.dirty())){e.preventDefault();e.returnValue=""}});
/* botão "voltar" do navegador: fecha a janela aberta; na página principal pede confirmação antes de sair.
   O navegador só respeita esta entrada no histórico depois de um toque ou clique na app. */
let backGuard=!!history.state?.cine;
function arm(){if(!backGuard&&!leaving){history.pushState({cine:1},"");backGuard=true}}
for(const t of["click","pointerup","keydown"])addEventListener(t,()=>{if(document.querySelector(".tabs")){used=true;arm()}},true);
addEventListener("popstate",()=>{backGuard=false;if(leaving||!document.querySelector(".tabs"))return;arm();
  if(document.querySelector(".busy"))return;
  if(layers.length)layers[layers.length-1].ask();else exitApp()});
async function exitApp(){
  if(exiting)return;exiting=true;
  try{
    if(ui.order){const r=orderChanged()?await askSave("A nova ordem ainda não foi guardada."):"discard";if(r==="cancel")return;if(r==="save")await saveOrder(true);else{ui.order=null;render()}}
    if(!await confirmBox("Sair da app?","Quer fechar “A Minha Cinemateca”?","Sair"))return;
    await busy("A fechar…",async()=>{await backupNow();return true});
    leaving=true;if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});window.close();
    if(backGuard&&history.length>2)history.go(-2);
    setTimeout(goodbye,350);
  }finally{exiting=false}}
/* quando o navegador não deixa a página fechar-se sozinha */
function goodbye(){
  floatHome.hidden=true;
  $app.replaceChildren(h("div",{class:"empty",id:"bye"},h("img",{src:"icon-192.png",alt:"",width:"112",height:"112",style:"border-radius:24px"}),h("h2",{},"Até à próxima"),
    h("div",{},matchMedia("(pointer:coarse)").matches?"Os dados estão guardados. Para fechar por completo, deslize a app para fora do ecrã ou feche o separador.":"Os dados estão guardados. O navegador não deixou fechar a janela sozinha: feche-a no ✕ ou com Ctrl+W."),
    btn("Voltar à app",()=>{leaving=false;autoFs=!isApp&&canFs;render()},"pri")))}
const keepDraft=()=>{if(unsaved.form?.dirty())setMeta("draft",unsaved.form.draft()).catch(console.warn)};
addEventListener("pagehide",keepDraft);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")keepDraft()});

/* ---------- dados ---------- */
const F=(id,label,type,role)=>({id,label,type,role:role||""});
const defaults=()=>({v4:true,v5:true,fields:[F("original","Nome","text","title"),F("titulo","Nome em português","text","pt"),F("ano","Ano","number","year"),{...F("anofim","Ano de fim","number","yearEnd"),not:["filmes","wish"]},F("lanc","Data de lançamento","date","release"),F("princ","Ator principal","text","actor"),F("atores","Atores secundários","names","cast"),F("genero","Género","text","genre"),F("real","Realizador","text","director"),F("resumo","Resumo","long","summary"),F("imdb","Nota IMDb","number","imdb"),F("minha","A minha nota","number"),F("visto","Visto em","date"),F("notas","Notas","long"),{...F("epvisto","Visto","text","epseen"),ep:true},{...F("epnota","Notas do episódio","long","epnote"),ep:true},F("epsodios","Episódios (lista de episódios das temporadas)","text","eplist")],
 collections:[{id:"filmes",name:"Filmes",kind:"film",list:["titulo","ano","genero","princ","imdb"]},{id:"series",name:"Séries",kind:"series",list:["titulo","ano","anofim","genero","imdb"]},{id:"wish",name:"Wish list",kind:"wish",list:["titulo","ano"]}]});
/* onde cada campo se aplica: coleções (todas, exceto as de f.not) e temporadas (f.season) */
const SEASON_DEFAULT=["ano","lanc","atores","resumo","imdb","minha","visto","notas"];
const EPR=["epseen","epnote","eplist"],LOCKED=["title","pt","year"];
const applies=(f,t)=>t==="ep"?!!f.ep:EPR.includes(f.role)?false:t==="season"?f.role!=="title"&&(f.season??SEASON_DEFAULT.includes(f.id)):f.role==="title"||!(f.not||[]).includes(t);
const epOnly=(f,c=cfg)=>EPR.includes(f.role)||(!!f.ep&&!c.collections.some(x=>applies(f,x.id))&&!applies(f,"season"));
const allPhotos=it=>[...(it.photos||[]),...(it.seasons||[]).flatMap(s=>s.photos||[])];
/* fotografias tal como se mostram: as da série e depois as de cada temporada */
const shownPhotos=it=>[...it.photos,...(it.seasons||[]).flatMap(s=>(s.photos||[]).map(p=>({...p,label:[s.name,p.label].filter(Boolean).join(" · ")})))];
const coverOf=it=>allPhotos(it)[0];
/* converte dados de versões anteriores */
function migrate(c,list){
  const changed=new Set();
  if(!c.v4){const pt0=c.fields.find(f=>f.role==="title"),orig=c.fields.find(f=>f.role==="original");
    if(pt0&&orig){pt0.role="pt";if(pt0.label==="Nome")pt0.label="Nome em português";orig.role="title";if(orig.label==="Nome no idioma original")orig.label="Nome";
      c.fields.splice(c.fields.indexOf(orig),1);c.fields.unshift(orig);c.collections.forEach(x=>x.list=x.list.map(i=>i===orig.id?pt0.id:i))}
    const t=c.fields.find(f=>f.role==="title"),pt=c.fields.find(f=>f.role==="pt");
    if(t&&pt)for(const it of list){const o=String(it.v[t.id]||"").trim(),p=String(it.v[pt.id]||"").trim();
      if(!o&&p){it.v[t.id]=p;delete it.v[pt.id];changed.add(it)}else if(p&&p.toLowerCase()===o.toLowerCase()){delete it.v[pt.id];changed.add(it)}}
    const end=c.fields.find(f=>f.id==="anofim");if(end&&!end.not)end.not=["filmes","wish"];c.v4=true}
  if(!c.v5){const old=c.epFields,keep=t=>!old||old.some(f=>f.t===t),lab=(t,d)=>old?.find(f=>f.t===t)?.label||d;
    if(!c.fields.some(f=>f.role==="epseen")&&keep("seen"))c.fields.push({id:"epvisto",label:lab("seen","Visto"),type:"text",role:"epseen",ep:true});
    if(!c.fields.some(f=>f.role==="epnote")&&keep("note"))c.fields.push({id:"epnota",label:lab("note","Notas do episódio"),type:"long",role:"epnote",ep:true});
    for(const f of old||[])if(f.t==="text")c.fields.push({id:f.id,label:f.label,type:"text",role:"",ep:true,season:false,not:c.collections.map(x=>x.id)});
    delete c.epFields;c.v5=true}
  if(!c.fields.some(f=>f.role==="eplist"))c.fields.push(F("epsodios","Episódios (lista de episódios das temporadas)","text","eplist"));
  const ca=c.fields.find(f=>f.role==="cast");if(ca&&ca.type==="long"){ca.type="names";if(ca.label==="Atores")ca.label="Atores secundários"}
  for(const it of list){for(const s of it.seasons||[]){if(!s.v||!s.photos){s.v||={};s.photos||=[];s.n??=+(s.name.match(/\d+/)||[])[0]||undefined;changed.add(it)}}
    if(!it.seasons?.length)continue;
    it.photos=it.photos.filter(p=>{const m=String(p.label||"").match(/^T(\d+)(?: · )?(.*)$/),s=m&&it.seasons.find(s=>s.n===+m[1]);if(!s)return true;s.photos.push({...p,label:m[2]});changed.add(it);return false})}
  return[...changed]}
let cfg=defaults(),items=new Map();
const fieldBy=r=>cfg.fields.find(f=>f.role===r);
const val=(it,f)=>f?String(it.v[f.id]??""):"";
const titleOf=it=>val(it,fieldBy("title"))||val(it,fieldBy("pt"))||"Sem nome";


/* ---------- imagens ---------- */
function loadImg(blob){return new Promise((y,n)=>{const u=URL.createObjectURL(blob),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);y(i)};i.onerror=()=>{URL.revokeObjectURL(u);n(new Error("formato de imagem não suportado neste dispositivo"))};i.src=u})}
const toBlob=(c,q=.92)=>new Promise((y,n)=>c.toBlob(b=>b?y(b):n(new Error("não foi possível processar a imagem")),"image/jpeg",q));
function scaled(src,sw,sh,max,sx=0,sy=0){const k=Math.min(1,max/Math.max(sw,sh)),c=h("canvas");c.width=Math.max(1,Math.round(sw*k));c.height=Math.max(1,Math.round(sh*k));const x=c.getContext("2d");x.fillStyle="#000";x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality="high";x.drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height);return c}
const FULL=matchMedia("(pointer:coarse)").matches?4096:8192;
function render_(img,e,max){const full=rotated(img,e.rot,e.tilt,max),[x,y,w,hh]=e.c;return scaled(full,w*full.width,hh*full.height,max,x*full.width,y*full.height)}
async function newPhoto(file){
  const img=await loadImg(file),id=store.newId(),w=img.naturalWidth,hh=img.naturalHeight;
  const type=file.type||({bmp:"image/bmp",png:"image/png",webp:"image/webp",gif:"image/gif"})[file.name.split(".").pop().toLowerCase()]||"image/jpeg";
  const keep=/^image\/(jpeg|png|webp|gif|bmp|x-ms-bmp)$/.test(type);
  const o=keep?file:await toBlob(scaled(img,w,hh,FULL),.95);
  const v=await toBlob(scaled(img,w,hh,1600),.84),t=await toBlob(scaled(img,w,hh,400),.82);
  return{key:uid(),id,nb:{o,v,t},tv:0,edit:null,ext:keep?extOf(type):"jpg",src:file.name+"|"+file.size}}
/* fotografias novas ficam em memória até a ficha ser guardada */
const blobUrls=new WeakMap();
const burl=b=>{if(!blobUrls.has(b))blobUrls.set(b,URL.createObjectURL(b));return blobUrls.get(b)};
/* melhor imagem disponível: original no computador, cópia reduzida no telemóvel */
async function bestSource(p){if(p.nb&&p.nb.o)return p.nb.o;const o=await readOriginal(p);if(o)return o;
  let v=await dbGet("blobs",p.id+"_v");if(!v&&meta.dbx){try{v=(await down(`/fotos/${p.id}_v.jpg`)).blob;await dbPut("blobs",p.id+"_v",v)}catch(e){console.warn(e)}}
  if(!v)throw new Error("a fotografia ainda não está neste aparelho"+(meta.role==="pc"?". Ligue a pasta dos originais.":". Sincronize com ligação à internet."));return v}
async function thumbBlob(p){if(p.nb&&p.nb.t)return p.nb.t;let t=await dbGet("blobs",p.id+"_t"+(p.tv||0));
  if(!t){try{const img=await loadImg(await bestSource(p)),c=p.edit?render_(img,p.edit,1600):img;t=await toBlob(scaled(c,c.naturalWidth||c.width,c.naturalHeight||c.height,400),.82);await dbPut("blobs",p.id+"_t"+(p.tv||0),t);
    if(!await dbGet("blobs",p.id+"_v"))await dbPut("blobs",p.id+"_v",await toBlob(scaled(img,img.naturalWidth,img.naturalHeight,1600),.84))}catch(e){return null}}return t}
const thumbs=new Map();
const lazy=new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting)return;const el=e.target;lazy.unobserve(el);const p=el._p;
  if(p.nb&&p.nb.t){el.src=burl(p.nb.t);return}const k=p.id+"_t"+(p.tv||0);
  if(!thumbs.has(k)){const b=await thumbBlob(p);if(b)thumbs.set(k,burl(b))}if(thumbs.has(k))el.src=thumbs.get(k)}),{rootMargin:"600px"});
function pImg(p){const el=h("img",{alt:""});el._p=p;lazy.observe(el);return el}
const cropped=new Map();
function bigImg(p){const el=h("img",{alt:""});el._p=p;lazy.observe(el);fullUrl(p).then(u=>{lazy.unobserve(el);el.src=u}).catch(()=>{});return el}
async function fullUrl(p){const key=p.id+JSON.stringify(p.edit)+meta.role;
  if(!cropped.has(key)){const src=await bestSource(p);let u;if(!p.edit)u=URL.createObjectURL(src);else{const img=await loadImg(src);u=URL.createObjectURL(await toBlob(render_(img,p.edit,FULL),.95))}cropped.set(key,u);
    if(cropped.size>6){const[k,v]=cropped.entries().next().value;cropped.delete(k);setTimeout(()=>URL.revokeObjectURL(v),30000)}}
  return cropped.get(key)}
function rotated(img,rot,tilt,max){const base=scaled(img,img.naturalWidth,img.naturalHeight,max),q=rot%180!==0,W=q?base.height:base.width,H=q?base.width:base.height,a=tilt*Math.PI/180,
  k=Math.abs(Math.cos(a))+Math.abs(Math.sin(a))*Math.max(W/H,H/W),c=h("canvas");c.width=W;c.height=H;const x=c.getContext("2d");x.translate(W/2,H/2);x.rotate(a+rot*Math.PI/180);x.scale(k,k);x.drawImage(base,-base.width/2,-base.height/2);return c}

async function editPhoto(p,done){
  const img=await busy("A abrir a fotografia…",async()=>loadImg(await bestSource(p)));if(!img)return;
  const e=p.edit?clone(p.edit):{rot:0,tilt:0,c:[0,0,1,1]};let ratio=0,src;
  const L=sheet("Recortar e enquadrar",{onClose:async()=>{if(await confirmBox("Sair sem aplicar?","As alterações a esta fotografia perdem-se.","Sair",true))L.close()}});
  const wrap=h("div",{class:"cw"}),box=h("div",{class:"crop"},["nw","ne","sw","se"].map(k=>h("i",{"data-h":k})));
  const place=()=>{const[x,y,w,hh]=e.c;Object.assign(box.style,{left:x*100+"%",top:y*100+"%",width:w*100+"%",height:hh*100+"%"})};
  const draw=()=>{src=rotated(img,e.rot,e.tilt,1400);const mw=Math.min(680,innerWidth-64),mh=innerHeight*.48,k=Math.min(mw/src.width,mh/src.height),v=scaled(src,src.width,src.height,Math.max(src.width,src.height)*k*Math.min(2,devicePixelRatio||1));v.style.width=Math.round(src.width*k)+"px";wrap.replaceChildren(v,box);place()};
  const setRatio=r=>{ratio=r;if(r){const R=r*src.height/src.width;let w=1,hh=1/R;if(hh>1){hh=1;w=R}e.c=[(1-w)/2,(1-hh)/2,w,hh]}else e.c=[0,0,1,1];place()};
  let drag=null;
  box.addEventListener("pointerdown",ev=>{ev.preventDefault();box.setPointerCapture(ev.pointerId);drag={h:ev.target.dataset.h,x:ev.clientX,y:ev.clientY,c:[...e.c]}});
  box.addEventListener("pointermove",ev=>{if(!drag)return;const r=wrap.getBoundingClientRect(),dx=(ev.clientX-drag.x)/r.width,dy=(ev.clientY-drag.y)/r.height;let[x,y,w,hh]=drag.c;
    const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
    if(!drag.h){x=cl(x+dx,0,1-w);y=cl(y+dy,0,1-hh)}else{const W=drag.h[1]==="w",N=drag.h[0]==="n",ax=W?x+w:x,ay=N?y+hh:y,mw=W?ax:1-ax,mh=N?ay:1-ay;
      let nw=cl(w+(W?-dx:dx),.08,mw),nh=cl(hh+(N?-dy:dy),.08,mh);if(ratio){const R=ratio*src.height/src.width;nh=nw/R;if(nh>mh){nh=mh;nw=nh*R}}
      w=nw;hh=nh;x=W?ax-w:ax;y=N?ay-hh:ay}
    e.c=[x,y,w,hh];place()});
  box.addEventListener("pointerup",()=>drag=null);box.addEventListener("pointercancel",()=>drag=null);
  const ratios=h("div",{class:"row"},[["Livre",0],["Cartaz 2:3",2/3],["3:4",3/4],["Quadrado",1],["16:9",16/9]].map(([n,r])=>btn(n,ev=>{ratios.querySelectorAll("button").forEach(b=>b.classList.remove("on"));ev.target.classList.add("on");setRatio(r)},"sm")));
  const tilt=h("input",{type:"range",min:-15,max:15,step:.5,value:e.tilt,id:"tilt",style:"width:100%",oninput:ev=>{e.tilt=+ev.target.value;draw()}});
  L.body.append(h("div",{class:"stage"},wrap),ratios,h("div",{class:"row"},btn("↺ Rodar",()=>{e.rot=(e.rot+270)%360;draw();setRatio(ratio)}),btn("↻ Rodar",()=>{e.rot=(e.rot+90)%360;draw();setRatio(ratio)}),btn("Repor",()=>{e.rot=0;e.tilt=0;tilt.value=0;draw();setRatio(0)})),h("label",{class:"f"},"Endireitar",tilt));
  L.foot.append(btn("Cancelar",()=>L.ask()),btn("Aplicar",async()=>{if(!await confirmBox("Aplicar recorte?","O original é mantido e pode voltar a editar mais tarde.","Aplicar"))return;
    const ok=await busy("A processar…",async()=>{const out=render_(img,e,1400);p.nb={...(p.nb||{}),t:await toBlob(scaled(out,out.width,out.height,400),.85)};p.edit=e;p.dirtyThumb=true;return true});
    if(ok){L.close();done()}},"pri"));
  draw()}

function lightbox(photos,i=0){
  let s=1,x=0,y=0;const pts=new Map();let last=null,swipe=null,tap=0;
  const im=h("img",{alt:"",draggable:"false"}),count=h("button",{type:"button",disabled:true});
  const apply=()=>{if(s<=1){s=1;x=y=0}im.style.transform=`translate(${x}px,${y}px) scale(${s})`};
  const show=n=>{i=(n+photos.length)%photos.length;s=1;apply();const n_=i,p=photos[i];im.removeAttribute("src");im.alt=p.label||"";thumbBlob(p).then(b=>{if(b&&i===n_&&!im.src)im.src=burl(b)});fullUrl(p).then(u=>{if(i===n_)im.src=u}).catch(err=>toast(errText(err)));count.textContent=(i+1)+" / "+photos.length+(p.label?" · "+p.label:"")};
  const zoom=(k,cx,cy)=>{const ns=Math.max(1,Math.min(10,s*k)),r=ns/s,px=cx-innerWidth/2,py=cy-innerHeight/2;x=px-(px-x)*r;y=py-(py-y)*r;s=ns;apply()};
  const el=h("div",{class:"lb",role:"dialog","aria-label":"Fotografia ampliada"},im);
  const L={close(){layers.splice(layers.indexOf(L),1);el.remove();removeEventListener("keydown",key);document.body.style.overflow=layers.length?"hidden":""}};L.ask=L.close;
  const key=e=>{if(e.key==="ArrowLeft")show(i-1);if(e.key==="ArrowRight")show(i+1)};addEventListener("keydown",key);
  const c=()=>[innerWidth/2,innerHeight/2];
  el.append(h("div",{class:"row",onpointerdown:e=>e.stopPropagation()},photos.length>1&&btn("‹",()=>show(i-1),"",{"aria-label":"Anterior"}),btn("−",()=>zoom(1/1.5,...c()),"",{"aria-label":"Afastar"}),count,btn("+",()=>zoom(1.5,...c()),"",{"aria-label":"Aproximar"}),photos.length>1&&btn("›",()=>show(i+1),"",{"aria-label":"Seguinte"}),btn("Fechar",()=>L.close())));
  el.addEventListener("wheel",e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0018),e.clientX,e.clientY)},{passive:false});
  el.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;el.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);last=null;swipe=pts.size===1?[e.clientX,e.clientY]:null});
  el.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;const prev=pts.get(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===2){const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;if(last){x+=mx-last.mx;y+=my-last.my;zoom(d/last.d,mx,my)}last={d,mx,my}}
    else if(s>1){x+=e.clientX-prev[0];y+=e.clientY-prev[1];apply()}});
  const up=e=>{if(!pts.delete(e.pointerId))return;last=null;if(!swipe||pts.size)return;const dx=e.clientX-swipe[0],dy=e.clientY-swipe[1];swipe=null;
    if(s===1&&dy>110&&dy>Math.abs(dx))return L.close();
    if(Math.hypot(dx,dy)<8){const t=Date.now();if(t-tap<320){s>1?(s=1,apply()):zoom(3,e.clientX,e.clientY);tap=0}else tap=t}else if(s===1&&Math.abs(dx)>60)show(i+(dx<0?1:-1))};
  el.addEventListener("pointerup",up);el.addEventListener("pointercancel",e=>{pts.delete(e.pointerId);swipe=null});
  document.body.append(el);document.body.style.overflow="hidden";layers.push(L);show(i)}

/* ---------- lista ---------- */
const ui={col:pref.get("col","filmes"),sort:pref.get("sort","manual"),desc:pref.get("desc","")==="1",view:pref.get("view","grid"),q:"",filters:{},order:null,decOpen:new Set(),decClosed:new Set()};
const DEC_MIN=40;
const TODO={id:"_todo",name:"A preencher",kind:"todo",list:["titulo","ano"]};
const curCol=()=>ui.col==="_todo"?TODO:cfg.collections.find(c=>c.id===ui.col)||cfg.collections[0];
const colOf=it=>cfg.collections.find(c=>c.id===it.col)||cfg.collections[0];
const inCol=(i,c)=>c.kind==="todo"?!!i.todo?.length:i.col===c.id;
function fmt(f,v){if(v===""||v==null)return"";if(f.type==="date"){const m=String(v).match(/^(\d{4})-(\d\d)-(\d\d)$/);if(m)return`${m[3]}/${m[2]}/${m[1]}`}return String(v)}
/* campos de ordenação: escolhidos nas Definições (por omissão, todos menos os de texto longo) */
function sortList(c=cfg){const list=Array.isArray(c.sorts)?c.sorts:c.fields.filter(f=>f.type!=="long"&&!epOnly(f,c)).map(f=>({id:f.id,desc:false}));return list.map(s=>({...s,f:c.fields.find(f=>f.id===s.id)})).filter(s=>s.f)}
function sorted(){const col=curCol(),all=[...items.values()].filter(i=>inCol(i,col)),f=cfg.fields.find(f=>f.id===ui.sort);
  all.sort((a,b)=>{if(!f)return(col.kind==="todo"?titleOf(a).localeCompare(titleOf(b),"pt"):(a.pos-b.pos))||a.id.localeCompare(b.id);const x=val(a,f),y=val(b,f);if(!x||!y)return x?-1:y?1:0;const r=f.type==="number"?parseFloat(x.replace(",","."))-parseFloat(y.replace(",",".")):x.localeCompare(y,"pt",{numeric:true,sensitivity:"base"});return ui.desc?-r:r});return all}
const norm=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
/* filtros: por omissão só o género; os campos escolhem-se nas Definições */
const filterable=f=>f.role!=="title"&&f.role!=="pt"&&f.type!=="long"&&!epOnly(f);
const filterFields=(c=cfg)=>(c.filters||c.fields.filter(f=>f.role==="genre").map(f=>f.id)).map(id=>c.fields.find(f=>f.id===id)).filter(f=>f&&filterable(f));
function filterValues(it,f){const raw=[it.v,...(it.seasons||[]).map(s=>s.v||{})].map(v=>String(v[f.id]??"").trim()).filter(Boolean);
  if(f.role==="genre")return uniq(raw.flatMap(splitList));
  if(["actor","cast","director"].includes(f.role)||f.type==="names")return uniq(raw.flatMap(splitNames));
  if(f.type==="date")return uniq(raw.map(v=>v.slice(0,4)));
  return uniq(raw)}
function filterPicker(f,list){
  const L=sheet("Filtrar por "+f.label,{dlg:true}),count=new Map();
  for(const it of list)for(const v of filterValues(it,f)){const k=norm(v),o=count.get(k);if(o)o[1]++;else count.set(k,[v,1])}
  const numeric=["year","yearEnd"].includes(f.role)||f.type==="date"||f.type==="number";
  const values=[...count.values()].sort((a,b)=>numeric?b[0].localeCompare(a[0],"pt",{numeric:true}):alpha(a[0],b[0]));
  const box=h("div",{class:"values"}),pick=v=>{if(v)ui.filters[f.id]=v;else delete ui.filters[f.id];L.close();render()};
  const draw=q=>{const found=values.filter(x=>norm(x[0]).includes(norm(q)));box.replaceChildren(...found.slice(0,200).map(([v,n])=>btn([h("span",{},v),h("span",{class:"n"},String(n))],()=>pick(v),norm(ui.filters[f.id]||"")===norm(v)?"on":"",{"data-v":v})),
    ...(found.length>200?[h("div",{class:"hint"},`Há mais ${found.length-200}: escreva para encontrar.`)]:found.length?[]:[h("div",{class:"hint"},"Nada encontrado.")]))};
  const search=values.length>12&&h("input",{type:"search",id:"fq",placeholder:"Procurar…","aria-label":"Procurar em "+f.label,autocomplete:"off",oninput:e=>draw(e.target.value)});
  L.body.append(...[search,box].filter(Boolean));L.foot.append(btn("Mostrar todos",()=>pick("")),btn("Cancelar",L.close));draw("")}
const listArea=h("div",{class:"content"});
async function remember(){const q=ui.q.trim();if(q.length<2)return;const old=meta.searches||[];if(old[0]===q)return;
  await setMeta("searches",[q,...old.filter(x=>norm(x)!==norm(q))].slice(0,12))}
function searchBox(){
  const hist=h("div",{class:"hist",hidden:true,onpointerdown:e=>e.preventDefault()});
  const input=h("input",{type:"search",id:"q",name:"pesquisa-"+uid(),autocomplete:"off",autocorrect:"off",spellcheck:"false",placeholder:"Pesquisar nome, ator, notas…","aria-label":"Pesquisar",value:ui.q});
  const apply=q=>{ui.q=q;input.value=q;renderList()};
  const draw=()=>{const t=norm(input.value.trim()),list=(meta.searches||[]).filter(x=>norm(x)!==t&&norm(x).includes(t)).slice(0,8);hist.hidden=!list.length;
    hist.replaceChildren(...list.map(x=>h("div",{},btn(x,async()=>{apply(x);await remember();hist.hidden=true},"term"),btn("✕",async()=>{await setMeta("searches",meta.searches.filter(y=>y!==x));draw()},"",{"aria-label":"Esquecer "+x}))),
      btn("Limpar histórico de pesquisas",async()=>{if(!await confirmBox("Limpar o histórico?","As pesquisas guardadas nesta app neste aparelho são apagadas.","Limpar",true))return;await setMeta("searches",[]);draw()},"clear"))};
  input.addEventListener("input",()=>{ui.q=input.value;renderList();draw()});input.addEventListener("focus",draw);input.addEventListener("click",draw);
  input.addEventListener("keydown",e=>{if(e.key==="Enter"){remember();hist.hidden=true}if(e.key==="Escape")hist.hidden=true});
  input.addEventListener("blur",()=>{remember();hist.hidden=true});
  const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("aria-hidden","true");icon.innerHTML='<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>';
  return h("div",{class:"search"},icon,input,hist)}
function renderList(){
  const col=curCol();let all=sorted();
  if(ui.order)all=ui.order.map(id=>items.get(id)).filter(Boolean);
  else{if(ui.q){const q=norm(ui.q);all=all.filter(i=>norm(Object.values(i.v).join(" ")).includes(q))}
    for(const[id,v]of Object.entries(ui.filters)){const f=cfg.fields.find(f=>f.id===id);if(f)all=all.filter(i=>filterValues(i,f).some(x=>norm(x)===norm(v)))}}
  if(!all.length){const none=![...items.values()].some(i=>inCol(i,col));listArea.replaceChildren(h("div",{class:"empty"},h("h2",{},none?(col.kind==="todo"?"Não há fichas por preencher":`“${col.name}” está vazia`):"Nada encontrado"),h("div",{},none?(store.canWrite?"Cada ficha guarda a capa, fotografias e todas as suas notas.":"Ainda não há títulos para mostrar."):"Experimente outra pesquisa ou retire o filtro."),none&&col.kind!=="todo"&&btn("Adicionar o primeiro título",()=>openForm(null),"pri"),none&&col.kind!=="todo"&&col.kind!=="wish"&&meta.role==="pc"&&btn("Importar capas de uma pasta",importDialog)));return}
  const box=h("div",{class:ui.order?"list ordering":ui.view});
  const mkRow=it=>{
    const cover=coverOf(it),total=allPhotos(it).length;
    const th=h("button",{type:"button",class:"th","aria-label":cover?"Ampliar capa de "+titleOf(it):"Abrir "+titleOf(it),onclick:()=>cover?lightbox(shownPhotos(it)):openView(it.id)},cover?pImg(cover):titleOf(it).charAt(0).toUpperCase(),total>1&&h("b",{},String(total)),!ui.order&&ui.view==="grid"&&val(it,fieldBy("imdb"))&&h("span",{class:"rate"},"★ "+val(it,fieldBy("imdb"))));
    const row=h("div",{class:"it","data-id":it.id},th,h("button",{type:"button",class:"info",onclick:()=>{if(!ui.order)openView(it.id)}},h("strong",{},titleOf(it)),metaNode(metaLines(it,col)),col.kind==="todo"&&h("span",{class:"why"},whyText(it))));
    if(ui.order){const grip=btn("≡",null,"grip",{"aria-label":"Arrastar "+titleOf(it)+" (ou usar as setas)"});
      grip.addEventListener("pointerdown",e=>startDrag(e,row,box));
      grip.addEventListener("keydown",e=>{const d=e.key==="ArrowUp"?-1:e.key==="ArrowDown"?1:0;if(!d)return;e.preventDefault();const o=ui.order,i=o.indexOf(it.id),j=i+d;if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];renderList();listArea.querySelector(`[data-id="${it.id}"] .grip`).focus()});row.append(grip)}
    return row};
  const yf=fieldBy("year"),decOf=it=>{const y=parseInt(yf&&val(it,yf),10);return y>=1000&&y<3000?Math.floor(y/10)*10:0};
  if(!ui.order&&pref.get("dec","1")==="1"&&all.length>DEC_MIN&&yf){
    const groups=new Map();for(const it of all){const k=decOf(it);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(it)}
    ui.decKeys=[...groups.keys()].map(k=>col.id+":"+k);const searching=!!ui.q||Object.keys(ui.filters).length>0,key=k=>col.id+":"+k;
    if(!searching&&![...groups.keys()].some(k=>ui.decOpen.has(key(k))||ui.decClosed.has(key(k))))ui.decOpen.add(key([...groups.keys()][0]));
    const w=ui.view==="list"?colWidth(all,col):0,wrap=h("div",{class:"decs"});
    for(const[k,arr]of groups){const open=searching?!ui.decClosed.has(key(k)):ui.decOpen.has(key(k)),lab=k?`${k} – ${k+9}`:"Sem ano";
      const sec=h("section",{class:"dec"+(open?" open":"")}),hd=h("button",{type:"button",class:"dech","aria-expanded":String(open),onclick:()=>{if(open){ui.decOpen.delete(key(k));ui.decClosed.add(key(k))}else{ui.decOpen.add(key(k));ui.decClosed.delete(key(k))}const y=scrollY;renderList();scrollTo(0,y)}},h("span",{class:"arr","aria-hidden":"true"},open?"▾":"▸"),h("span",{class:"dl"},lab),h("span",{class:"dn"},String(arr.length)));
      sec.append(hd);if(open){const b=h("div",{class:ui.view});if(w)b.style.gridTemplateColumns=`repeat(auto-fill,minmax(min(100%,${w}px),1fr))`;arr.forEach(it=>b.append(mkRow(it)));sec.append(b)}
      wrap.append(sec)}
    listArea.replaceChildren(wrap);return}
  for(const it of all)box.append(mkRow(it));
  listArea.replaceChildren(box);if(ui.view==="list"&&!ui.order)fitColumns(box,all,col)}
/* texto junto à miniatura: campos, ordem, títulos e linhas definidos por coleção, para lista e para cartazes */
const plainByDefault=f=>f.role==="pt"||f.role==="year";
function layoutOf(col,mode,c=cfg){
  const saved=col.lay?.[mode],list=saved||(col.list||[]).map((id,i)=>{const f=c.fields.find(f=>f.id===id);return{id,label:!!f&&!plainByDefault(f),join:mode==="list"&&i>0}});
  return list.filter(x=>{const f=c.fields.find(f=>f.id===x.id);return f&&f.role!=="title"&&applies(f,col.id)})}
function metaLines(it,col,c=cfg,mode=ui.view){
  const lines=[];
  for(const x of layoutOf(col,mode,c)){const f=c.fields.find(f=>f.id===x.id);if(!val(it,f)||!applies(f,it.col))continue;const part={label:x.label?f.label:"",text:fmt(f,val(it,f))};
    if(x.join&&lines.length)lines[lines.length-1].push(part);else lines.push([part])}
  if(it.col&&colOf(it).kind==="series"&&it.seasons?.length){const eps=!epShown()?[]:it.seasons.flatMap(s=>s.eps);lines.push([{label:"",text:`${it.seasons.length} temp.`+(eps.length?` · ${eps.filter(e=>e.seen).length}/${eps.length} episódios vistos`:"")}])}
  return lines}
const metaNode=lines=>h("span",{class:"meta"},lines.map(l=>h("span",{class:"ln"+(l.length>1?" multi":"")},l.map(p=>h("span",{class:"fi"},p.label&&h("span",{class:"k"},p.label+" "),h("span",{class:"v"},p.text))))));
const whyText=it=>colOf(it).name+" · "+it.todo[0]+(it.todo.length>1?` (+${it.todo.length-1})`:"");
/* largura (px) que o texto de uma ficha precisa na vista em lista */
const measurer=document.createElement("canvas").getContext("2d");
function textWidth(it,col,c){const rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16,css=getComputedStyle(document.documentElement),body=css.getPropertyValue("--body");
  const width=(font,t)=>{measurer.font=font;return measurer.measureText(t).width},t=titleOf(it);
  let w=width(`400 ${1.15*rem}px ${css.getPropertyValue("--disp")}`,t)+t.length*.035*rem;
  for(const l of metaLines(it,col,c,"list")){const box=l.length>1;let x=0;l.forEach((p,i)=>{if(box)x+=16+(i?6:0);
    if(p.label){const k=(p.label+" ").toUpperCase();x+=width(`800 ${.64*rem}px ${body}`,k)+k.length*.03*rem}x+=width(`500 ${.8*rem}px ${body}`,p.text)});w=Math.max(w,x)}
  if(col.kind==="todo")w=Math.max(w,width(`500 ${.8*rem}px ${body}`,whyText(it)));return Math.ceil(w)+6}
const ROW_EXTRA=66; /* miniatura, espaços e contorno */
/* a largura das colunas acompanha o texto mais comprido, sem passar a largura do ecrã */
const colWidth=(all,col)=>Math.max(240,all.reduce((m,i)=>Math.max(m,textWidth(i,col)),0)+ROW_EXTRA);
function fitColumns(box,all,col){const w=colWidth(all,col);box.style.gridTemplateColumns=`repeat(auto-fill,minmax(min(100%,${w}px),1fr))`}
function startDrag(e,row,box,after){e.preventDefault();row.classList.add("dragging");let y=e.clientY;
  const move=ev=>{y=ev.clientY;const next=[...box.children].filter(c=>c!==row).find(c=>{const r=c.getBoundingClientRect();return y<r.top+r.height/2});if(next){if(row.nextSibling!==next)box.insertBefore(row,next)}else if(box.lastChild!==row)box.append(row)};
  const sc=box.closest(".sb"),tick=setInterval(()=>{const d=y<80?-12:y>innerHeight-80?12:0;if(d)sc?sc.scrollTop+=d:scrollBy(0,d)},16);
  const end=()=>{clearInterval(tick);removeEventListener("pointermove",move);removeEventListener("pointerup",end);removeEventListener("pointercancel",end);row.classList.remove("dragging");if(after)after();else ui.order=[...box.children].map(c=>c.dataset.id)};
  addEventListener("pointermove",move);addEventListener("pointerup",end);addEventListener("pointercancel",end)}
const orderChanged=()=>!!ui.order&&ui.order.some((id,i)=>sorted()[i]?.id!==id);
async function saveOrder(sure){if(sure!==true&&!await confirmBox("Guardar a nova ordem?","A ordem manual desta coleção será substituída.","Guardar ordem"))return;
  await busy("A guardar a ordem…",async()=>{const changed=ui.order.map((id,i)=>({it:items.get(id),i})).filter(x=>x.it&&x.it.pos!==x.i).map(x=>({...x.it,pos:x.i}));
    await store.saveItems(changed);changed.forEach(x=>items.set(x.id,x));ui.order=null;render();toast("Ordem guardada")})}
const toTop=()=>scrollTo({top:0,behavior:"smooth"});
/* ---------- usar como app: sem barra de endereço, em ecrã inteiro ou maximizada ---------- */
const isApp=matchMedia("(display-mode: standalone),(display-mode: fullscreen),(display-mode: minimal-ui)").matches||navigator.standalone===true;
const canFs=!!document.documentElement.requestFullscreen&&document.fullscreenEnabled!==false;
const enterFs=()=>document.documentElement.requestFullscreen({navigationUI:"hide"}).catch(e=>console.warn(e));
/* a app instalada no computador abre a ocupar o ecrã todo */
if(isApp&&matchMedia("(pointer:fine)").matches)try{moveTo(screen.availLeft||0,screen.availTop||0);resizeTo(screen.availWidth,screen.availHeight)}catch(e){}
/* num separador, os navegadores só deixam passar a ecrã inteiro depois de um clique: usa-se o primeiro */
let autoFs=!isApp&&canFs;
addEventListener("click",e=>{
  if(!autoFs||pref.get("fs","1")==="0"||document.fullscreenElement||!document.querySelector(".tabs"))return;
  if(meta.role==="pc"&&meta.dir&&!folderOk)return; /* este clique serve para autorizar a pasta */
  if(e.target.closest?.("input,label,a,select,textarea,#quit,.install"))return;
  autoFs=false;enterFs()},true);
let installEvent=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvent=e;if(document.querySelector(".tabs")&&!layers.length&&!ui.order)render()});
addEventListener("appinstalled",()=>{installEvent=null;pref.set("noinstall","1");document.querySelector(".install")?.remove()});
async function install(){
  if(installEvent){const e=installEvent;installEvent=null;e.prompt();await e.userChoice;return}
  const L=sheet("Usar como app",{dlg:true}),ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),android=/Android/.test(navigator.userAgent);
  L.body.append(...(location.protocol==="file:"?[h("p",{},"Aberta a partir de um ficheiro, a app não pode ser instalada. Publique-a primeiro (ver o guia, ponto 1) e abra o endereço publicado."),canFs&&h("p",{},"Entretanto pode usar o ecrã inteiro: Definições > Aspeto, ou a tecla F11.")]:
    ios?[h("p",{},"No iPhone ou iPad:"),h("ol",{},h("li",{},"Abra o endereço no Safari."),h("li",{},"Toque em Partilhar."),h("li",{},"“Adicionar ao ecrã principal”."),h("li",{},"Abra sempre pelo ícone novo e configure a app aí."))]:
    android?[h("p",{},"No Android:"),h("ol",{},h("li",{},"Abra o endereço no Chrome."),h("li",{},"Menu ⋮ > “Instalar app” ou “Adicionar ao ecrã principal”."),h("li",{},"Abra pelo ícone novo."))]:
    [h("p",{},"No computador (Chrome ou Edge):"),h("ol",{},h("li",{},"Carregue no ícone “Instalar” na barra de endereço (no Edge também em ⋯ > Aplicações)."),h("li",{},"Abra pelo ícone novo, no menu Iniciar ou no ambiente de trabalho."))]).filter(Boolean));
  L.foot.append(btn("Percebi",L.close,"pri"))}
const installBar=()=>!isApp&&pref.get("noinstall","")!=="1"&&h("div",{class:"install",role:"note"},h("span",{},"Use como app, sem a barra de endereço."),
  btn(installEvent?"Instalar":"Como fazer",install,"sm"),btn("✕",e=>{pref.set("noinstall","1");e.target.closest(".install").remove()},"sm",{"aria-label":"Não mostrar este aviso"}));
const floatHome=btn("⌂ Home",toTop,"totop",{hidden:true,"aria-label":"Voltar ao topo"});document.body.append(floatHome);
addEventListener("scroll",()=>floatHome.hidden=scrollY<220||!document.querySelector(".tabs"),{passive:true});
function render(){
  const col=curCol();ui.col=col.id;const mine=[...items.values()].filter(i=>inCol(i,col));
  const filters=filterFields().filter(f=>(col.kind==="todo"||applies(f,col.id))&&mine.some(i=>filterValues(i,f).length));
  for(const[id,v]of Object.entries(ui.filters)){const f=filters.find(f=>f.id===id);if(!f||!mine.some(i=>filterValues(i,f).some(x=>norm(x)===norm(v))))delete ui.filters[id]}
  const active=Object.keys(ui.filters).length;
  const sorts=sortList();if(ui.sort!=="manual"&&!sorts.some(s=>s.id===ui.sort))ui.sort="manual";
  const set=(k,v)=>{ui[k]=v;pref.set(k,k==="desc"?(v?"1":""):v);render()};
  const count=mine.length;
  const leave=async c=>{if(ui.order){const r=orderChanged()?await askSave("A nova ordem ainda não foi guardada."):"discard";if(r==="cancel")return;if(r==="save")await saveOrder(true);else ui.order=null}set("col",c.id)};
  const tab=c=>{const n=[...items.values()].filter(i=>inCol(i,c)).length;return btn([c.name,h("span",{class:"n"+(c.kind==="todo"&&n?" alert":"")},String(n))],()=>leave(c),c.id===col.id?"on":"",{"aria-label":`${c.name} (${n})`,"aria-current":c.id===col.id?"page":null,"data-tab":c.id})};
  const left=document.querySelector(".tabs")?.scrollLeft||0,warn=meta.role==="pc"&&!folderOk;
  $app.replaceChildren(...[
    h("header",{},h("div",{class:"brand",onclick:toTop,title:"Voltar ao topo"},h("img",{src:"icon-192.png",alt:"",class:"logo"}),h("h1",{},"A Minha Cinemateca")),h("div",{class:"row"},btn("⌂ Home",toTop,"",{id:"home","aria-label":"Home: voltar ao topo"}),btn("⏻ Fechar app",exitApp,"",{id:"quit","aria-label":"Fechar app"}),btn([h("span",{},"⟳"),h("span",{class:"lbl"}," Sincronizar")],()=>doSync(false),"quiet",{id:"sync"}),btn([h("span",{},"⚙"),h("span",{class:"lbl"}," Definições")],openSettings,"gear"+(warn?" warn":""),{id:"settings",title:warn?"A pasta das fotografias não está ligada":null}))),
    h("div",{class:"lights","aria-hidden":"true"}),
    installBar(),
    h("div",{class:"top"},h("div",{class:"tabrow"},h("nav",{class:"tabs","aria-label":"Separadores"},cfg.collections.map(tab),tab(TODO),meta.role==="pc"&&btn("+ Coleção",addCollection,"add")),count>DEC_MIN&&pref.get("dec","1")==="1"&&h("div",{class:"decbtns",role:"group","aria-label":"Abrir ou fechar as décadas"},btn("+",()=>{(ui.decKeys||[]).forEach(k=>{ui.decOpen.add(k);ui.decClosed.delete(k)});renderList()},"sm",{id:"decall","aria-label":"Abrir todas as décadas"}),btn("−",()=>{(ui.decKeys||[]).forEach(k=>{ui.decOpen.delete(k);ui.decClosed.add(k)});renderList()},"sm",{id:"decnone","aria-label":"Fechar todas as décadas"}))),
    ui.order?h("div",{class:"bar"},h("div",{class:"grow"},"Arraste pelo símbolo ≡ para ordenar."),btn("Cancelar",()=>{ui.order=null;render()}),btn("Guardar ordem",saveOrder,"pri")):
    h("div",{class:"bar"},searchBox(),
      h("select",{id:"sort","aria-label":"Ordenar por",onchange:e=>{const s=sorts.find(s=>s.id===e.target.value);ui.desc=!!s?.desc;pref.set("desc",ui.desc?"1":"");set("sort",e.target.value)}},h("option",{value:"manual"},col.kind==="todo"?"Ordem alfabética":"Ordem manual"),sorts.map(s=>h("option",{value:s.id,selected:ui.sort===s.id},"Ordenar: "+s.f.label))),
      ui.sort!=="manual"?btn(ui.desc?"↓ Decrescente":"↑ Crescente",()=>set("desc",!ui.desc)):(col.kind!=="todo"&&count>1?btn("Reordenar",()=>{ui.q="";ui.filters={};ui.order=sorted().map(i=>i.id);render()}):false),
      btn(ui.view==="list"?"▦ Cartazes":"☰ Lista",()=>set("view",ui.view==="list"?"grid":"list"))),
    !ui.order&&filters.length?h("div",{class:"chips"},filters.map(f=>{const v=ui.filters[f.id];return btn(v?f.label+": "+v:f.label+" ▾",()=>filterPicker(f,mine),"sm"+(v?" on":""),{"data-filter":f.id,"aria-haspopup":"dialog"})}),
      active&&btn("✕ Limpar filtros",()=>{ui.filters={};render()},"sm clear-filters")):false),
    listArea,
    !ui.order&&col.kind!=="todo"?btn("+ Adicionar",()=>openForm(null),"fab"):false].filter(Boolean));
  document.querySelector(".tabs").scrollLeft=left;
  renderList()}

/* ---------- ficha ---------- */
const factList=(it,target)=>h("dl",{},cfg.fields.filter(f=>f.role!=="title"&&f.role!=="pt"&&applies(f,target)&&val(it,f)).map(f=>h("div",{class:f.type==="long"?"wide":null},h("dt",{},f.label),h("dd",{},fmt(f,val(it,f))))));
const gallery=photos=>photos.length?h("div",{class:"photos"},photos.map((p,i)=>h("button",{type:"button",class:"th","aria-label":"Ampliar fotografia "+(i+1),onclick:()=>lightbox(photos,i)},i===0?bigImg(p):pImg(p),p.label&&h("b",{},p.label)))):"";
const epShown=()=>{const f=cfg.fields.find(f=>f.role==="eplist");return !f||!f.hidden};
const epFields=(c=cfg)=>c.fields.filter(f=>applies(f,"ep")),epRole=(r,c=cfg)=>c.fields.find(f=>f.role===r&&applies(f,"ep")),epHas=r=>!!epRole(r),epCustom=(c=cfg)=>epFields(c).filter(f=>!EPR.includes(f.role));
const epText=s=>s.eps.length?`${s.eps.filter(e=>e.seen).length}/${s.eps.length} episódios vistos`:"Sem episódios registados";
function openView(id){
  remember();let it=items.get(id);if(!it)return;const col=colOf(it);
  const L=sheet(titleOf(it));L.body.classList.add("view");
  const pt=val(it,fieldBy("pt"));if(pt&&pt!==titleOf(it))L.body.append(h("div",{class:"sub"},pt));
  if(it.todo?.length)L.body.append(h("div",{class:"box"},h("b",{},"A preencher / confirmar"),it.todo.map(t=>h("div",{style:"overflow-wrap:anywhere"},"• "+t)),btn("Marcar como corrigida",async()=>{if(!await confirmBox("Marcar como corrigida?","A ficha sai do separador “A preencher”.","Marcar"))return;const n={...it,todo:[]};await store.saveItem(n);items.set(n.id,n);L.close();render();openView(n.id)},"sm")));
  L.body.append(gallery(it.photos),factList(it,col.id));
  if(col.kind==="series"&&it.seasons.length)L.body.append(h("h3",{},"Temporadas"),h("div",{class:"seasons"},it.seasons.map(s=>{const ph=s.photos||[];
    return h("div",{class:"season","data-s":s.id},h("button",{type:"button",class:"th","aria-label":ph.length?"Ampliar fotografias de "+s.name:"Abrir "+s.name,onclick:()=>ph.length?lightbox(ph):openSeason(it.id,s.id,L)},ph.length?pImg(ph[0]):String(s.n||s.name.charAt(0)),ph.length>1&&h("b",{},String(ph.length))),
      h("button",{type:"button",class:"info",onclick:()=>openSeason(it.id,s.id,L)},h("strong",{},s.name),h("span",{},epText(s)),s.v?.ano&&h("span",{},s.v.ano)))})));
  L.foot.append(btn("Apagar",async()=>{if(!await confirmBox("Apagar esta ficha?",`“${titleOf(it)}” e as suas fotografias serão apagados definitivamente.`,"Apagar",true))return;
      await busy("A apagar…",async()=>{await store.deleteItem(it.id);items.delete(it.id);await dropPhotos(allPhotos(it));L.close();render();toast("Ficha apagada")})},"bad"),...(col.kind==="wish"?[btn("✓ Já vi",()=>seen(it,L))]:[]),
    h("a",{class:"btn",href:"https://www.imdb.com/find/?q="+encodeURIComponent(titleOf(it)),target:"_blank",rel:"noopener"},"Procurar no IMDb ↗"),btn("Editar",()=>{L.close();openForm(id)},"pri"),btn("Fechar",L.close,"",{id:"vclose"}));
  L.el.classList.add("nohc");}
function openSeason(id,sid,parent){
  const it=items.get(id),s=it?.seasons.find(s=>s.id===sid);if(!s)return;
  const L=sheet(s.name);L.body.classList.add("view");
  L.body.append(h("div",{class:"sub"},titleOf(it)),gallery(s.photos||[]),factList({v:s.v||{}},"season"),...(epShown()?[h("h3",{},"Episódios")]:[]),
    !epShown()?"":s.eps.length?h("div",{class:"box"},h("b",{},epText(s)),s.eps.map(e=>h("div",{class:"ep"},epHas("epseen")&&h("span",{"aria-label":e.seen?"Visto":"Por ver"},e.seen?"✓":"○"),h("div",{},e.name,epCustom().filter(f=>e.x?.[f.id]).map(f=>h("div",{style:"color:var(--mut);font-size:.9rem"},f.label+": "+e.x[f.id])),epHas("epnote")&&e.note&&h("div",{style:"color:var(--mut);font-size:.9rem;white-space:pre-wrap"},e.note))))):h("div",{class:"note"},"Sem episódios registados."));
  L.foot.append(btn("Voltar à série",L.close),btn("Editar temporada",()=>{L.close();parent?.close();openForm(id,null,sid)},"pri"))}
function seen(it,parent){const L=sheet("Já vi",{dlg:true});const opts=cfg.collections.filter(c=>c.kind!=="wish"),sel=h("select",{id:"seenc"},opts.map(c=>h("option",{value:c.id,selected:c.kind===(it.wtype||"film")},c.name))),today_=h("input",{type:"checkbox",checked:true});
  L.body.append(h("label",{class:"f"},"Passar para",sel),h("label",{class:"c"},today_,"Registar a data de hoje em “Visto em”"));
  L.foot.append(btn("Cancelar",L.close),btn("Confirmar",async()=>{const c=opts.find(c=>c.id===sel.value);if(!await confirmBox("Mover a ficha?",`“${titleOf(it)}” passa para ${c.name}.`,"Mover"))return;
    const n=clone(it);n.col=c.id;const vf=cfg.fields.find(f=>f.id==="visto");if(today_.checked&&vf)n.v[vf.id]=today();
    if(!val(n,fieldBy("year")))n.todo=[...new Set([...(n.todo||[]),"Vista na Wish list: faltam dados"])];
    n.pos=[...items.values()].filter(i=>i.col===c.id).reduce((m,i)=>Math.max(m,i.pos+1),0);await store.saveItem(n);items.set(n.id,n);L.close();parent.close();render();toast("Movida para "+c.name)},"pri"))}

/* editor de uma lista de fotografias (ficha ou temporada) */
function photoEditor(list,touch,inputId,first="Capa"){
  const box=h("div",{class:"photos"});
  const draw=()=>box.replaceChildren(...list.map((p,i)=>h("div",{class:"ph"},h("button",{type:"button",class:"th","aria-label":"Ampliar",onclick:()=>lightbox(list,i)},pImg(p),i===0?h("b",{},first):p.label&&h("b",{},p.label)),
    h("div",{class:"row"},btn("‹",()=>{if(i){[list[i-1],list[i]]=[p,list[i-1]];touch();draw()}},"sm",{disabled:i===0,"aria-label":"Mover para a esquerda"}),btn("›",()=>{[list[i+1],list[i]]=[p,list[i+1]];touch();draw()},"sm",{disabled:i===list.length-1,"aria-label":"Mover para a direita"})),
    i>0&&btn("Usar como capa",()=>{list.splice(i,1);list.unshift(p);touch();draw()},"sm"),
    btn("Recortar",()=>editPhoto(p,()=>{touch();draw()}),"sm"),
    btn("Remover",async()=>{if(await confirmBox("Remover fotografia?","Sai desta ficha quando a guardar.","Remover",true)){list.splice(list.indexOf(p),1);touch();draw()}},"sm bad"))));
  const file=h("input",{type:"file",accept:"image/*",multiple:true,hidden:true,id:inputId,onchange:async e=>{const fs=[...e.target.files];e.target.value="";await busy("A preparar fotografias…",async()=>{for(const f of fs){list.push(await newPhoto(f));touch();draw()}})}});
  draw();return[box,h("div",{},btn("+ Adicionar fotografias",()=>file.click()),file)]}
/* ---------- escolhas e sugestões ---------- */
const GENRES=["Ação","Animação","Aventura","Biografia","Comédia","Crime","Documentário","Drama","Família","Fantasia","Faroeste","Ficção científica","Guerra","História","Mistério","Música","Romance","Terror","Thriller"];
const splitList=v=>String(v||"").split(/[,\/;\n]/).map(s=>s.trim()).filter(Boolean);
const splitNames=v=>String(v||"").replace(/,\s*(Jr|Sr)\b/g," $1").split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
const valuesOf=roleFields=>[...items.values()].flatMap(i=>[i.v,...(i.seasons||[]).map(s=>s.v||{})]).flatMap(v=>roleFields.map(f=>v[f.id]).filter(Boolean));
const uniq=l=>[...new Map(l.map(x=>[norm(x),x])).values()];
const alpha=(a,b)=>a.localeCompare(b,"pt");
function genreList(c=cfg){return uniq([...valuesOf(c.fields.filter(f=>f.role==="genre")).flatMap(splitList),...(c.genres||GENRES)]).sort(alpha)}
/* nomes já escritos noutras fichas, os mais frequentes primeiro */
function namePool(f){const roles=f.role==="actor"||f.role==="cast"?["actor","cast"]:null,fs=roles?cfg.fields.filter(x=>roles.includes(x.role)):[f],n=new Map();
  for(const x of valuesOf(fs).flatMap(splitNames)){const k=norm(x),o=n.get(k);if(o)o[1]++;else n.set(k,[x,1])}
  return[...n.values()].sort((a,b)=>b[1]-a[1]||alpha(a[0],b[0])).map(x=>x[0])}
function suggest(input,f,multi){
  const list=h("div",{class:"ac-list",hidden:true,onpointerdown:e=>e.preventDefault(),onmousedown:e=>e.preventDefault()});let pool=null,quiet=false;
  const parts=()=>{const v=input.value,i=multi?v.lastIndexOf(",")+1:0;return[v.slice(0,i),v.slice(i).trim()]};
  const draw=()=>{if(quiet)return;const[head,last]=parts(),q=norm(last);pool||=namePool(f);
    const found=q?pool.filter(x=>{const n=norm(x);return n!==q&&(n.startsWith(q)||n.includes(" "+q))}).slice(0,6):[];list.hidden=!found.length;
    list.replaceChildren(...found.map(x=>btn(x,()=>{input.value=head?head+" "+x:x;quiet=true;input.dispatchEvent(new Event("input"));quiet=false;list.hidden=true})))};
  input.setAttribute("autocomplete","off");input.addEventListener("input",draw);input.addEventListener("focus",()=>{pool=null});input.addEventListener("blur",()=>list.hidden=true);
  return h("div",{class:"ac"},input,list)}
function yearPicker(current,fallback,done){
  const L=sheet("Escolher o ano",{dlg:true}),last=new Date().getFullYear()+5,cur=+current||0,start=Math.floor((cur||+fallback||new Date().getFullYear())/10)*10;
  const grid=h("div",{class:"years"}),pick=v=>{L.close();done(v)};
  const decades=[];for(let d=Math.floor(last/10)*10;d>=1880;d-=10)decades.push(d);
  const draw=d=>{sel.value=d;grid.replaceChildren(...Array.from({length:10},(_,i)=>d+i).filter(y=>y>=1888&&y<=last).map(y=>btn(String(y),()=>pick(String(y)),y===cur?"on":"")))};
  const sel=h("select",{id:"decade","aria-label":"Década",onchange:e=>draw(+e.target.value)},decades.map(d=>h("option",{value:d},"Anos "+d+"–"+(d+9))));
  L.body.append(h("div",{class:"row nowrap"},btn("‹",()=>draw(Math.max(1880,+sel.value-10)),"",{"aria-label":"Década anterior"}),h("div",{class:"grow"},sel),btn("›",()=>draw(Math.min(decades[0],+sel.value+10)),"",{"aria-label":"Década seguinte"})),grid);
  L.foot.append(btn("Sem ano",()=>pick("")),btn("Cancelar",L.close));draw(start)}
function genrePicker(label,current,done){
  const L=sheet(label,{dlg:true}),on=new Set(splitList(current).map(norm));let all=uniq([...splitList(current),...genreList()]).sort(alpha);
  const grid=h("div",{class:"checks"}),draw=()=>grid.replaceChildren(...all.map(g=>h("label",{class:"c"},h("input",{type:"checkbox","data-g":g,checked:on.has(norm(g)),onchange:e=>e.target.checked?on.add(norm(g)):on.delete(norm(g))}),g)));
  const input=h("input",{id:"newgenre",placeholder:"Outro género"}),add=()=>{const g=input.value.trim().replace(/[,\/;]/g," ");if(!g)return input.focus();if(!all.some(x=>norm(x)===norm(g)))all=[...all,g].sort(alpha);on.add(norm(g));input.value="";draw()};
  input.addEventListener("keydown",e=>{if(e.key==="Enter")add()});
  L.body.append(grid,h("div",{class:"row nowrap"},h("div",{class:"grow"},input),btn("Adicionar género",add,"sm")));
  L.foot.append(btn("Cancelar",L.close),btn("Aplicar",()=>{if(input.value.trim())add();L.close();done(all.filter(g=>on.has(norm(g))).join(", "))},"pri"));draw()}
function fieldInputs(v,target,prefix,touch){return cfg.fields.filter(f=>applies(f,target)).map(f=>{const id=prefix+f.id,set=x=>{v[f.id]=x;touch()};
  const group=(...k)=>h("div",{class:"f","data-field":f.id},h("span",{},f.label),...k);
  if(["year","yearEnd","genre"].includes(f.role)){
    const empty=f.role==="genre"?"Escolher género…":"Escolher ano…";
    const b=btn(String(v[f.id]||"")||empty,()=>{const done=x=>{set(x);b.textContent=x||empty;b.classList.toggle("none",!x)};
      f.role==="genre"?genrePicker(f.label,v[f.id],done):yearPicker(v[f.id],v[fieldBy("year")?.id],done)},"pick"+(v[f.id]?"":" none"),{id,"aria-haspopup":"dialog","aria-label":f.label});
    return group(b)}
  if(f.role==="cast"||f.type==="names"){
    const names=splitNames(v[f.id]);if(!names.length)names.push("");const rows=h("div",{class:"names"}),sync=()=>set(names.map(x=>x.trim()).filter(Boolean).join(", "));
    const one=f.role==="cast"||f.role==="actor"?"ator":"nome";
    const draw=focus=>{rows.replaceChildren(...names.map((n,i)=>{const input=h("input",{id:i?id+"_"+i:id,value:n,placeholder:(one==="ator"?"Ator ":"Nome ")+(i+1),"aria-label":f.label+" "+(i+1),enterkeyhint:"next",oninput:e=>{names[i]=e.target.value;sync()},onkeydown:e=>{if(e.key==="Enter"){e.preventDefault();add()}}});
      return h("div",{class:"row nowrap"},suggest(input,f),btn("✕",()=>{names.splice(i,1);if(!names.length)names.push("");sync();draw()},"sm",{"aria-label":"Remover "+one+" "+(i+1)}))}));if(focus)rows.querySelectorAll("input")[names.length-1].focus()};
    const add=()=>{if(names[names.length-1].trim())names.push("");draw(true)};
    draw();return group(rows,h("div",{},btn("+ Adicionar "+one,add,"sm")))}
  const a={id,value:v[f.id]??"",oninput:e=>set(e.target.value)};
  const el=f.type==="long"?h("textarea",a):h("input",{...a,type:f.type==="date"?"date":"text",inputmode:f.type==="number"?"decimal":null});
  if(f.role==="actor"||f.role==="director")return group(suggest(el,f,f.role==="director"));
  return h("label",{class:"f"},f.label,el)})}
async function savePhotos(list,created,msg){const out=[];for(const p of list){msg("A guardar fotografias…");const o={id:p.id,tv:p.tv||0,edit:p.edit,src:p.src,ext:p.ext,label:p.label};
  if(p.nb&&p.nb.o){created.push(o);await dbPut("blobs",p.id+"_v",p.nb.v);await dbPut("blobs",p.id+"_t"+o.tv,p.nb.t);await saveOriginal(o,p.nb.o)}
  else if(p.dirtyThumb){o.tv++;await dbPut("blobs",p.id+"_t"+o.tv,p.nb.t)}out.push(o)}return out}

function openForm(id,draft,seasonId){
  const orig=id?items.get(id):null;let col=orig?colOf(orig):curCol().kind==="todo"?cfg.collections[0]:curCol();
  if(draft)col=cfg.collections.find(c=>c.id===draft.d.col)||col;
  const d=draft?draft.d:orig?clone(orig):{id:"",col:col.id,v:{},photos:[],seasons:[],pos:0,created:Date.now()};
  d.seasons.forEach(s=>{s.v||={};s.photos||=[]});allPhotos(d).forEach(p=>p.key=uid());let complete=!!draft?.complete;let dirty=!!draft;let draftTimer;const touch=()=>{dirty=true;clearTimeout(draftTimer);draftTimer=setTimeout(keepDraft,500)};
  const forget=()=>{clearTimeout(draftTimer);unsaved.form=null;if(meta.draft)setMeta("draft",null).catch(console.warn);L.close()};
  const L=sheet(orig?"Editar ficha":"Nova ficha em "+col.name,{onClose:async()=>{if(!dirty)return forget();const r=await askSave("Alterou esta ficha e ainda não guardou.");if(r==="discard")forget();else if(r==="save")await save(true)}});
  unsaved.form={dirty:()=>dirty,draft:()=>({id:id||null,d,complete}),save:()=>save(true)};
  const pbox=h("div",{style:"display:grid;gap:10px"}),sbox=h("div",{style:"display:grid;gap:10px"}),fbox=h("div",{style:"display:grid;gap:12px"});
  const drawPhotos=()=>pbox.replaceChildren(...photoEditor(d.photos,touch,"files"));
  const drawFields=()=>fbox.replaceChildren(...fieldInputs(d.v,col.id,"f_",touch));
  const drawSeasons=openId=>{if(col.kind!=="series"){sbox.replaceChildren();return}const open=new Set([...sbox.querySelectorAll("details[open]")].map(x=>x.dataset.s));if(openId)open.add(openId);
    sbox.replaceChildren(h("h3",{},"Temporadas"),...d.seasons.map(s=>h("details",{class:"box","data-s":s.id,open:open.has(s.id)},h("summary",{},s.eps.length?`${s.name} (${s.eps.length} ep.)`:s.name),
      h("label",{class:"f"},"Nome da temporada",h("input",{value:s.name,"aria-label":"Nome da temporada",oninput:e=>{s.name=e.target.value;touch()}})),
      h("b",{},"Fotografias da temporada"),...photoEditor(s.photos,touch,"files_"+s.id),
      ...fieldInputs(s.v,"season","s_"+s.id+"_",touch),...(epShown()?[h("b",{},"Episódios")]:[]),
      (epShown()?s.eps:[]).map((ep,i)=>h("div",{class:"box"},h("div",{class:"ep"},epHas("epseen")&&h("input",{type:"checkbox",checked:ep.seen,"aria-label":"Visto",onchange:e=>{ep.seen=e.target.checked;touch()}}),h("input",{value:ep.name,"aria-label":"Nome do episódio",oninput:e=>{ep.name=e.target.value;touch()}}),btn("✕",async()=>{if(await confirmBox("Remover episódio?",ep.name,"Remover",true)){s.eps.splice(i,1);touch();drawSeasons(s.id)}},"sm bad",{"aria-label":"Remover episódio"})),epHas("epnote")&&h("input",{value:ep.note||"",placeholder:epRole("epnote").label,"aria-label":epRole("epnote").label,oninput:e=>{ep.note=e.target.value;touch()}}),...epCustom().map(f=>h("input",{value:ep.x?.[f.id]||"",placeholder:f.label,"aria-label":f.label,oninput:e=>{(ep.x=ep.x||{})[f.id]=e.target.value;touch()}})))),
      h("div",{class:"row"},epShown()&&btn("+ Episódio",()=>{s.eps.push({id:uid(),name:"Episódio "+(s.eps.length+1),seen:false,note:""});touch();drawSeasons(s.id)},"sm"),epShown()&&btn("Marcar todos vistos",()=>{s.eps.forEach(e=>e.seen=true);touch();drawSeasons(s.id)},"sm"),btn("Apagar temporada",async()=>{if(await confirmBox("Apagar temporada?",`${s.name}, as suas fotografias e episódios.`,"Apagar",true)){d.seasons.splice(d.seasons.indexOf(s),1);touch();drawSeasons()}},"sm bad")))),
      btn("+ Temporada",()=>{const n=d.seasons.reduce((m,s)=>Math.max(m,s.n||0),0)+1,s={id:uid(),n,name:"Temporada "+n,eps:[],v:{},photos:[]};d.seasons.push(s);touch();drawSeasons(s.id)}))};
  const wt=h("label",{class:"f"}),drawType=()=>{wt.hidden=col.kind!=="wish";wt.replaceChildren("Tipo",h("select",{id:"wtype",onchange:e=>{d.wtype=e.target.value;touch()}},h("option",{value:"film",selected:d.wtype!=="series"},"Filme"),h("option",{value:"series",selected:d.wtype==="series"},"Série")))};drawType();
  const where=h("label",{class:"f"},"Filme ou série (onde fica a ficha)",h("select",{id:"col",onchange:e=>{col=cfg.collections.find(c=>c.id===e.target.value);d.col=col.id;touch();drawType();drawFields();drawSeasons()}},cfg.collections.map(c=>h("option",{value:c.id,selected:c.id===col.id},c.name+(c.kind==="film"?" — filme":c.kind==="series"&&c.id!=="series"?" — série":"")))));
  const todoBox=d.todo?.length||(!orig&&meta.role==="phone"&&col.kind!=="wish")?h("div",{class:"box"},h("b",{},"A preencher / confirmar"),(d.todo||[]).map(t=>h("div",{style:"overflow-wrap:anywhere"},"• "+t)),h("label",{class:"c"},h("input",{type:"checkbox",id:"complete",checked:complete,onchange:e=>{complete=e.target.checked;touch()}}),"A ficha está completa")):"";
  L.body.append(todoBox,where,wt,h("h3",{},"Capa e fotografias"),pbox,
    h("h3",{},"Informação"),store.auto?h("div",{class:"box"},btn("✨ Preencher automaticamente",()=>autofill(d,col,()=>{touch();d.seasons.forEach(s=>{s.v||={};s.photos||=[]});drawFields();drawSeasons()})),h("div",{style:"color:var(--mut);font-size:.85rem"},"Escreva primeiro o nome. Pode confirmar e escolher o que quer aplicar.")):"",fbox,sbox);
  drawPhotos();drawFields();drawSeasons(seasonId);
  if(seasonId)setTimeout(()=>sbox.querySelector(`details[data-s="${seasonId}"]`)?.scrollIntoView({block:"start"}),50);
  async function save(sure){
    const t=fieldBy("title"),name=String(d.v[t.id]||"").trim()||String(d.v[fieldBy("pt")?.id]||"").trim();
    if(!name){toast("Escreva o nome antes de guardar");document.getElementById("f_"+t.id)?.focus();return}
    const flatten=col.kind==="film"&&d.seasons.length;
    if((!sure||flatten)&&!await confirmBox("Guardar ficha?",flatten?`“${name}” fica como filme: as temporadas são removidas e as suas fotografias passam para a ficha.`:`Confirma que quer guardar “${name}”?`,"Guardar"))return;
    const ok=await busy("A guardar…",async msg=>{const created=[];
      try{let photos=await savePhotos(d.photos,created,msg),seasons=[];for(const s of d.seasons)seasons.push({...s,photos:await savePhotos(s.photos,created,msg)});
        if(flatten){photos=[...photos,...seasons.flatMap(s=>s.photos.map(p=>({...p,label:[s.name,p.label].filter(Boolean).join(" · ")})))];seasons=[]}
        const rec={...d,col:col.id,id:d.id||store.newId(),photos,seasons};
        if(complete)rec.todo=[];else if(!orig&&meta.role==="phone"&&col.kind!=="wish")rec.todo=["Criada no telemóvel"];
        if(!orig||orig.col!==col.id){const same=[...items.values()].filter(i=>i.col===col.id);rec.pos=same.length?Math.max(...same.map(i=>i.pos))+1:0}
        else rec.pos=items.get(orig.id)?.pos??orig.pos;
        await store.saveItem(rec);items.set(rec.id,rec);
        if(orig){const keep=new Set(allPhotos(rec).map(p=>p.id));await dropPhotos(allPhotos(orig).filter(p=>!keep.has(p.id)))}
        d.id=rec.id;return true}catch(e){await dropPhotos(created);throw e}});
    if(ok){forget();render();openView(d.id);toast("Ficha guardada")}}
  L.foot.append(btn("Cancelar",()=>L.ask()),btn("Guardar",()=>save(false),"pri"))}

async function tmdb(caminho, params) {
  const u = new URL("https://api.themoviedb.org/3" + caminho), h = {};
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  if (meta.tmdb.length > 50) h.authorization = "Bearer " + meta.tmdb; else u.searchParams.set("api_key", meta.tmdb);
  const r = await fetch(u, { headers: h });
  if (!r.ok) throw new Error("O serviço TMDB respondeu " + r.status);
  return r.json();
}

async function procurar(q, serie, ano) {
  const r = await tmdb("/search/" + (serie ? "tv" : "movie"), { query: q, language: "pt-PT", [serie ? "first_air_date_year" : "year"]: /^\d{4}$/.test(ano) ? ano : "" });
  return r.results.slice(0, 8).map(x => ({ id: x.id, nome: x.title || x.name, original: x.original_title || x.original_name, ano: (x.release_date || x.first_air_date || "").slice(0, 4) }));
}
async function detalhes(n, serie) {
  const tipo = serie ? "tv" : "movie";
        const x = await tmdb(`/${tipo}/${n}`, { language: "pt-PT", append_to_response: serie ? "aggregate_credits,external_ids" : "credits,external_ids" });
        const elenco = ((serie ? x.aggregate_credits : x.credits)?.cast || []).slice(0, 8).map(a => a.name);
        const data = x.release_date || x.first_air_date || "", imdbId = x.external_ids?.imdb_id || x.imdb_id;
        let imdb = null;
        if (meta.omdb && imdbId) try {
          const o = await (await fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(meta.omdb)}&i=${encodeURIComponent(imdbId)}`)).json();
          if (o.imdbRating && o.imdbRating !== "N/A") imdb = o.imdbRating;
        } catch {}
        return ({ title: x.original_title || x.original_name, pt: (x.title || x.name) !== (x.original_title || x.original_name) ? x.title || x.name : "", year: data.slice(0, 4), release: data, actor: elenco[0], cast: elenco.slice(1).join(", "),
          genre: (x.genres || []).map(g => g.name).join(", "), director: serie ? (x.created_by || []).map(c => c.name).join(", ") : (x.credits?.crew || []).filter(c => c.job === "Director").map(c => c.name).join(", "),
          summary: x.overview, imdb, seasons: serie ? (x.seasons || []).filter(s => s.season_number > 0).map(s => s.episode_count) : null });
      }
async function autofill(d,col,done){
  const name=String(d.v[fieldBy("title").id]||d.v[fieldBy("pt")?.id]||"").trim();if(!name){toast("Escreva primeiro o nome");return}
  const serie=col.kind==="series"||d.wtype==="series";
  const found=await busy("A procurar…",async()=>procurar(name,serie,val(d,fieldBy("year"))));if(!found)return;
  if(!found.length){toast("Nada encontrado. Experimente o nome original ou retire o ano.");return}
  const pick=await new Promise(res=>{const P=sheet("Qual é o título certo?",{dlg:true,onClose:()=>{P.close();res(null)}});
    P.body.append(...found.map(x=>btn(`${x.original}${x.ano?" ("+x.ano+")":""}${x.original!==x.nome?" · "+x.nome:""}`,()=>{P.close();res(x)})))});
  if(!pick)return;
  const r=await busy("A obter os dados…",async()=>detalhes(pick.id,serie));if(!r)return;
  const L=sheet("Confirmar dados encontrados",{dlg:true}),picks=[];
  L.body.append(h("div",{class:"note"},`${pick.nome}. Escolha o que quer aplicar.${r.imdb?"":" A nota IMDb não está disponível."}`));
  for(const f of cfg.fields){if(!f.role||!applies(f,col.id))continue;const v=r[f.role];if(v==null||v==="")continue;if(d.v[f.id]===String(v))continue;const cb=h("input",{type:"checkbox","data-f":f.id,checked:!d.v[f.id]||f.role==="title"});picks.push(()=>{if(cb.checked)d.v[f.id]=String(v)});
    L.body.append(h("label",{class:"c"},cb,h("div",{},h("b",{},f.label+": "),String(v),d.v[f.id]?h("div",{style:"color:var(--mut);font-size:.85rem"},"Atual: "+d.v[f.id]):false)))}
  const ss=Array.isArray(r.seasons)?r.seasons.filter(n=>Number.isInteger(n)&&n>0&&n<=400).slice(0,60):[];
  if(serie&&ss.length&&!d.seasons.length){const cb=h("input",{type:"checkbox",checked:true});picks.push(()=>{if(cb.checked)d.seasons=ss.map((n,i)=>({id:uid(),n:i+1,v:{},photos:[],name:"Temporada "+(i+1),eps:Array.from({length:n},(_,j)=>({id:uid(),name:"Episódio "+(j+1),seen:false,note:""}))}))});L.body.append(h("label",{class:"c"},cb,`Criar ${ss.length} temporadas (${ss.join(", ")} episódios)`))}
  L.foot.append(btn("Cancelar",L.close),btn("Aplicar selecionados",()=>{picks.forEach(p=>p());L.close();done()},"pri"))}

/* ---------- coleções e definições ---------- */
function addCollection(){const L=sheet("Nova coleção",{dlg:true});const n=h("input",{id:"cn",placeholder:"Ex.: Documentários"}),k=h("select",{id:"ck"},h("option",{value:"film"},"Filmes (uma ficha por título)"),h("option",{value:"series"},"Séries (com temporadas e episódios)"));
  L.body.append(h("label",{class:"f"},"Nome",n),h("label",{class:"f"},"Tipo",k));
  L.foot.append(btn("Cancelar",L.close),btn("Criar",async()=>{const name=n.value.trim();if(!name){n.focus();return}if(!await confirmBox("Criar coleção?",`Será criada a coleção “${name}”.`,"Criar"))return;
    const nx=clone(cfg),id=uid();nx.collections.splice(nx.collections.findIndex(c=>c.kind==="wish"),0,{id,name,kind:k.value,list:["titulo","ano","genero"].filter(i=>nx.fields.some(f=>f.id===i))});
    if(await busy("A criar…",async()=>{await store.saveConfig(nx);cfg=nx;return true})){L.close();ui.col=id;pref.set("col",id);render()}},"pri"))}

function applyTheme(){const light=pref.get("theme","dark")==="light";if(light)document.documentElement.dataset.theme="light";else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name=theme-color]').content=light?"#f4efe6":"#080b12"}
function openSettings(){
  const d=clone(cfg),prevDefault=cfg.sortDefault;let dirty=false;const touch=()=>dirty=true;
  const shut=()=>{unsaved.settings=null;L.close()};
  const L=sheet("Definições",{onClose:async()=>{if(!dirty)return shut();const r=await askSave("Alterou as definições e ainda não guardou.");if(r==="discard")shut();else if(r==="save")await saveSettings(true)}});
  unsaved.settings={dirty:()=>dirty};
  let genres=null;const gbox=h("div",{class:"box"});
  const drawG=()=>{const list=genres||genreList(d).map(n=>({o:n,n})),change=()=>{genres=list;d.genres=list.map(g=>g.n.trim()).filter(Boolean);touch()};
    const used=g=>valuesOf(cfg.fields.filter(f=>f.role==="genre")).filter(v=>splitList(v).some(x=>norm(x)===norm(g))).length;
    const input=h("input",{id:"addgenre",placeholder:"Novo género"}),add=()=>{const n=input.value.trim().replace(/[,\/;]/g," ");if(!n)return input.focus();if(list.some(g=>norm(g.n)===norm(n))){toast("Esse género já existe");return}list.push({o:null,n});list.sort((a,b)=>alpha(a.n,b.n));change();drawG()};
    input.addEventListener("keydown",e=>{if(e.key==="Enter")add()});
    gbox.replaceChildren(h("div",{class:"hint"},`${list.length} géneros`),h("div",{class:"names"},list.map((g,i)=>h("div",{class:"row nowrap genre"},h("div",{class:"grow"},h("input",{value:g.n,"aria-label":"Nome do género "+(g.o||g.n),oninput:e=>{g.n=e.target.value;change()}})),
      btn("✕",async()=>{const n=g.o?used(g.o):0;if(await confirmBox("Apagar o género?",`“${g.n}” sai da lista`+(n?` e de ${n} ${n===1?"ficha":"fichas"}, ao guardar as definições.`:"."),"Apagar",true)){list.splice(i,1);change();drawG()}},"sm bad",{"aria-label":"Apagar género "+g.n})))),
      h("div",{class:"row nowrap"},h("div",{class:"grow"},input),btn("+ Género",add,"sm")))};
  /* mudanças de nome e géneros apagados passam para as fichas */
  async function applyGenres(){if(!genres)return;const map=new Map();for(const n of genreList(cfg)){const g=genres.find(g=>g.o&&norm(g.o)===norm(n));const to=g?g.n.trim():"";if(to!==n)map.set(norm(n),to)}
    if(!map.size)return;const ids=cfg.fields.filter(f=>f.role==="genre").map(f=>f.id);
    for(const it of items.values()){const n=clone(it);let changed=false;for(const v of[n.v,...(n.seasons||[]).map(s=>s.v||{})])for(const id of ids){const l=splitList(v[id]);if(!l.some(x=>map.has(norm(x))))continue;v[id]=uniq(l.map(x=>map.has(norm(x))?map.get(norm(x)):x).filter(Boolean)).join(", ");changed=true}
      if(changed){await store.saveItem(n);items.set(n.id,n)}}}
  const fbox=h("div",{style:"display:grid;gap:8px"}),cbox=h("div",{style:"display:grid;gap:8px"}),sortbox=h("div",{class:"box"});
  const drawS=()=>{const on=sortList(d),off=d.fields.filter(f=>!epOnly(f,d)&&!on.some(s=>s.id===f.id)),save=l=>{d.sorts=l.map(s=>({id:s.id,desc:!!s.desc}));touch();drawS()};
    sortbox.replaceChildren(...[h("div",{},"Escolha os campos que aparecem em “Ordenar”, a sua posição e o sentido inicial. A ordem manual está sempre disponível."),
      ...on.map((s,i)=>h("div",{class:"srt","data-s":s.id},h("label",{class:"c"},h("input",{type:"checkbox",checked:true,onchange:()=>save(on.filter(x=>x.id!==s.id))}),s.f.label),
        h("select",{"aria-label":"Sentido de "+s.f.label,onchange:e=>{s.desc=e.target.value==="d";save(on)}},h("option",{value:"c"},"Crescente"),h("option",{value:"d",selected:!!s.desc},"Decrescente")),
        btn("↑",()=>{[on[i-1],on[i]]=[s,on[i-1]];save(on)},"sm",{disabled:i===0,"aria-label":"Subir "+s.f.label}),btn("↓",()=>{[on[i+1],on[i]]=[s,on[i+1]];save(on)},"sm",{disabled:i===on.length-1,"aria-label":"Descer "+s.f.label}))),
      ...off.map(f=>h("div",{class:"srt"},h("label",{class:"c"},h("input",{type:"checkbox",onchange:()=>save([...on,{id:f.id,desc:false}])}),f.label))),
      h("label",{class:"f"},"Ordem ao abrir a app",h("select",{id:"sortdef",onchange:e=>{d.sortDefault=e.target.value;touch()}},h("option",{value:""},"A última utilizada"),h("option",{value:"manual",selected:d.sortDefault==="manual"},"Ordem manual"),on.map(s=>h("option",{value:s.id,selected:d.sortDefault===s.id},s.f.label))))].filter(Boolean))};
  const types={text:"Texto",long:"Texto longo",number:"Número",date:"Data",names:"Lista de nomes"};
  const where_=f=>f.role==="eplist"?"Séries: lista de episódios"+(f.hidden?" (oculta)":" (visível)"):[...d.collections.filter(c=>applies(f,c.id)).map(c=>c.name),...(applies(f,"season")?["Temporadas"]:[]),...(applies(f,"ep")?["Episódios"]:[])].join(", ")||"em lado nenhum";
  const fieldDialog=f=>{const isNew=!f,x=isNew?{...F(uid(),"","text"),season:false}:f,title=x.role==="title",locked=LOCKED.includes(x.role),epr=EPR.includes(x.role),epl=x.role==="eplist",vis=h("input",{type:"checkbox",id:"fvis",checked:!x.hidden});const P=sheet(isNew?"Novo campo":"Editar campo",{dlg:true});
    const name=h("input",{id:"fname",value:x.label,placeholder:"Ex.: País"}),type=h("select",{id:"ftype",disabled:title},Object.entries(types).map(([k,v])=>h("option",{value:k,selected:x.type===k},v)));
    const cols=d.collections.map(c=>({c,cb:h("input",{type:"checkbox","data-t":c.id,checked:applies(x,c.id),disabled:title||epr})})),season=h("input",{type:"checkbox","data-t":"season",checked:applies(x,"season"),disabled:title||epr}),epc=h("input",{type:"checkbox","data-t":"ep",checked:applies(x,"ep"),disabled:title||epr});
    P.body.append(h("label",{class:"f"},"Nome do campo",name),h("label",{class:"f"},"Tipo",type),h("div",{class:"box"},h("b",{},"Onde aplicar este campo"),
      cols.map(o=>h("label",{class:"c"},o.cb,o.c.kind==="series"?o.c.name+" (ficha da série)":o.c.name)),h("label",{class:"c"},season,"Cada temporada das séries"),h("label",{class:"c"},epc,"Cada episódio das temporadas"),
      epr&&h("div",{style:"color:var(--mut);font-size:.85rem"},"Este campo aplica-se aos episódios das temporadas."),title&&h("div",{style:"color:var(--mut);font-size:.85rem"},"O nome principal aplica-se a todas as fichas. As temporadas têm o seu próprio nome.")));
    if(epl){const bx=P.body.querySelector(".box");P.body.querySelector("label.f:nth-of-type(2)").hidden=true;bx.replaceChildren(h("label",{class:"c"},vis,"Visível nas fichas das séries (lista de episódios e botão “+ Episódio”)"))}
    P.foot.append(...(isNew||locked||epl?[]:[btn("Apagar campo",async()=>{if(await confirmBox("Apagar o campo?",`“${x.label}” deixa de aparecer em todas as fichas depois de guardar as definições.`,"Apagar campo",true)){d.fields.splice(d.fields.indexOf(x),1);touch();P.close();drawF();drawC();drawS();drawFil()}},"bad")]),
      btn("Cancelar",P.close),btn(isNew?"Criar campo":"Aplicar",()=>{if(!name.value.trim()){name.focus();return}if(!title&&!epr&&!season.checked&&!epc.checked&&!cols.some(o=>o.cb.checked)){toast("Escolha onde aplicar o campo");return}
        x.label=name.value.trim();if(epl)x.hidden=!vis.checked;else x.type=type.value;if(!title&&!epr){x.not=cols.filter(o=>!o.cb.checked).map(o=>o.c.id);x.season=season.checked;x.ep=epc.checked}if(isNew)d.fields.push(x);touch();P.close();drawF();drawC();drawS();drawFil()},"pri"))};
  const drawF=()=>fbox.replaceChildren(...d.fields.map((f,i)=>h("div",{class:"box fld","data-f":f.id},h("div",{class:"row"},h("div",{class:"grow"},h("b",{},f.label),h("div",{style:"color:var(--mut);font-size:.83rem"},types[f.type]+" · "+where_(f))),
      btn("Editar",()=>fieldDialog(f),"sm",{"aria-label":"Editar "+f.label}),btn("↑",()=>{[d.fields[i-1],d.fields[i]]=[f,d.fields[i-1]];touch();drawF();drawC();drawS();drawFil()},"sm",{disabled:i===0,"aria-label":"Subir"}),btn("↓",()=>{[d.fields[i+1],d.fields[i]]=[f,d.fields[i+1]];touch();drawF();drawC();drawS();drawFil()},"sm",{disabled:i===d.fields.length-1,"aria-label":"Descer"})))),
    btn("+ Novo campo",()=>fieldDialog(null)));
  /* avisa quando, com os campos escolhidos, o texto não cabe numa linha no ecrã de um telemóvel */
  const fitNote=c=>{const n=h("div",{class:"fit",role:"status"});n.update=()=>{const phone=Math.min(innerWidth,390),max=phone-32-ROW_EXTRA,mine=[...items.values()].filter(i=>i.col===c.id),long=mine.filter(i=>textWidth(i,c,d)>max).length;
      n.classList.toggle("warn",long>0);n.textContent=!mine.length?"":long?`⚠ Com estes campos, o texto de ${long} de ${mine.length} fichas não cabe numa linha no telemóvel e passa para as linhas seguintes (nada fica cortado). Para linhas mais curtas, retire campos ou ponha-os em “Nova linha”.`:"✓ O texto cabe no ecrã do telemóvel sem passar de linha."};return n};
  /* ficha de exemplo: a mais preenchida da coleção; o que faltar é inventado */
  function sample(c){const filled=i=>Object.values(i.v).filter(Boolean).length+(coverOf(i)?3:0);
    const real=[...items.values()].filter(i=>i.col===c.id).sort((a,b)=>filled(b)-filled(a))[0];
    const it=real?clone(real):{id:"",col:c.id,v:{},photos:[],seasons:[]};
    const demo={title:"Nome do filme",pt:"Nome em português",year:"2021",yearEnd:"2023",release:"2021-10-22",actor:"Ator Principal",cast:"Segundo Ator, Terceiro Ator",genre:"Drama, Thriller",director:"Nome do Realizador",imdb:"8.0",summary:"Um pequeno resumo da história."};
    for(const f of d.fields)if(!val(it,f))it.v[f.id]=demo[f.role]||(f.type==="date"?"2021-10-22":f.type==="number"?"10":"Exemplo");
    return it}
  const modes=new Map();
  function organizer(c){
    const box=h("div",{class:"org"}),note=fitNote(c);
    const draw=()=>{const mode=modes.get(c.id)||"list",lay=layoutOf(c,mode,d),name=id=>d.fields.find(f=>f.id===id).label;
      const save=next=>{c.lay={...c.lay,[mode]:next.map(x=>({id:x.id,label:!!x.label,join:!!x.join}))};touch();draw()};
      const it=sample(c),cover=coverOf(it),prev=h("div",{class:"preview "+mode,"aria-label":"Exemplo"},h("div",{class:"it"},h("div",{class:"th"},cover?pImg(cover):"A",mode==="grid"&&val(it,d.fields.find(f=>f.role==="imdb"))&&h("span",{class:"rate"},"★ "+val(it,d.fields.find(f=>f.role==="imdb")))),
        h("div",{class:"info"},h("strong",{},val(it,d.fields.find(f=>f.role==="title"))),metaNode(metaLines(it,c,d,mode)))));
      const rows=h("div",{class:"org-rows"},lay.map((x,i)=>{const row=h("div",{class:"org-row","data-id":x.id},
        btn("≡",null,"grip",{"aria-label":"Arrastar "+name(x.id)}),h("b",{},name(x.id)),
        h("label",{class:"c"},h("input",{type:"checkbox","data-o":"label",checked:x.label,onchange:e=>{x.label=e.target.checked;save(lay)}}),"Mostrar título"),
        h("select",{"aria-label":"Posição de "+name(x.id),"data-o":"join",disabled:i===0,onchange:e=>{x.join=e.target.value==="s";save(lay)}},h("option",{value:"n"},"Nova linha"),h("option",{value:"s",selected:i>0&&x.join},"Mesma linha")),
        h("div",{class:"row nowrap"},btn("↑",()=>{[lay[i-1],lay[i]]=[x,lay[i-1]];save(lay)},"sm",{disabled:i===0,"aria-label":"Subir "+name(x.id)}),btn("↓",()=>{[lay[i+1],lay[i]]=[x,lay[i+1]];save(lay)},"sm",{disabled:i===lay.length-1,"aria-label":"Descer "+name(x.id)}),btn("✕",()=>save(lay.filter(y=>y!==x)),"sm bad",{"aria-label":"Retirar "+name(x.id)})));
        const grip=row.querySelector(".grip");grip.addEventListener("pointerdown",e=>startDrag(e,row,rows,()=>save([...rows.children].map(r=>lay.find(y=>y.id===r.dataset.id)))));return row}));
      const off=d.fields.filter(f=>f.role!=="title"&&applies(f,c.id)&&!lay.some(x=>x.id===f.id));
      box.replaceChildren(...[h("div",{class:"seg",role:"group","aria-label":"Vista a configurar"},[["list","☰ Lista"],["grid","▦ Cartazes"]].map(([m,t])=>btn(t,()=>{modes.set(c.id,m);draw()},"sm"+(m===mode?" on":""),{"data-mode":m,"aria-pressed":String(m===mode)}))),
        h("div",{class:"hint"},"Exemplo de como fica. Arraste ≡ para mudar a ordem."),prev,mode==="list"&&note,rows,
        off.length&&h("div",{class:"hint"},"Acrescentar campo:"),off.length&&h("div",{class:"row"},off.map(f=>btn("+ "+f.label,()=>save([...lay,{id:f.id,label:!plainByDefault(f),join:false}]),"sm add-field")))].filter(Boolean));
      if(mode==="list")note.update()};
    draw();return box}
  const drawC=()=>cbox.replaceChildren(...d.collections.map(c=>h("details",{class:"box","data-c":c.id,open:!!cbox.querySelector(`[data-c="${c.id}"][open]`)},h("summary",{},c.name+(c.kind==="series"&&c.id!=="series"?" · séries":"")),
    h("label",{class:"f"},"Nome",h("input",{value:c.name,disabled:meta.role!=="pc",oninput:e=>{c.name=e.target.value;touch()}})),h("b",{},"Texto que aparece em cada ficha na página principal"),organizer(c),
    meta.role==="pc"&&btn("Apagar coleção",async()=>{const n=[...items.values()].filter(i=>i.col===c.id).length;if(await confirmBox("Apagar coleção?",`“${c.name}” e as suas ${n} fichas serão apagadas quando guardar as definições.`,"Apagar",true)){d.collections.splice(d.collections.indexOf(c),1);touch();drawC()}},"sm bad",{disabled:c.kind==="wish"||d.collections.filter(x=>x.kind!=="wish").length<2}))));
  /* botões de filtro por baixo da pesquisa: um por campo escolhido */
  const filbox=h("div",{class:"box"});
  const drawFil=()=>{const on=filterFields(d),off=d.fields.filter(f=>filterable(f)&&!on.includes(f)),set=l=>{d.filters=l.map(f=>f.id);touch();drawFil()};
    filbox.replaceChildren(h("div",{},"Escolha os campos que têm botão por baixo da pesquisa. Cada botão abre os valores desse campo para filtrar a lista."),
      ...on.map((f,i)=>h("div",{class:"srt","data-fil":f.id},h("label",{class:"c"},h("input",{type:"checkbox",checked:true,onchange:()=>set(on.filter(x=>x!==f))}),f.label),
        btn("↑",()=>{const l=[...on];[l[i-1],l[i]]=[f,l[i-1]];set(l)},"sm",{disabled:i===0,"aria-label":"Subir botão "+f.label}),btn("↓",()=>{const l=[...on];[l[i+1],l[i]]=[f,l[i+1]];set(l)},"sm",{disabled:i===on.length-1,"aria-label":"Descer botão "+f.label}))),
      ...off.map(f=>h("div",{class:"srt","data-fil":f.id},h("label",{class:"c"},h("input",{type:"checkbox",onchange:()=>set([...on,f])}),f.label))))};
  drawF();drawC();drawG();drawFil();drawS();
  const guard=fn=>async()=>{if(dirty){toast("Guarde ou cancele primeiro as alterações");return}unsaved.settings=null;await fn(L)};
  const pc=meta.role==="pc",usage=h("div",{});spaceText().then(t=>usage.textContent=t);
  const key=(k,label)=>h("label",{class:"f"},label,h("input",{id:"k_"+k,value:meta[k]||"",autocomplete:"off",onchange:async e=>{await setMeta(k,e.target.value.trim());toast("Chave guardada neste aparelho")}}));
  const chk=h("input",{type:"checkbox",id:"autosync",checked:!!meta.autoSync,onchange:async e=>{await setMeta("autoSync",e.target.checked);toast(e.target.checked?"Sincronização automática ligada":"Sincronização automática desligada")}});
  const dataFile=h("input",{type:"file",accept:".json,application/json",hidden:true,id:"datafile",onchange:async e=>{const f=e.target.files[0];e.target.value="";if(f&&await importData(f))L.close()}});
  const theme=h("select",{id:"theme",onchange:e=>{pref.set("theme",e.target.value);applyTheme()}},h("option",{value:"dark"},"Escuro"),h("option",{value:"light",selected:pref.get("theme","dark")==="light"},"Claro"));
  const folderBox=pc&&h("div",{class:"box"},folderOk?`Pasta ligada: “${meta.dir.name}”. Guarda os originais e o ficheiro dados.json, atualizado automaticamente.`:meta.dir?"O navegador precisa que autorize de novo a pasta. Enquanto não o fizer, a cópia automática não é gravada.":"Ainda não escolheu a pasta onde ficam as fotografias originais e a cópia automática.",
    !folderOk&&meta.dir&&btn("Autorizar pasta",guard(async()=>{L.close();await connectFolder()}),"pri"),btn(meta.dir?"Escolher outra pasta":"Escolher pasta",guard(async()=>{L.close();await connectFolder(true)}),meta.dir?"":"pri"),
    btn("Descarregar cópia dos dados",guard(async()=>{if(await confirmBox("Descarregar os dados?","O ficheiro inclui fichas e definições. As fotografias originais estão na pasta ligada.","Descarregar"))await saveFile(`cinemateca-dados-${today()}.json`,new Blob([JSON.stringify(snapshot())],{type:"application/json"}))})),btn("Importar dados de uma cópia",guard(async()=>dataFile.click())),dataFile);
  /* cada tema é um ramo que se abre e fecha; a app lembra os que ficaram abertos */
  let openSec;try{openSec=new Set(JSON.parse(pref.get("sec","[]")))}catch{openSec=new Set()}
  if(pc&&!folderOk)openSec.add("folder");
  const sec=(key,title,...kids)=>h("details",{class:"sec","data-sec":key,open:openSec.has(key),ontoggle:e=>{e.target.open?openSec.add(key):openSec.delete(key);pref.set("sec",JSON.stringify([...openSec]))}},h("summary",{},h("h3",{},title)),kids);
  const tree=open=>{L.body.querySelectorAll("details").forEach(x=>x.open=open);L.body.querySelectorAll("details.sec").forEach(x=>open?openSec.add(x.dataset.sec):openSec.delete(x.dataset.sec));pref.set("sec",JSON.stringify([...openSec]));if(!open)L.body.scrollTop=0};
  L.head.after(h("div",{class:"tree",role:"group","aria-label":"Abrir ou fechar os temas"},btn("+",()=>tree(true),"sm",{"aria-label":"Abrir tudo",title:"Abrir tudo"}),btn("−",()=>tree(false),"sm",{"aria-label":"Fechar tudo",title:"Fechar tudo"})));
  const folderPart=pc&&sec("folder","Pasta e cópia de segurança",folderBox);
  L.body.append(...[!folderOk&&folderPart,sec("sync","Sincronização",h("div",{class:"box"},meta.dbx?"Ligado ao Dropbox."+(meta.lastSync?" Última sincronização: "+new Date(meta.lastSync).toLocaleString("pt-PT"):""):"Ainda não está ligado ao Dropbox.",
      h("label",{class:"c"},chk,"Sincronizar automaticamente ao abrir a app"),
      !pc&&h("label",{class:"f"},"Fotografias a guardar neste telemóvel",h("select",{id:"gallery",onchange:async e=>{await setMeta("gallery",e.target.value);toast("Aplica-se na próxima sincronização")}},h("option",{value:"all"},"Toda a galeria"),h("option",{value:"covers",selected:meta.gallery==="covers"},"Só as capas (as outras quando as abrir)"))),
      meta.dbx&&btn("Verificar todas as fotografias",guard(async()=>{L.close();doSync(false,true)}),"",{id:"fullcheck"}),btn(meta.dbx?"Voltar a ligar ao Dropbox":"Ligar ao Dropbox",guard(async()=>connectDialog(L))),meta.dbx&&btn("Desligar o Dropbox",guard(async()=>{if(!await confirmBox("Desligar o Dropbox?","Este aparelho deixa de sincronizar. Os dados ficam.","Desligar",true))return;await setMeta("dbx",null);L.close();toast("Dropbox desligado")}),"bad"),usage)),
    pc&&sec("import","Importar capas",h("div",{class:"box"},"Lê os nomes “ano - nome original (nome em português)” e cria as fichas. As dúvidas vão para “A preencher”.",btn("Importar capas de uma pasta",guard(async()=>{L.close();importDialog()})))),
    sec("theme","Aspeto",h("div",{class:"box"},h("label",{class:"f"},"Tema (neste aparelho)",theme),
      h("label",{class:"c"},h("input",{type:"checkbox",id:"decauto",checked:pref.get("dec","1")==="1",onchange:e=>{pref.set("dec",e.target.checked?"1":"0");render()}}),"Agrupar listas grandes por décadas (mais rápido; neste aparelho)"),
      !isApp&&canFs&&h("label",{class:"c"},h("input",{type:"checkbox",id:"fsauto",checked:pref.get("fs","1")!=="0",onchange:e=>pref.set("fs",e.target.checked?"1":"0")}),"Passar a ecrã inteiro ao primeiro clique (neste aparelho)"),
      !isApp&&canFs&&btn("⛶ Ecrã inteiro: ligar ou desligar",()=>{autoFs=false;document.fullscreenElement?document.exitFullscreen():enterFs()},"",{id:"fsnow"}),
      !isApp&&btn("Instalar como app",install,"",{id:"installapp"}),
      isApp&&h("div",{class:"hint"},"A app está a ser usada como aplicação, sem barra de endereço."))),
    sec("cols","Coleções e campos das fichas principais",cbox,pc&&btn("+ Nova coleção",guard(async()=>{L.close();addCollection()}))),
    pc&&sec("fields","Campos das fichas",fbox),
    sec("sort","Ordenação",sortbox),
    sec("filters","Botões de filtro",filbox),
    pc&&sec("genres","Géneros",gbox),
    pc&&sec("share","Partilhar só para visualização",h("div",{class:"box"},"Cria um ficheiro com a sua lista, que se pode ver mas não alterar, protegido por palavra-passe.",btn("Exportar lista de visualização",guard(exportViewDialog)))),
    folderOk&&folderPart,
    sec("auto","Preenchimento automático (opcional)",h("div",{class:"box"},key("tmdb","Chave TMDB"),key("omdb","Chave OMDb (nota IMDb)"),h("div",{style:"color:var(--mut);font-size:.8rem"},"This product uses the TMDB API but is not endorsed or certified by TMDB."))),
    sec("reset","Repor dados de origem",h("div",{class:"box"},"Apaga a informação que escolher e volta ao estado inicial. Antes de apagar, pede confirmação.",btn("REPOR DADOS DE ORIGEM",async()=>{if(dirty&&!await confirmBox("Há alterações por guardar","As alterações feitas agora nas Definições serão abandonadas.","Continuar",true))return;shut();resetDialog()},"bad",{id:"reset"})))].filter(Boolean));
  async function saveSettings(sure){
    if(d.fields.some(f=>!f.label.trim())||d.collections.some(c=>!c.name.trim())){toast("Há campos ou coleções sem nome");return}
    const gone=cfg.collections.filter(c=>!d.collections.some(x=>x.id===c.id)).map(c=>c.id),lost=[...items.values()].filter(i=>gone.includes(i.col));
    if((!sure||lost.length)&&!await confirmBox("Guardar definições?",lost.length?`Atenção: ${lost.length} fichas serão apagadas definitivamente.`:"As alterações aplicam-se a todas as fichas.","Guardar",lost.length>0))return;
    if(await busy("A guardar…",async()=>{for(const it of lost){await store.deleteItem(it.id);items.delete(it.id);await dropPhotos(allPhotos(it))}await applyGenres();await store.saveConfig(d);cfg=d;return true})){dirty=false;if(d.sortDefault&&d.sortDefault!==(prevDefault||""))startSort();shut();render();toast("Definições guardadas")}}
  L.foot.append(btn("Cancelar",()=>L.ask()),btn("Guardar definições",()=>saveSettings(false),"pri"))}

/* ---------- repor dados de origem ---------- */
function resetDialog(){
  const pc=meta.role==="pc",L=sheet("Repor dados de origem",{dlg:true});
  const opt=(k,label)=>({k,label,cb:h("input",{type:"checkbox","data-r":k})});
  const cols=cfg.collections.map(c=>({...opt("col:"+c.id,`Fichas de ${c.name} (${[...items.values()].filter(i=>i.col===c.id).length})`),c}));
  const extra=[...(pc?[opt("fields","Campos das fichas e cabeçalhos da lista"),opt("cols","Coleções (nomes e separadores)"),opt("genres","Lista de géneros"),opt("sorts","Ordenação")]:[]),opt("searches","Histórico de pesquisas")];
  const every=[...cols,...extra],all=h("input",{type:"checkbox",id:"rall",onchange:e=>every.forEach(o=>o.cb.checked=e.target.checked)});
  L.body.append(h("div",{},"Escolha o que quer apagar ou repor."),h("label",{class:"c"},all,h("b",{},"Selecionar tudo")),h("b",{},"Informação"),...cols.map(o=>h("label",{class:"c"},o.cb,o.label)),h("b",{},"Definições"),...extra.map(o=>h("label",{class:"c"},o.cb,o.label)));
  L.foot.append(btn("Cancelar",L.close),btn("Apagar o selecionado",async()=>{
    const sel=every.filter(o=>o.cb.checked),has=k=>sel.some(o=>o.k===k);if(!sel.length){toast("Não escolheu nada");return}
    if(pc&&meta.dir&&!folderOk)await folderReady(true).catch(()=>{});
    const gone=new Set(cols.filter(o=>o.cb.checked).map(o=>o.c.id)),lost=[...items.values()].filter(i=>gone.has(i.col));
    const msg=h("div",{},h("div",{},"Vai apagar ou repor:"),sel.map(o=>h("div",{},"• "+o.label)),
      lost.length?h("p",{},h("b",{},`${lost.length} fichas serão apagadas.`),meta.dbx?" Na próxima sincronização desaparecem também dos outros aparelhos.":"",pc?(folderOk?" É gravada antes uma cópia dos dados na pasta, e as fotografias originais ficam na pasta.":" A pasta não está ligada: não é feita cópia de segurança."):""):false,
      has("cols")?h("p",{},"Coleções criadas por si que ainda tenham fichas mantêm-se."):false);
    if(!await confirmBox("Apagar definitivamente?",msg,"Apagar",true))return;
    const ok=await busy("A repor…",async()=>{
      if(pc&&folderOk){await flushOriginals();await writeFile(meta.dir,`dados-antes-de-repor-${today()}-${new Date().toTimeString().slice(0,8).replace(/:/g,"")}.json`,JSON.stringify(snapshot()))}
      if(lost.length){await store.deleteMany(lost.map(i=>i.id));lost.forEach(i=>items.delete(i.id));await dropPhotos(lost.flatMap(allPhotos))}
      if(has("fields")||has("cols")||has("genres")||has("sorts")){const n=clone(cfg),d=defaults();
        if(has("fields")){n.fields=d.fields;n.collections.forEach(c=>{c.list=(d.collections.find(x=>x.id===c.id)||d.collections.find(x=>x.kind===c.kind)).list.slice();delete c.lay});delete n.filters;delete n.sorts;delete n.sortDefault}
        if(has("cols")){const keep=n.collections.filter(c=>!d.collections.some(x=>x.id===c.id)&&[...items.values()].some(i=>i.col===c.id));
          const base=d.collections.map(c=>{const o=n.collections.find(x=>x.id===c.id);return{...c,list:o?.list||c.list,...(o?.lay?{lay:o.lay}:{})}});base.splice(base.findIndex(c=>c.kind==="wish"),0,...keep);n.collections=base}
        if(has("genres"))delete n.genres;if(has("sorts")){delete n.sorts;delete n.sortDefault}
        await store.saveConfig(n);cfg=n}
      if(has("searches"))await setMeta("searches",[]);
      if(meta.draft&&(has("fields")||(meta.draft.id&&!items.has(meta.draft.id))||gone.has(meta.draft.d.col)))await setMeta("draft",null);
      if(has("sorts")||has("fields")){ui.sort="manual";ui.desc=false;pref.set("sort","manual");pref.set("desc","")}
      ui.q="";ui.filters={};return true});
    if(ok){L.close();thumbs.clear();render();toast("Dados repostos")}else render()},"bad"))}

/* ---------- exportar, copiar, importar ---------- */
const gb=n=>n>=1e9?(n/1e9).toFixed(2).replace(".",",")+" GB":Math.round(n/1e6)+" MB";
async function saveFile(filename,data){const u=URL.createObjectURL(data),a=h("a",{href:u,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);toast("Ficheiro criado")}
const today=()=>new Date().toLocaleDateString("sv-SE");
function exportViewDialog(){
  const L=sheet("Lista de visualização",{dlg:true});
  const cols=cfg.collections.map(c=>({c,cb:h("input",{type:"checkbox",checked:true})}));
  const shown=cfg.fields.filter(f=>f.role!=="title"&&!epOnly(f)).map(f=>({f,cb:h("input",{type:"checkbox",checked:!["notas","visto"].includes(f.id)})}));
  const pw=h("input",{type:"password",id:"pw",autocomplete:"new-password"}),pw2=h("input",{type:"password",id:"pw2",autocomplete:"new-password"}),all=h("input",{type:"checkbox"});
  L.body.append(h("b",{},"Coleções"),...cols.map(x=>h("label",{class:"c"},x.cb,x.c.name)),h("details",{},h("summary",{},"Campos incluídos"),shown.map(x=>h("label",{class:"c"},x.cb,x.f.label))),
    h("label",{class:"c"},all,"Incluir todas as fotografias (ficheiro maior)"),h("label",{class:"f"},"Palavra-passe (mínimo 8 caracteres; vazio = sem proteção)",pw),h("label",{class:"f"},"Repetir palavra-passe",pw2));
  L.foot.append(btn("Cancelar",L.close),btn("Exportar",async()=>{const p=pw.value;
    if(p!==pw2.value){toast("As palavras-passe não coincidem");return}if(p&&p.length<8){toast("Use pelo menos 8 caracteres");return}
    const sel=cols.filter(x=>x.cb.checked).map(x=>x.c);if(!sel.length){toast("Escolha uma coleção");return}
    if(!await confirmBox("Exportar a lista?",p?"O ficheiro só abre com a palavra-passe. Se a perder, não há forma de a recuperar.":"Sem palavra-passe, quem tiver o ficheiro vê a lista.","Exportar"))return;
    const html=await busy("A preparar a lista…",async msg=>{const fields=shown.filter(x=>x.cb.checked).map(x=>x.f),out=[];
      const dataUrl=b=>new Promise((y,n)=>{const r=new FileReader();r.onload=()=>y(r.result);r.onerror=n;r.readAsDataURL(b)});
      for(const c of sel){const list=[...items.values()].filter(i=>i.col===c.id).sort((a,b)=>a.pos-b.pos),rows=[];
        for(const[n,it]of list.entries()){msg(`${c.name}: ${n+1} de ${list.length}…`);
          const shrink=async ps=>{const r=[];for(const p of ps){try{const img=await loadImg(await dbGet("blobs",p.id+"_v")||await bestSource(p)),c_=p.edit?render_(img,p.edit,1400):img;r.push(await dataUrl(await toBlob(scaled(c_,c_.naturalWidth||c_.width,c_.naturalHeight||c_.height,all.checked?1000:600),.76)))}catch(e){console.warn(e)}}return r};
          const cover=coverOf(it),ph=await shrink(all.checked?it.photos:cover?[cover]:[]),seasons=[];
          for(const s of c.kind==="series"?it.seasons:[])seasons.push([s.name,[...fields.filter(f=>applies(f,"season")&&s.v?.[f.id]).map(f=>f.label+": "+fmt(f,s.v[f.id])),...s.eps.map(e=>(e.seen?"✓ ":"○ ")+e.name)],all.checked?await shrink(s.photos||[]):[]]);
          rows.push({t:titleOf(it),f:fields.filter(f=>applies(f,c.id)&&val(it,f)).map(f=>[f.label,fmt(f,val(it,f)),layoutOf(c,"list").some(x=>x.id===f.id)]),p:ph,s:seasons})}
        out.push({name:c.name,items:rows})}
      return buildViewer({cols:out,date:today()},p)});
    if(html){L.close();await busy("A guardar o ficheiro…",()=>saveFile(`cinemateca-lista-${today()}.html`,new Blob([html],{type:"text/html"})))}},"pri"))}
const b64=u=>{let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
async function buildViewer(data,pass){
  let payload;const json=JSON.stringify(data);
  if(pass){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),base=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]),
      key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt"]),enc=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(json)));
    payload=JSON.stringify({salt:b64(salt),iv:b64(iv),data:b64(enc)})}else payload=JSON.stringify({plain:data}).replace(/</g,"\\u003c");
  const css="body{margin:0;background:#101823;color:#eef2f6;font:16px/1.45 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:16px}h1{color:#f5bd52}button,input{font:inherit;padding:10px 14px;border-radius:8px;border:1px solid #2d3c4f;background:#1a2533;color:inherit}.it{display:flex;gap:12px;background:#1a2533;border-radius:10px;padding:8px;margin:8px 0}.it img{width:68px;height:98px;object-fit:cover;border-radius:6px;cursor:zoom-in}.it div{flex:1;cursor:pointer;min-width:0;overflow-wrap:anywhere}small{display:block;color:#9db0c3}.o{position:fixed;inset:0;background:#000;overflow:auto;padding:16px}.o img{max-width:100%;display:block;margin:12px auto;cursor:zoom-in}.o img.z{max-width:none;width:250%;cursor:zoom-out}p{white-space:pre-wrap;overflow-wrap:anywhere}input[type=search]{width:100%;box-sizing:border-box}nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}";
  const end="</scr"+"ipt>";
  return`<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cinemateca (só visualização)</title><style>${css}</style><body><main id="m"></main><script id="d" type="application/json">${payload}${end}<script>(${viewer.toString()})()${end}</body></html>`}
function viewer(){
  const m=document.getElementById("m"),P=JSON.parse(document.getElementById("d").textContent);
  const el=(t,x,...k)=>{const e=document.createElement(t);Object.assign(e,x);e.append(...k);return e};
  const over=(...k)=>{const o=el("div",{className:"o"});o.append(el("button",{textContent:"Fechar",onclick:()=>o.remove()}),...k);document.body.append(o)};
  const img=src=>{const i=el("img",{src,alt:""});i.onclick=()=>i.classList.toggle("z");return i};
  const show=D=>{let c=0;const list=el("div",{}),q=el("input",{type:"search",placeholder:"Pesquisar…",oninput:()=>draw()}),nav=el("nav",{});
    D.cols.forEach((x,i)=>nav.append(el("button",{textContent:x.name+" ("+x.items.length+")",onclick:()=>{c=i;draw()}})));
    const draw=()=>{const s=q.value.toLowerCase();list.replaceChildren(...D.cols[c].items.filter(it=>(it.t+" "+it.f.map(f=>f[1]).join(" ")).toLowerCase().includes(s)).map(it=>{
      const info=el("div",{onclick:()=>over(el("h1",{textContent:it.t}),...it.p.map(img),...it.f.map(f=>el("p",{},el("small",{textContent:f[0]}),f[1])),...it.s.map(a=>el("div",{},el("p",{},el("b",{textContent:a[0]}),"\n"+a[1].join("\n")),...(a[2]||[]).map(img))))},el("b",{textContent:it.t}),...it.f.filter(f=>f[2]).map(f=>el("small",{textContent:f[0]+": "+f[1]})));
      const row=el("section",{className:"it"});if(it.p[0])row.append(el("img",{src:it.p[0],alt:"",onclick:()=>over(...it.p.map(img))}));row.append(info);return row}))};
    m.replaceChildren(el("h1",{textContent:"Cinemateca"}),el("small",{textContent:"Só visualização · "+D.date}),el("br",{}),nav,q,list);draw()};
  if(P.plain)return show(P.plain);
  const u=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),pw=el("input",{type:"password",placeholder:"Palavra-passe"}),msg=el("p",{});
  const form=el("form",{onsubmit:async e=>{e.preventDefault();msg.textContent="A abrir…";try{const b=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw.value),"PBKDF2",false,["deriveKey"]),k=await crypto.subtle.deriveKey({name:"PBKDF2",salt:u(P.salt),iterations:600000,hash:"SHA-256"},b,{name:"AES-GCM",length:256},false,["decrypt"]);
    show(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:u(P.iv)},k,u(P.data)))))}catch(x){msg.textContent="Palavra-passe errada, ou este navegador não consegue abrir o ficheiro."}}},pw," ",el("button",{textContent:"Abrir"}));
  m.replaceChildren(el("h1",{textContent:"Cinemateca protegida"}),form,msg)}

/* ---------- ligação, sincronização e importação ---------- */
async function spaceText(){const e=await navigator.storage?.estimate?.().catch(()=>null);let t=e?`Neste aparelho: ${gb(e.usage||0)} ocupados.`:"";
  if(meta.dbx&&navigator.onLine)try{const s=await(await dbx("https://api.dropboxapi.com/2/users/get_space_usage",{headers:{}})).json();t+=` Dropbox: ${gb(s.used)} de ${gb(s.allocation.allocated)}.`}catch{}return t}
function connectDialog(parent){const L=sheet("Ligar ao Dropbox",{dlg:true});
  const key=h("input",{id:"dkey",value:meta.dbx?.key||meta.pkce?.key||"",placeholder:"App key",autocomplete:"off"}),code=h("input",{id:"dcode",placeholder:"Código de autorização",autocomplete:"off"}),link=h("div",{});
  L.body.append(h("label",{class:"f"},"1. Chave da sua app Dropbox (App key)",key),btn("2. Preparar autorização",async()=>{if(!key.value.trim()){key.focus();return}const u=await dbxStart(key.value.trim());link.replaceChildren(h("a",{href:u,target:"_blank",rel:"noopener"},"Abrir o Dropbox, carregar em “Permitir” e copiar o código ↗"))}),link,h("label",{class:"f"},"3. Colar aqui o código",code));
  L.foot.append(btn("Cancelar",L.close),btn("Ligar",async()=>{if(!code.value.trim()){code.focus();return}if(await busy("A ligar…",async()=>{await dbxFinish(code.value);return true})){L.close();parent?.close();render();toast("Dropbox ligado. Carregue em Sincronizar.")}},"pri"))}
function askConflict(l,r){return new Promise(res=>{const L=sheet("Duas versões diferentes",{dlg:true,onClose:()=>{}});L.head.parentElement.querySelector("button").hidden=true;
  L.head.closest(".layer").style.zIndex=55;
  const desc=(x,t)=>h("div",{class:"box"},h("b",{},t),x.del?"Ficha apagada":[h("div",{},titleOf(x)+" · alterada em "+new Date(x.upd).toLocaleString("pt-PT")),...cfg.fields.filter(f=>val(l.del?{v:{}}:l,f)!==val(r.del?{v:{}}:r,f)).map(f=>h("div",{style:"overflow-wrap:anywhere"},f.label+": "+(val(x,f)||"(vazio)"))),h("div",{},`${allPhotos(x).length} fotografias`)],
    btn("Manter esta versão",()=>{L.close();res(x)},"pri"));
  L.body.append(h("div",{},"A mesma ficha foi alterada neste aparelho e noutro. Escolha a que fica."),desc(l,"Neste aparelho"),desc(r,"No outro aparelho"))})}
let syncing=false;
async function doSync(auto,force){
  if(syncing)return;if(!meta.dbx){if(!auto)connectDialog();return}
  if(!navigator.onLine){toast("Sem internet. As alterações ficam guardadas para sincronizar depois.");return}
  if(!auto&&meta.role==="pc"&&meta.dir&&!folderOk)await folderReady(true).catch(()=>{});
  syncing=true;forceCheck=!!force;const r=await busy("A sincronizar…",runSync);forceCheck=false;syncing=false;
  if(!r){items=new Map((await dbAll("items")).map(i=>[i.id,i]));render();return}
  thumbs.clear();render();
  if(meta.role==="pc"&&r.fresh.length){const n=r.fresh.length;const L=sheet("Fichas por preencher",{dlg:true});L.body.append(h("div",{},`${n} ${n===1?"ficha nova precisa":"fichas novas precisam"} de ser preenchid${n===1?"a":"as"}.`),...r.fresh.slice(0,30).map(i=>h("div",{},"• "+titleOf(i))));
    L.foot.append(btn("Depois",L.close),btn("Ver agora",()=>{L.close();ui.col="_todo";render()},"pri"))}
  else toast(r.missing?`Sincronizado, mas faltam ${r.missing} imagens. Sincronize o computador.`:"Sincronizado")}
async function connectFolder(other){
  if(meta.dir&&other!==true&&await folderReady(true).catch(()=>false)){await flushOriginals();await backupNow();render();return}
  let dir;try{dir=await showDirectoryPicker({id:"cinemateca",mode:"readwrite"})}catch{return}
  let saved=null;try{saved=JSON.parse(await(await(await dir.getFileHandle("dados.json")).getFile()).text())}catch{}
  const old=meta.dir;
  if(saved&&saved.app==="cinemateca"){if(!items.size){if(!await confirmBox("Repor a coleção desta pasta?",`A pasta tem uma cópia com ${saved.items.length} fichas.`,"Repor"))return}
    else if(!(old&&await old.isSameEntry?.(dir))&&!await confirmBox("Substituir a cópia desta pasta?","A pasta já tem uma cópia de outra coleção. Será substituída pela atual.","Substituir",true))return}
  else if(!await confirmBox("Usar esta pasta?",`Os originais e a cópia automática ficam em “${dir.name}”.`,"Usar"))return;
  await setMeta("dir",dir);folderOk=true;
  await busy("A preparar a pasta…",async msg=>{
    if(saved&&!items.size){migrate(saved.config,saved.items);cfg=saved.config;await dbPut("meta","config",cfg);await setMeta("deleted",saved.deleted||{});for(const i of saved.items){await dbPut("items",i.id,i);items.set(i.id,i)}}
    else if(old&&!(await old.isSameEntry?.(dir))){const from=await old.getDirectoryHandle("originais"),to=await dir.getDirectoryHandle("originais",{create:true});let n=0;for await(const[name,fh]of from.entries()){msg(`A copiar originais: ${++n}`);await writeFile(to,name,await fh.getFile())}}
    await flushOriginals();await backupNow();return true});
  if(document.querySelector(".tabs"))render()}
async function importData(file){
  let s;try{s=JSON.parse(await file.text());if(s.app!=="cinemateca"||!Array.isArray(s.items)||!s.config?.fields)throw 0}catch{toast("Este ficheiro não é uma cópia da cinemateca");return false}
  migrate(s.config,s.items);
  const ids=new Set(s.items.map(i=>i.id)),lost=[...items.keys()].filter(id=>!ids.has(id));
  if(!await confirmBox("Importar os dados?",`A cópia tem ${s.items.length} fichas e substitui os dados atuais`+(lost.length?`; ${lost.length} fichas que não estão na cópia são apagadas.`:"."),"Importar",true))return false;
  return busy("A importar…",async()=>{await backupNow().catch(console.warn);if(folderOk)await writeFile(meta.dir,"dados-antes-de-importar.json",JSON.stringify(snapshot()));
    for(const id of lost){await store.deleteItem(id);await dropPhotos(allPhotos(items.get(id)));items.delete(id)}
    const del={...meta.deleted};for(const i of s.items){delete del[i.id];await store.saveItem(i);items.set(i.id,i)}await setMeta("deleted",del);
    cfg=s.config;await store.saveConfig(cfg);render();toast("Dados importados");return true})}
async function importDialog(){
  if(!folderOk){if(meta.dir)await folderReady(true).catch(()=>{});
    if(!folderOk){if(!await confirmBox("Falta a pasta das fotografias","Antes de importar, escolha a pasta onde ficam os originais e a cópia automática.","Escolher pasta"))return;await connectFolder(true)}
    if(!folderOk)return;render()}
  const L=sheet("Importar capas",{dlg:true}),info=h("div",{},"Escolha a pasta onde estão as fotografias.");let plan=null,files=[];
  const pick=async fl=>{const byName=new Map(),seen=new Set([...items.values()].flatMap(i=>allPhotos(i).map(p=>p.src)));let dup=0;
    for(const f of fl){if(seen.has(f.name+"|"+f.size)){dup++;continue}if(byName.has(f.name))dup++;else byName.set(f.name,f)}
    files=byName;plan=agrupar([...byName.keys()].sort((a,b)=>a.localeCompare(b,"pt",{numeric:true})));const F=plan.fichas.filter(x=>x.tipo==="filme").length;
    info.replaceChildren(h("div",{},`${byName.size-plan.ignorados.length} fotografias novas: ${F} filmes e ${plan.fichas.length-F} séries.`),h("div",{},`${plan.fichas.filter(x=>x.todo.length).length} fichas ficam em “A preencher”.`),h("div",{},`${dup} já importadas ou repetidas; ${plan.ignorados.length} ficheiros que não são imagens.`))};
  const inp=h("input",{type:"file",webkitdirectory:true,multiple:true,hidden:true,id:"impdir",onchange:e=>pick([...e.target.files])});
  const inf=h("input",{type:"file",accept:"image/*",multiple:true,hidden:true,id:"impfiles",onchange:e=>pick([...e.target.files])});
  L.body.append(btn("Escolher pasta",()=>inp.click()),btn("Ou escolher ficheiros",()=>inf.click()),inp,inf,info,h("div",{class:"note"},"Os seus ficheiros não são alterados. A app guarda cópias dos originais na pasta que ligou."));
  L.foot.append(btn("Cancelar",L.close),btn("Importar",async()=>{if(!plan||!plan.fichas.length){toast("Não há fotografias novas para importar");return}
    if(!await confirmBox("Importar?",`${plan.fichas.length} fichas serão criadas ou completadas.`,"Importar"))return;L.close();runImport(plan,files)},"pri"))}
async function runImport(plan,files){
  const P=sheet("A importar",{dlg:true,onClose:()=>{}}),status=h("div",{role:"status"}),total=plan.fichas.reduce((a,x)=>a+x.fotos.length,0),bar=h("progress",{max:total,value:0,style:"width:100%"});let stop=false,n=0,ok=0;const failed=[];
  const stopB=btn("Parar",()=>{stop=true;stopB.disabled=true});P.body.append(status,bar,h("div",{class:"note"},"Mantenha esta janela aberta. Se parar, pode repetir a importação."),h("div",{},stopB));
  const lock=await navigator.wakeLock?.request("screen").catch(()=>null);
  const put=(v,id,x)=>{if(x&&cfg.fields.some(f=>f.id===id)&&!v[id])v[id]=String(x)};
  const keyOf=i=>{const c=colOf(i),o=chave(titleOf(i));return c.kind==="series"?"s|"+o:`f|${val(i,fieldBy("year"))}|${o}`};
  const existing=new Map([...items.values()].filter(i=>colOf(i).kind!=="wish").map(i=>[keyOf(i),i]));
  for(const x of plan.fichas){if(stop)break;
    const serie=x.tipo==="série",col=cfg.collections.find(c=>c.id===(serie?"series":"filmes"))||cfg.collections.find(c=>c.kind===(serie?"series":"film"))||cfg.collections[0];
    const k=serie?"s|"+chave(x.original):`f|${x.ano}|${chave(x.original)}`,old=existing.get(k);
    const rec=old?clone(old):{id:store.newId(),col:col.id,v:{},photos:[],seasons:[],pos:[...items.values()].filter(i=>i.col===col.id).reduce((m,i)=>Math.max(m,i.pos+1),0),created:Date.now()};
    put(rec.v,fieldBy("title").id,x.original||x.nome);if(x.nome&&x.original&&x.nome.toLowerCase()!==x.original.toLowerCase())put(rec.v,fieldBy("pt")?.id,x.nome);put(rec.v,fieldBy("year")?.id,x.ano);put(rec.v,fieldBy("yearEnd")?.id,x.anoFim);put(rec.v,fieldBy("actor")?.id,x.ator);
    let added=0;
    for(const f of x.fotos){if(stop)break;status.textContent=`${++n} de ${total}: ${f.ficheiro}`;bar.value=n;
      try{const p=await newPhoto(files.get(f.ficheiro));const label=[f.temporada&&"T"+f.temporada,f.parte].filter(Boolean).join(" · ");
        await dbPut("blobs",p.id+"_v",p.nb.v);await dbPut("blobs",p.id+"_t0",p.nb.t);await saveOriginal(p,p.nb.o);
        let target=rec.photos;
        if(serie&&f.temporada){let s=rec.seasons.find(s=>s.n===f.temporada);if(!s){s={id:uid(),n:f.temporada,name:"Temporada "+f.temporada,eps:[],v:{},photos:[]};rec.seasons.push(s);rec.seasons.sort((a,b)=>(a.n||0)-(b.n||0))}target=s.photos||=[]}
        target.push({id:p.id,tv:0,edit:null,src:p.src,ext:p.ext,label:serie&&f.temporada?f.parte:label});added++;ok++}
      catch(e){console.warn(e);failed.push(f.ficheiro+": "+errText(e))}}
    const fails=failed.filter(m=>x.fotos.some(f=>m.startsWith(f.ficheiro+":")));
    if(added||fails.length){rec.todo=[...new Set([...(rec.todo||[]),...x.todo,...fails.map(m=>"Imagem não importada — "+m)])];await store.saveItem(rec);items.set(rec.id,rec);existing.set(k,rec)}}
  lock?.release();await backupNow().catch(console.warn);
  status.textContent=`${stop?"Interrompido":"Concluído"}: ${ok} fotografias importadas, ${failed.length} falharam.`;stopB.remove();
  P.body.append(...failed.slice(0,40).map(t=>h("div",{class:"note"},t)));P.ask=()=>{P.close();render()};P.foot.append(btn("Fechar",P.ask,"pri"));render()}

/* ---------- arranque ---------- */
function startSort(){const k=cfg.sortDefault;if(!k)return;const s=sortList().find(s=>s.id===k);if(k!=="manual"&&!s)return;ui.sort=k;ui.desc=!!s?.desc;pref.set("sort",k);pref.set("desc",ui.desc?"1":"")}
/* configuração inicial do computador: a pasta escolhe-se uma vez; depois está nas Definições */
function firstFolder(){return new Promise(res=>{$app.replaceChildren(h("div",{class:"empty"},h("img",{src:"icon-192.png",alt:"",width:"96",height:"96",style:"border-radius:22px"}),h("h2",{},"Pasta das fotografias"),
  h("div",{},"Escolha uma pasta vazia para guardar os originais e a cópia automática. Só é preciso fazer isto uma vez; depois pode mudá-la nas Definições."),
  btn("Escolher pasta",async()=>{await connectFolder(true);if(meta.dir)res()},"pri"),btn("Mais tarde",()=>res())))})}
/* o navegador pode pedir de novo autorização para a pasta: pede-se no primeiro clique */
function reauthorize(){if(meta.role!=="pc"||!meta.dir||folderOk)return;
  document.addEventListener("click",async()=>{try{if(await folderReady(true)){await flushOriginals();await backupNow();document.getElementById("settings")?.classList.remove("warn")}}catch(e){console.warn(e)}},{once:true,capture:true})}
function chooseRole(){return new Promise(res=>{const pick=r=>res(r),canPc=!!window.showDirectoryPicker,pc_=canPc&&!matchMedia("(pointer:coarse)").matches;
  $app.replaceChildren(h("div",{class:"empty"},h("img",{src:"icon-192.png",alt:"",width:"112",height:"112",style:"border-radius:24px"}),h("h1",{},"A Minha Cinemateca"),h("div",{},"Que aparelho é este?"),
    btn("Computador principal (guarda os originais)",()=>pick("pc"),pc_?"pri":"",{disabled:!canPc}),btn("Telemóvel (app secundária)",()=>pick("phone"),pc_?"":"pri"),!canPc&&h("div",{},"O computador principal precisa do Chrome ou do Edge no Windows.")))})}
(async()=>{
  await openDB();
  const keys=await dbKeys("meta"),vals=await dbAll("meta");keys.forEach((k,i)=>meta[k]=vals[i]);
  const saved=await dbAll("items");
  if(meta.config||saved.length){const c=meta.config||{...cfg,v4:false},first=!c.v4,changed=migrate(c,saved);cfg=c;
    for(const i of changed)await dbPut("items",i.id,i);if(first)await dbPut("meta","config",cfg)}
  items=new Map(saved.map(i=>[i.id,i]));
  const isNew=!meta.role;
  if(isNew)await setMeta("role",await chooseRole());
  await folderReady(false).catch(()=>{});
  if(isNew&&meta.role==="pc"&&!meta.dir){await firstFolder();$app.replaceChildren()}
  startSort();render();reauthorize();document.fonts?.ready.then(()=>{if(document.querySelector(".tabs"))renderList()});
  const dr=meta.draft;
  if(dr&&(!dr.id||items.has(dr.id))){const name=String(dr.d.v[fieldBy("title").id]||"sem nome");
    confirmBox("Há alterações por guardar",`A ficha “${name}” foi fechada sem guardar. Quer recuperá-la para a guardar?`,"Recuperar").then(yes=>yes?openForm(dr.id,dr):setMeta("draft",null))}
  if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
  if(meta.autoSync&&meta.dbx&&navigator.onLine)doSync(true);
})().catch(e=>{console.error(e);$app.replaceChildren(h("div",{class:"empty"},h("h2",{},"Não foi possível abrir"),errText(e),btn("Tentar de novo",()=>location.reload(),"pri")))});
