{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const p2=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),today=()=>iso(new Date()),now=()=>{const d=new Date();return p2(d.getHours())+':'+p2(d.getMinutes())};
const D=s=>{const[a,b,c]=String(s).split('-').map(Number);return new Date(a,b-1,c)},days=(a,b)=>Math.round((D(b)-D(a))/864e5);
const shift=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return iso(d)};
const months=(s,n)=>{const d=D(s),j=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(j,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return iso(d)};
const fd=(s,o)=>D(s).toLocaleDateString('fr-FR',o||{weekday:'short',day:'numeric',month:'long',...(D(s).getFullYear()!==new Date().getFullYear()&&{year:'numeric'})});
const kg=n=>Number(n).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}),hh=h=>h?h.replace(':',' h '):'';
const dist=s=>{const n=days(today(),s);return n===0?"aujourd'hui":n===1?'demain':n===-1?'hier':n>1?`dans ${n} jours`:`il y a ${-n} jours`};
const CATS=['Appétit','Humeur','Litière','Vomissement','Pelage','Traitement','Autre'],PER=[[30,'30 jours'],[90,'3 mois'],[365,'1 an'],[0,'Tout']];
const S={poids:[],observations:[],rendezvous:[],photos:[],traitements:[],donnees:[],hero:null},ok={};
let db,assets,downloads,mcp,view='accueil',per=90,cat='',edit=null,jSel='',sem=0,jourTouched=false,toastT,undo,z;

const toast=(t,u)=>{clearTimeout(toastT);undo=u;$('toast').hidden=false;$('toast').firstChild.textContent=t;$('toast').lastChild.hidden=!u;toastT=setTimeout(()=>$('toast').hidden=true,u?8000:4500)};
$('toast').lastChild.onclick=()=>{$('toast').hidden=true;undo?.()};
const fail=e=>{toast(e?.name==='QuotaExceededError'?"Le téléphone n'a plus de place : rien n'a été enregistré.":"Ce n'est pas enregistré. Rouvre Lapin et réessaie.")};
const run=async f=>{if(!db){toast("Le carnet n'est pas encore ouvert, réessaie dans un instant.");return false}try{await f();return true}catch(e){fail(e);return false}};
const save=(c,id,data)=>run(()=>(id?db.collection(c).doc(id):db.collection(c).doc()).set(data));
const strip=({id,...r})=>r;
const remove=async(c,o)=>{if(await run(()=>db.collection(c).doc(o.id).delete()))toast('Supprimé.',()=>save(c,o.id,strip(o)))};
const parseKg=t=>{let n=parseFloat(String(t).replace(/\s|kg/gi,'').replace(',','.'));if(!/^[\d\s.,]+(kg)?$/i.test(String(t).trim()))return null;if(n>=300&&n<=20000)n/=1000;return n>=.05&&n<=20?Math.round(n*1000)/1000:null};
const KGERR='Entre un poids en kilos, par exemple 4,20.';
const err=(form,t)=>{const e=form.querySelector('.err');e.textContent=t||'';e.hidden=!t};

/* rendu */
const pend=()=>S.rendezvous.filter(r=>!r.fait).sort((a,b)=>(a.date+(a.heure||'99')).localeCompare(b.date+(b.heure||'99')));
/* échéance d'un rendez-vous à prendre : r.date en est toujours le dernier jour */
const quand=r=>r.type==='fixe'?'fixe':r.quand||'avant',LOIN='9999-12-31';
const debR=r=>quand(r)==='mois'?r.date.slice(0,8)+'01':r.date;
const finMois=m=>{const[a,b]=m.split('-').map(Number);return iso(new Date(a,b,0))};
const nomMois=(d,c)=>D(d).toLocaleDateString('fr-FR',{month:c||'long',...(D(d).getFullYear()!==new Date().getFullYear()&&{year:'numeric'})});
const tard=r=>{const q=quand(r);return !['fixe','des','sans'].includes(q)&&(q==='vers'?shift(r.date,7):r.date)<today()};
const due=r=>{const q=quand(r);return q==='des'||q!=='sans'&&days(today(),debR(r))<=(+r.avance||0)};
const ech=r=>{const q=quand(r),j=fd(r.date),h=r.heure?' à '+hh(r.heure):'',d=', '+dist(r.date);return q==='fixe'?j+h+d:'À prendre '+(q==='mois'?'courant '+nomMois(r.date)+(tard(r)?', mois passé':''):q==='des'?'dès que possible':q==='sans'?'quand tu veux, sans échéance':q==='le'?'le '+j+h+d:q+' le '+j+d)};
const last=()=>S.poids[S.poids.length-1];
function accueil(){
 const w=last(),t=S.poids.find(p=>p.id===today()),r=pend();
 const A=aDonner(today()),F=A.filter(x=>x.h).length;
 $('resume').innerHTML=!w&&!A.length?'Son carnet est prêt. Commence par la pesée du jour.':(A.length?`<span>Médicaments : <b>${F===A.length?'tous donnés':A.length-F+' à donner'}</b></span>`:'')+`<span>Poids du jour : <b>${t?kg(t.kg)+' kg':'à noter'}</b></span>`;
 $('h-doses').innerHTML=A.length?'<h3 style="margin-bottom:12px">Traitements du jour</h3>'+doses(today()):'';
 $('jour-lab').textContent=t?'Poids du jour, déjà noté':'Poids du jour';$('jour-ok').textContent=t?'Corriger':'Enregistrer';
 if(!jourTouched&&document.activeElement!==$('jour-kg'))$('jour-kg').value=t?kg(t.kg):'';
 $('jour-kg').placeholder=w?kg(w.kg):'4,20';
 $('alertes').innerHTML=r.filter(due).map(x=>{const late=tard(x),fut=x.date>today();return `<div class="alert ${late?'late':''}"><h3>${esc(x.titre)}</h3><p>${x.type==='fixe'?'Rendez-vous ':''}${esc(ech(x))}</p>${x.type==='fixe'?fut?'':`<button class="sm" data-act="fait" data-id="${esc(x.id)}">Noter le compte rendu</button>`:`<button class="sm" data-act="pris" data-id="${esc(x.id)}">J'ai pris le rendez-vous</button>`}</div>`}).join('');
 /* un rendez-vous déjà dans les rappels n'est pas répété ici */
 const av=r.filter(x=>!due(x)),n=av.find(x=>x.type==='fixe'&&x.date>=today())||av.find(x=>x.date>=today());
 $('h-rdv').parentElement.hidden=!n&&r.some(x=>due(x)&&(x.type!=='fixe'||x.date>=today()));
 $('h-rdv').innerHTML=n?`<p class="num" style="font-size:22px">${esc(n.titre)}</p><p class="meta" style="margin-top:4px">${esc(ech(n))}</p>`:`<p class="meta">Rien de programmé.</p><div class="acts"><button class="ghost sm" data-act="new-rdv">Programmer</button></div>`;
 const o=obs()[0];$('h-obs').innerHTML=(o?`<p tabindex="-1" class="note">${esc(o.texte.length>160?o.texte.slice(0,160)+'…':o.texte)}</p><p class="meta">${esc(o.cat)}, ${dist(o.date)}</p>`:'<p class="meta">Aucune note pour le moment.</p>')+'<div class="acts"><button class="ghost sm" data-act="new-obs">Noter une observation</button></div>';
 $('h-soin').innerHTML=S.traitements.filter(t=>calc(t)?.due).map(t=>`<div class="alert" style="outline:2.500px solid var(--hot)"><h3>${esc(t.nom)}</h3><p>${calc(t).n?'Pense à en racheter.':'Il faut en racheter.'} ${phr(t)}</p><button class="sm" data-act="achat" data-id="${esc(t.id)}">J'en ai racheté</button></div>`).join('');
 const h=S.photos.find(p=>p.id===S.hero);const cur=$('pic').querySelector('img');
 if(h){if(cur?.dataset.a!==h.asset){cur?.remove();const i=new Image;i.dataset.a=h.asset;i.alt='Lapin';i.onerror=()=>{i.remove();$('pic').querySelector('svg').style.display=''};i.src=LAPIN.url(h.asset);$('pic').querySelector('svg').style.display='none';$('pic').append(i)}}else if(cur){cur.remove();$('pic').querySelector('svg').style.display=''}
}
/* prises : un document par jour, { idTraitement: { matin: 'HH:MM' } } */
const nb=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:2}),num=t=>/^\s*\d+([.,]\d+)?\s*$/.test(t)?parseFloat(t.replace(',','.')):NaN,rd=n=>Math.round(n*1000)/1000;
const qt=(t,n)=>t.unite==='ml'?nb(n)+' ml':(n===.5?'½':nb(n))+(n>=2?' cachets':' cachet');
const PN={jour:'',matin:'matin',midi:'midi',soir:'soir'},prises=t=>t.prises?.length?t.prises:['jour'],debut=t=>t.debut||t.depuis||'0000';
const jourDoc=d=>S.donnees.find(x=>x.id===d)||{};
const aDonner=d=>S.traitements.filter(t=>debut(t)<=d).flatMap(t=>prises(t).map(p=>({t,p,h:jourDoc(d)[t.id]?.[p]||''})));
const doses=d=>'<div class="doses">'+aDonner(d).map(({t,p,h})=>`<button class="dose" role="checkbox" aria-checked="${!!h}" data-act="dose" data-id="${esc(t.id)}" data-p="${p}" data-d="${d}"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></i><span><b>${esc(t.nom)}${PN[p]?', '+PN[p]:''}</b><small>${qt(t,rd(t.jour/prises(t).length))}, ${h?(/^\d\d:/.test(h)?'donné à '+esc(hh(h)):'donné'):d===today()?'pas encore donné':'non coché'}</small></span></button>`).join('')+'</div>';
let file=Promise.resolve();
const cocher=(d,id,p,on,h)=>file=file.then(()=>{const{id:_,...x}=jourDoc(d),m={...(x[id]||{})};if(on)m[p]=h||(d===today()?now():'oui');else delete m[p];return save('donnees',d,{...x,[id]:m})});
/* stock : « reste » vaut au matin de « depuis » ; chaque case cochée depuis en retire une dose */
const suivi=t=>t.plaquette>0&&t.reste>=0&&!!t.depuis;
const pris=(t,d)=>prises(t).filter(p=>jourDoc(d)[t.id]?.[p]).length*t.jour/prises(t).length;
const use_=t=>S.donnees.filter(x=>x.id>=t.depuis).reduce((a,x)=>a+pris(t,x.id),0);
const calc=t=>{if(!suivi(t))return null;const q=Math.max(0,rd(t.reste-use_(t))),r=Math.max(0,t.jour-pris(t,today())),ok=q+1e-6>=r,n=ok?Math.floor((q-r)/t.jour+1e-6)+(r>1e-6?1:0):0,fin=shift(today(),n-(r>1e-6?1:0)),al=shift(fin,-t.avance);return{q,n,r,fin,al,due:!n||al<=today()}};
const phr=t=>{const c=calc(t);return c.n?`Il reste ${qt(t,c.q)}, jusqu'au ${esc(fd(c.fin))}.`:c.q?`Il reste ${qt(t,c.q)}, pas assez pour une journée.`:'Il ne reste plus rien.'};
const rachat=t=>({id:t.id,col:'traitements',type:'rachat',titre:t.nom,date:calc(t).al,heure:'',avance:0,agenda:t.agenda,notes:'Dernière dose prévue : '+fd(calc(t).fin)});
function soins(){
 const td=today(),lun=shift(td,-6-7*sem);if(!jSel||jSel>td||jSel<lun||jSel>shift(lun,6))jSel=shift(lun,6);
 $('l-jour').innerHTML=!S.traitements.length?'':`<div class="row" style="margin-bottom:10px"><button class="ghost sm" data-act="sem" data-n="1">Avant</button><h3>${jSel===td?"Aujourd'hui":esc(fd(jSel))}</h3><button class="ghost sm" data-act="sem" data-n="-1" ${sem?'':'disabled'}>Après</button></div><div class="week" role="group" aria-label="Jour affiché" style="margin-bottom:14px">${Array.from({length:7},(_,i)=>{const d=shift(lun,i),a=aDonner(d),f=a.filter(x=>x.h).length,c=!a.length?'':f===a.length?'plein':d<td?'trou':'';return `<button data-act="jsel" data-d="${d}" aria-pressed="${d===jSel}" class="${c}" aria-label="${esc(fd(d))}, ${a.length?f+' sur '+a.length:'rien de prévu'}"><span>${esc(fd(d,{weekday:'short'}).replace('.',''))}</span><b>${+d.slice(8)}</b><span>${!a.length?'':f===a.length?'✓':f+'/'+a.length}</span></button>`}).join('')}</div>${aDonner(jSel).length?doses(jSel):'<p class="meta">Rien de prévu ce jour-là.</p>'}`;
 $('l-soins').innerHTML=!S.traitements.length?'<div class="empty"><h3>Aucun médicament</h3><p style="margin-top:6px">Ajoute un traitement : tu cocheras chaque prise, et tu verras d\'un coup d\'œil ce qui est déjà donné.</p></div>':'<ul class="list">'+S.traitements.map(t=>{const c=calc(t),i=esc(t.id),np=prises(t).length,tete=`<li><div class="row"><h3 style="font-size:26px">${esc(t.nom)}</h3><button class="ghost sm" data-act="ed-soin" data-id="${i}">Modifier</button></div><p class="meta">${qt(t,t.jour)} par jour${np>1?`, en ${np} fois`:''}</p>`;
 if(!c)return tete+'<p class="meta" style="margin-top:8px">Stock non suivi. Touche « Modifier » pour indiquer ce qu\'il reste.</p></li>';
 const r=rachat(t),tot=Math.max(t.plaquette||0,Math.ceil(c.q)),ok=t.agenda===sig(r);
 return tete+`${t.unite!=='ml'&&tot<=40?`<div class="pills" aria-hidden="true">${Array.from({length:tot},(_,k)=>`<i style="--p:${Math.max(0,Math.min(1,c.q-k))*100}%"></i>`).join('')}</div>`:''}
 <div class="stats" style="margin-top:12px"><div><p class="meta">Il reste</p><p class="num">${t.unite==='ml'?qt(t,c.q):nb(c.q)+(c.q>=2?' cachets':' cachet')}</p></div>${c.n?`<div><p class="meta">Dernière dose, ${dist(c.fin)}</p><p class="num sec">${esc(fd(c.fin,{weekday:'short',day:'numeric',month:'long'}))}</p></div>`:''}</div>
 <p style="margin-top:12px;${c.due?'color:var(--hot);font-weight:600':''}">${!c.n?'Il faut en racheter.':c.due?"C'est le moment d'en racheter.":`À racheter à partir du ${esc(fd(c.al))}.`}</p>${t.agenda&&!c.due?`<p class="meta">${ok?'Alerte ajoutée à ton agenda.':"La date a changé : supprime l'ancienne alerte dans ton agenda, puis ajoute la nouvelle."}</p>`:''}
 <div class="acts"><button class="sm" data-act="achat" data-id="${i}">J'en ai racheté</button>${!ok&&!c.due?(mcp?`<button class="ghost sm" data-act="gcal" data-c="1" data-id="${i}">Google Agenda</button>`:'')+(downloads?`<button class="ghost sm" data-act="ics" data-c="1" data-id="${i}">Agenda du téléphone</button>`:''):''}</div>
 <h3 style="margin:26px 0 4px;font-size:18px">Achats</h3>${(t.achats||[]).length?[...t.achats].sort((a,b)=>b.date.localeCompare(a.date)).map(a=>`<p class="row" style="padding:7px 0"><span>${esc(fd(a.date))}</span><span class="meta">${qt(t,a.cachets)}</span></p>`).join(''):'<p class="meta">Tes prochains achats apparaîtront ici.</p>'}</li>`}).join('')+'</ul><p class="meta" style="margin-top:16px">Le stock baisse à chaque case cochée. Si tu as oublié de cocher un jour, choisis-le plus haut et coche-le.</p>';
}
const slice=()=>per?S.poids.filter(p=>p.id>=shift(today(),-per)):S.poids;
function poids(){
 $('per').innerHTML=PER.map(([n,l])=>`<button data-act="per" data-n="${n}" aria-pressed="${n===per}">${l}</button>`).join('');
 const a=slice(),w=last();
 if(!w){$('stats').innerHTML='';$('chart').hidden=true;$('l-poids').innerHTML='<div class="empty"><h3>Pas encore de pesée</h3><p style="margin-top:6px">Note son poids du jour : la courbe apparaîtra dès la deuxième pesée.</p></div>';return}
 const dl=a.length>1?a[a.length-1].kg-a[0].kg:null;
 $('stats').innerHTML=`<div><p class="meta">Dernière pesée, ${dist(w.id)}</p><p class="num">${kg(w.kg)} kg</p></div>`+(dl===null?'':`<div><p class="meta">Depuis le ${esc(fd(a[0].id,{day:'numeric',month:'long'}))}</p><p class="num sec">${Math.abs(dl)<.005?'Stable':(dl>0?'+':'−')+kg(Math.abs(dl))+' kg'}</p></div>`);
 $('chart').hidden=a.length<2;if(a.length>1)draw();
 const all=S.poids;$('l-poids').innerHTML=(a.length<2?'<p class="meta" style="margin-bottom:16px">La courbe apparaît dès deux pesées sur la période.</p>':'')+'<h3 style="margin-bottom:14px">Toutes les pesées</h3><ul class="list">'+all.map((p,i)=>{const d=i?p.kg-all[i-1].kg:0;return `<li class="row"><div><p class="num">${kg(p.kg)} kg</p><p class="meta">${esc(fd(p.id))}${i&&Math.abs(d)>=.005?', '+(d>0?'+':'−')+kg(Math.abs(d)):''}</p></div><button class="ghost sm" data-act="ed-poids" data-id="${esc(p.id)}">Modifier</button></li>`}).reverse().join('')+'</ul>';
}
let pts=[];
function draw(){
 const a=slice(),svg=$('chart').querySelector('svg'),W=svg.clientWidth,H=240;if(!W||a.length<2)return;
 const v=a.map(p=>p.kg);let lo=Math.min(...v),hi=Math.max(...v);const m=Math.max(.2,(hi-lo)*.25);const step=[.1,.2,.5,1,2,5].find(s=>(hi-lo+2*m)/s<=5)||5;lo=Math.max(0,Math.floor((lo-m)/step+1e-6)*step);hi=Math.ceil((hi+m)/step-1e-6)*step;
 const L=38,R=W-14,T=48,B=H-28,span=days(a[0].id,a[a.length-1].id)||1,x=p=>L+(R-L)*days(a[0].id,p.id)/span,y=k=>B-(B-T)*(k-lo)/(hi-lo);
 pts=a.map(p=>({x:x(p),y:y(p.kg),p}));let g='';
 for(let k=lo;k<=hi+1e-6;k+=step)g+=`<line x1="${L}" x2="${R}" y1="${y(k)}" y2="${y(k)}" stroke="var(--line)"/><text x="0" y="${y(k)+4}">${k.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})}</text>`;
 const f=s=>esc(fd(s,{day:'numeric',month:'short',...(span>330&&{year:'2-digit'})})),e=pts[pts.length-1];
 g+=`<text x="${L}" y="${H-6}">${f(a[0].id)}</text><text x="${R}" y="${H-6}" text-anchor="end">${f(e.p.id)}</text><polyline fill="none" stroke="var(--acc)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" points="${pts.map(q=>q.x+','+q.y).join(' ')}"/>`;
 if(pts.length<=31)g+=pts.map(q=>`<circle cx="${q.x}" cy="${q.y}" r="3.500" fill="var(--acc)"/>`).join('');
 svg.innerHTML=g+`<circle cx="${e.x}" cy="${e.y}" r="6" fill="var(--brass)" stroke="var(--bg)" stroke-width="2"/><g id="cur" visibility="hidden"><line y1="${T}" y2="${B}" stroke="var(--ink)"/><circle r="6" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/></g>`;
}
let ci=-1;const tip=i=>{ci=i;const t=$('chart').querySelector('.tip'),c=$('cur');if(i<0||!pts[i]||!c){t.hidden=true;c?.setAttribute('visibility','hidden');return}
 const q=pts[i];c.setAttribute('visibility','visible');c.setAttribute('transform',`translate(${q.x} 0)`);c.lastChild.setAttribute('cy',q.y);t.hidden=false;t.innerHTML=`<b>${kg(q.p.kg)} kg</b>${esc(fd(q.p.id,{day:'numeric',month:'short'}))}`;t.style.left=Math.max(0,Math.min($('chart').clientWidth-t.offsetWidth,q.x-t.offsetWidth/2))+'px'};
for(const n of['pointermove','pointerdown'])$('chart').addEventListener(n,e=>{const x=e.clientX-$('chart').getBoundingClientRect().left;let b=0;pts.forEach((q,i)=>{if(Math.abs(q.x-x)<Math.abs(pts[b].x-x))b=i});if(pts.length)tip(b)});
$('chart').addEventListener('pointerleave',()=>tip(-1));$('chart').addEventListener('blur',()=>tip(-1));
$('chart').addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();tip(ci<0?pts.length-1:Math.max(0,Math.min(pts.length-1,ci+d)))}});
new ResizeObserver(()=>{if(!$('chart').hidden){draw();tip(-1)}}).observe($('chart'));

const obs=()=>[...S.observations].sort((a,b)=>(b.date+b.heure).localeCompare(a.date+a.heure));
function carnet(){
 $('cats').innerHTML=['',...CATS].map(c=>`<button data-act="cat" data-c="${c}" aria-pressed="${c===cat}">${c||'Tout'}</button>`).join('');
 const nz=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),q=nz($('q').value.trim()),a=obs().filter(o=>(!cat||o.cat===cat)&&(!q||nz(o.texte+' '+o.cat).includes(q)));
 $('l-obs').innerHTML=!S.observations.length?'<div class="empty"><h3>Le carnet est vide</h3><p style="margin-top:6px">Note ce qui sort de l\'ordinaire : un repas boudé, une sieste inhabituelle, un traitement donné. Tu retrouveras tout devant le véto.</p></div>':!a.length?'<p class="meta">Aucune note ne correspond.</p>':'<ul class="list">'+a.map(o=>`<li><div class="row"><p class="meta">${esc(o.cat)}, ${esc(fd(o.date))}${o.heure?' à '+esc(hh(o.heure)):''}</p><button class="ghost sm" data-act="ed-obs" data-id="${esc(o.id)}">Modifier</button></div><p tabindex="-1" class="note">${esc(o.texte)}</p></li>`).join('')+'</ul>';
}
const sig=r=>[r.type,r.titre,r.date,r.heure,r.avance,...(r.quand?[r.quand]:[])].join('|');
function veto(){
 const a=pend(),f=S.rendezvous.filter(r=>r.fait).sort((x,y)=>y.date.localeCompare(x.date));
 $('l-rdv').innerHTML=!a.length?'<div class="empty"><h3>Rien de programmé</h3><p style="margin-top:6px">Ajoute un rendez-vous déjà fixé, ou un pense-bête pour en prendre un plus tard : vaccin, contrôle annuel, vermifuge.</p></div>':'<ul class="list">'+a.map(r=>{const i=esc(r.id),g=r.agenda;return `<li><div class="row"><h3>${esc(r.titre)}</h3><button class="ghost sm" data-act="ed-rdv" data-id="${i}">Modifier</button></div><p style="margin-top:2px;${tard(r)?'color:var(--hot);font-weight:600':''}">${esc(ech(r))}</p>${r.lieu?`<p class="meta">${esc(r.lieu)}</p>`:''}${r.notes?`<p tabindex="-1" class="meta note">${esc(r.notes)}</p>`:''}${g?`<p class="meta">${g===sig(r)?"Alerte ajoutée à ton agenda.":"Modifié depuis : supprime l'ancienne alerte dans ton agenda, puis ajoute la nouvelle."}</p>`:''}<div class="acts">${r.type==='fixe'?r.date>today()?'':`<button class="sm" data-act="fait" data-id="${i}">Noter le compte rendu</button>`:`<button class="sm" data-act="pris" data-id="${i}">J'ai pris le rendez-vous</button>`}${g!==sig(r)&&quand(r)!=='sans'&&(r.date>=today()||quand(r)==='des')?(mcp?`<button class="ghost sm" data-act="gcal" data-id="${i}">Google Agenda</button>`:'')+(downloads?`<button class="ghost sm" data-act="ics" data-id="${i}">Agenda du téléphone</button>`:''):''}</div></li>`}).join('')+'</ul>';
 $('l-fait').innerHTML=`<div class="row" style="margin-bottom:14px"><h3>Visites passées</h3><button class="ghost sm" data-act="new-visite">Ajouter</button></div>`+(f.length?'<ul class="list">'+f.map(r=>`<li><div class="row"><h3 style="font-size:18px">${esc(r.titre)}</h3><button class="ghost sm" data-act="ed-visite" data-id="${esc(r.id)}">${r.cr?'Modifier':'Compléter'}</button></div><p class="meta">${esc(fd(r.date,{day:'numeric',month:'long',year:'numeric'}))}${r.lieu?', '+esc(r.lieu):''}</p><p tabindex="-1" class="note${r.cr?'':' meta'}">${r.cr?esc(r.cr):'Pas encore de compte rendu.'}</p></li>`).join('')+'</ul>':'<p class="meta">Note ici les visites déjà faites et ce que le véto a dit.</p>');
}
function photos(){
 $('up').hidden=!assets;const a=[...S.photos].sort((x,y)=>(y.prise||y.ajout).localeCompare(x.prise||x.ajout));
 $('l-photos').innerHTML=!a.length?'<div class="empty"><h3>L\'album attend Lapin</h3><p style="margin-top:6px">Ajoute des photos, puis touche ta préférée pour la mettre à l\'accueil.</p></div>':'<div class="album">'+a.map(p=>`<button data-act="photo" data-id="${esc(p.id)}" aria-label="Photo du ${esc(fd((p.prise||p.ajout).slice(0,10)))}"><img loading="lazy" alt="" src="${esc(LAPIN.url(p.asset))}">${p.id===S.hero?'<em>Accueil</em>':''}</button>`).join('')+'</div>';
}
function reglages(){
 $('up2').hidden=!assets;const a=[...S.photos].sort((x,y)=>(y.prise||y.ajout).localeCompare(x.prise||x.ajout));$('choix-t').textContent=a.length?'Touche celle que tu veux voir en ouvrant Lapin.':'Ajoute une photo pour remplacer le dessin.';
 $('l-choix').innerHTML=a.map(p=>`<button data-act="choix" data-id="${esc(p.id)}" aria-pressed="${p.id===S.hero}" aria-label="Photo du ${esc(fd((p.prise||p.ajout).slice(0,10)))}"><img loading="lazy" alt="" src="${esc(LAPIN.url(p.asset))}"></button>`).join('')}
const V={accueil,poids,carnet,veto,soins,photos,reglages},render=()=>V[view]();
function go(){const h=location.hash.slice(1);const ch=V[h]&&h!==view;view=V[h]?h:'accueil';for(const k in V)$('v-'+k).hidden=k!==view;document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));render();if(ch)scrollTo(0,0)}
addEventListener('hashchange',go);
document.querySelector('nav').addEventListener('click',e=>{const a=e.target.closest('a');if(a){e.preventDefault();if(location.hash!==a.hash){location.hash=a.hash}else scrollTo({top:0})}});

/* formulaires */
$('o-cat').innerHTML=CATS.map(c=>`<option>${c}</option>`).join('');
const FL={poids:['p-kg','p-date'],obs:['o-texte','o-cat','o-date','o-heure'],rdv:['r-titre','r-date','r-heure','r-lieu','r-avance','r-repete','r-notes'],soin:['s-nom','s-unite','s-prises','s-jour','s-plaq','s-reste','s-avance'],achat:['a-date','a-n'],visite:['v-titre','v-date','v-lieu','v-cr']},COL={poids:'poids',obs:'observations',rdv:'rendezvous',soin:'traitements',achat:'traitements',visite:'rendezvous'};
const coche=n=>document.querySelector(`input[name="${n}"]:checked`)?.value||'';
const lesMois=m=>{const n=today().slice(0,7),a=Array.from({length:12},(_,i)=>months(n+'-01',i).slice(0,7));if(m&&!a.includes(m))a.unshift(m);
 $('r-mois').innerHTML=a.map(x=>`<label><input type="radio" name="r-m" value="${x}" ${x===m?'checked':''}><span>${esc(nomMois(x+'-01','short'))}</span></label>`).join('')};
const lab=()=>{const f=$('r-fixe').checked,q=f?'fixe':coche('r-q'),cache=(i,v)=>$(i).closest('label').hidden=v;$('r-ech').hidden=f;$('r-mois').hidden=q!=='mois';
 cache('r-date',['mois','des','sans'].includes(q));cache('r-heure',!['fixe','le'].includes(q));cache('r-avance',['des','sans'].includes(q));
 $('r-datelab').textContent={avant:'Avant le',vers:'Vers le'}[q]||'Date';$('r-avance').options[0].text=q==='mois'?'Au début du mois':'Le jour même';$('r-avance').previousSibling.textContent=q==='mois'?'Me prévenir, avant ce mois':'Me prévenir'};
$('f-rdv').addEventListener('change',e=>{if(e.target.type==='radio'){err($('f-rdv'));lab()}});
const info=()=>{const o=S.poids.find(p=>p.id===$('p-date').value);const on=o&&edit?.id!==o.id;$('p-info').hidden=!on;if(on)$('p-info').textContent=`Remplacera les ${kg(o.kg)} kg déjà notés ce jour-là.`};$('p-date').oninput=info;
function open_(k,o,v){
 edit={k,id:o?.id||null};const f=$('f-'+k);err(f);{const x=f.querySelector('.del');if(x)x.hidden=!o}
 const d=v||(k==='poids'?[o?kg(o.kg):'',o?.id||today()]:k==='obs'?[o?.texte||'',o?.cat||cat||'Appétit',o?.date||'',o?.heure||'']:k==='soin'?[o?.nom||'',o?.unite||'cachet',o?prises(o).join():'jour',o?sn(o.jour):'',o&&suivi(o)?sn(o.plaquette):'',o&&suivi(o)?sn(calc(o).q):'',String(o?.avance??7)]:k==='achat'?[today(),'1']:k==='visite'?[o?.titre||'',o?.date||'',o?.lieu||'',o?.cr||'']:[o?.titre||'',o?.date||'',o?.heure||'',o?.lieu||'',String(o?.avance??7),String(o?.repete??0),o?.notes||'']);
 FL[k].forEach((i,n)=>$(i).value=d[n]);if(k==='obs')$('o-info').hidden=!!o;
 if(k==='rdv'){$((o?.type==='fixe')?'r-fixe':'r-prendre').checked=true;const q=!o||o.type==='fixe'?'mois':quand(o);document.querySelector(`input[name="r-q"][value="${q}"]`).checked=true;lesMois(o&&o.type!=='fixe'&&q==='mois'?o.date.slice(0,7):'');if(o&&['mois','des','sans'].includes(quand(o)))$('r-date').value='';lab()}if(k==='poids')info();if(k==='soin')slab();if(k==='achat'){$('t-achat').textContent='Achat : '+o.nom;$('a-l').textContent=o.unite==='ml'?'Flacons':'Plaquettes';ainfo()}
 $('d-'+k).showModal();
}
const close_=()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());edit=null};
document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))edit=null});d.addEventListener('pointerdown',e=>{if(e.target===d&&d.id==='d-photo')close_()})});
const submit=(id,f)=>$(id).addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button:not([type=button])');if(b.disabled)return;b.disabled=true;try{await f(e.target)}finally{b.disabled=false}});
submit('f-jour',async f=>{const n=parseKg($('jour-kg').value);err(f,n?'':KGERR);if(!n)return;const id=today();if(await save('poids',id,{kg:n})){jourTouched=false;$('jour-kg').blur();toast(`${kg(n)} kg enregistrés.`);accueil()}});
$('jour-kg').oninput=()=>jourTouched=!!$('jour-kg').value;
submit('f-poids',async f=>{const n=parseKg($('p-kg').value),d=$('p-date').value,old=edit?.id;if(!n)return err(f,KGERR);if(!d||d>today())return err(f,"Choisis une date passée ou aujourd'hui.");
 if(await save('poids',d,{kg:n})){if(old&&old!==d)await run(()=>db.collection('poids').doc(old).delete());close_();toast('Pesée enregistrée.')}});
submit('f-obs',async f=>{const t=$('o-texte').value.trim();if(!t)return err(f,"Écris d'abord ta note.");const d=$('o-date').value||today(),h=$('o-heure').value||($('o-date').value?'':now());if(d>today())return err(f,"Choisis une date passée ou aujourd'hui.");
 if(await save('observations',edit?.id,{texte:t,cat:$('o-cat').value,date:d,heure:h})){close_();toast('Observation enregistrée.')}});
submit('f-rdv',async f=>{const o=S.rendezvous.find(r=>r.id===edit?.id),t=$('r-titre').value.trim(),fixe=$('r-fixe').checked,q=fixe?'':coche('r-q'),m=coche('r-m');if(!t)return err(f,'Indique le motif.');if(q==='mois'&&!m)return err(f,'Choisis un mois.');
 const d=q==='mois'?finMois(m):q==='sans'?LOIN:q==='des'?(o?.quand==='des'?o.date:today()):$('r-date').value;if(!d)return err(f,'Choisis une date.');
 const n={type:fixe?'fixe':'prendre',...(q&&{quand:q}),titre:t,date:d,heure:fixe||q==='le'?$('r-heure').value:'',lieu:$('r-lieu').value.trim(),avance:+$('r-avance').value,repete:+$('r-repete').value,notes:$('r-notes').value.trim(),fait:o?.fait||false,...(o?.agenda&&{agenda:o.agenda})};
 if(await save('rendezvous',edit?.id,n)){close_();if(view!=='veto')location.hash='#veto';toast(q!=='sans'&&(mcp||downloads)?'Enregistré. Ajoute l\'alerte à ton agenda pour recevoir le rappel sur ton téléphone.':'Enregistré.')}});
submit('f-visite',async f=>{const t=$('v-titre').value.trim(),d=$('v-date').value;if(!t)return err(f,'Indique le motif.');if(!d||d>today())return err(f,"Choisis une date passée ou aujourd'hui.");
 const o=S.rendezvous.find(x=>x.id===edit?.id),first=o&&!o.fait&&+o.repete,v={type:'fixe',heure:'',avance:7,repete:0,notes:'',...(o&&strip(o)),titre:t,date:d,lieu:$('v-lieu').value.trim(),cr:$('v-cr').value.trim(),fait:true};
 if(!await save('rendezvous',edit?.id,v))return;const next=first?months(d,first):'';
 if(first){const{agenda,cr,quand:_,...q}=v;if(!await run(()=>db.collection('rendezvous').doc().set({...q,type:'prendre',heure:'',notes:'',date:next,fait:false})))return close_()}
 close_();if(view!=='veto')location.hash='#veto';toast(next?`Visite enregistrée. Prochain rendez-vous à prendre : ${fd(next)}.`:'Visite enregistrée.')});
const sn=n=>String(rd(n)).replace('.',','),slab=()=>{const m=$('s-unite').value==='ml';$('s-l1').textContent=m?'Millilitres par jour, au total':'Cachets par jour, au total';$('s-l2').textContent=m?'Ml par flacon':'Cachets par plaquette';$('s-l3').textContent=m?'Ml restants':'Cachets restants'};$('s-unite').onchange=slab;
submit('f-soin',async f=>{const nom=$('s-nom').value.trim(),jour=num($('s-jour').value),a=$('s-plaq').value.trim(),b=$('s-reste').value.trim(),pl=num(a),reste=num(b);
 if(!nom)return err(f,'Indique le nom du médicament.');if(!(jour>0&&jour<=500))return err(f,'Indique la quantité par jour, en chiffres.');
 if((a||b)&&!(pl>0&&pl<=5000&&reste>=0&&reste<=5000))return err(f,'Pour suivre le stock, remplis les deux cases en chiffres. Sinon, laisse-les vides.');
 const o=S.traitements.find(t=>t.id===edit?.id),v={...(o?strip(o):{achats:[],debut:today()}),nom,unite:$('s-unite').value,prises:$('s-prises').value.split(','),jour,avance:+$('s-avance').value};if(o&&!o.debut)v.debut=debut(o);
 if(a){v.plaquette=pl;v.depuis=today();v.reste=rd(reste+pris({...v,id:o?.id},today()))}else{delete v.plaquette;delete v.reste;delete v.depuis}
 if(await save('traitements',edit?.id,v)){close_();toast('Enregistré.')}});
const ainfo=()=>{const t=S.traitements.find(x=>x.id===edit?.id),d=$('a-date').value,n=num($('a-n').value);$('a-info').textContent=!t||!d||!(n>0)?'':d<t.depuis?`Cet achat date d'avant ton dernier comptage : il ira dans la liste, sans changer le reste.`:`${qt(t,n*t.plaquette)} de plus, soit environ ${Math.floor(n*t.plaquette/t.jour+1e-6)} jours.`};$('a-date').oninput=$('a-n').oninput=ainfo;
submit('f-achat',async f=>{const t=S.traitements.find(x=>x.id===edit?.id),d=$('a-date').value,n=num($('a-n').value);if(!t)return;if(!d||d>today())return err(f,"Choisis une date passée ou aujourd'hui.");if(!(n>=1&&n<=50&&n%1===0))return err(f,'Indique un nombre entier, par exemple 1.');
 const q=n*t.plaquette,x={...strip(t),achats:[...(t.achats||[]),{date:d,cachets:q}].slice(-200),...(d>=t.depuis&&{reste:rd(Math.max(t.reste,use_(t))+q)})};
 if(await save('traitements',t.id,x)){close_();toast(`Achat noté. Dernière dose : ${fd(calc({...x,id:t.id}).fin)}.`,()=>save('traitements',t.id,strip(t)))}});
$('q').oninput=carnet;

/* agenda : rappel à 9 h si aucune heure n'est donnée */
const plan=r=>{const souple=r.type==='prendre'&&r.quand,s=D(souple&&debR(r)<=today()?shift(today(),1):souple?debR(r):r.date),[h,m]=(r.heure||'09:00').split(':').map(Number);s.setHours(h,m);const e=new Date(+s+(r.type==='fixe'?30:15)*6e4),loc=d=>iso(d)+'T'+p2(d.getHours())+':'+p2(d.getMinutes())+':00';
 return{t:r.type==='rachat'?'Racheter '+r.titre+' pour Lapin':(r.type==='fixe'?'Véto Lapin : ':'Prendre rendez-vous véto pour Lapin : ')+r.titre+(quand(r)==='mois'&&r.type==='prendre'?' (courant '+nomMois(r.date)+')':''),s:loc(s),e:loc(e),al:[...new Set([(+r.avance||0)*1440,r.type==='fixe'?120:0])]}};
async function gcal(r){const p=plan(r),c=s=>s.replace(/[-:]/g,'');window.open('https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:p.t,dates:c(p.s)+'/'+c(p.e),...(r.lieu&&{location:r.lieu}),...(r.notes&&{details:r.notes})}),'_blank','noopener');toast("Dans Google Agenda, règle la notification, puis enregistre.")}
async function ics(r){const p=plan(r),c=s=>s.replace(/[-:]/g,''),x=s=>String(s).replace(/([\\;,])/g,'\\$1').replace(/\r?\n/g,'\\n'),u=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
 const t=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Lapin//FR','BEGIN:VEVENT','UID:'+r.id+'-'+u+'@lapin','DTSTAMP:'+u,'DTSTART:'+c(p.s),'DTEND:'+c(p.e),'SUMMARY:'+x(p.t),...(r.lieu?['LOCATION:'+x(r.lieu)]:[]),...(r.notes?['DESCRIPTION:'+x(r.notes)]:[]),...p.al.flatMap(m=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+x(p.t),'TRIGGER:-PT'+m+'M','END:VALARM']),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
 try{await downloads.save({filename:'lapin-'+r.date+'.ics',data:t});toast("Ouvre le fichier pour l'ajouter à ton agenda.")}catch(e){if(e?.code!=='declined')toast("Le fichier n'a pas pu être créé ici.")}}

/* photos */
const shrink=async f=>{const u=URL.createObjectURL(f);try{const i=new Image;i.src=u;await i.decode();const k=Math.min(1,1600/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return await new Promise((y,n)=>c.toBlob(b=>b?y(b):n(),'image/jpeg',.86))}finally{URL.revokeObjectURL(u)}};
const envoi=async(e,accueil)=>{const fs=[...e.target.files];e.target.value='';let n=0;for(const f of fs){toast(`Envoi de la photo ${n+1} sur ${fs.length}…`);let b;try{b=await shrink(f)}catch{toast(`${f.name} n'est pas lisible ici. Essaie en JPEG.`);await new Promise(r=>setTimeout(r,2500));continue}
 try{const a=await assets.upload(b),r=db.collection('photos').doc();await r.set({asset:a.id,ajout:new Date().toISOString()});if((accueil||!S.hero)&&!n)await db.doc('profil/lapin').set({photo:r.id});n++}catch(x){fail(x);return}}if(n)toast(accueil?"C'est la photo d'accueil.":n>1?`${n} photos ajoutées.`:'Photo ajoutée.')};
$('file').onchange=e=>envoi(e);$('file2').onchange=e=>envoi(e,1);

/* actions */
const by=(c,b)=>S[c].find(x=>x.id===b.dataset.id);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='close')close_();
 else if(a.startsWith('new-'))open_(a.slice(4));
 else if(a==='ed-poids')open_('poids',by('poids',b));else if(a==='ed-obs')open_('obs',by('observations',b));else if(a==='ed-rdv')open_('rdv',by('rendezvous',b));
 else if(a==='del'){const c=COL[edit.k],o=S[c].find(x=>x.id===edit.id);close_();if(o)remove(c,o)}
 else if(a==='per'){per=+b.dataset.n;poids()}else if(a==='cat'){cat=b.dataset.c;carnet()}
 else if(a==='pris'){open_('rdv',by('rendezvous',b));$('r-fixe').checked=true;lab();$('t-rdv').textContent='Quand est le rendez-vous ?';$('r-date').value=''}
 else if(a==='fait'||a==='ed-visite')open_('visite',by('rendezvous',b));
 else if(a==='gcal'||a==='ics'){const r=b.dataset.c?rachat(by('traitements',b)):by('rendezvous',b);a==='ics'?ics(r):gcal(r,b)}
 else if(a==='dose'){const{id,p,d}=b.dataset,h=jourDoc(d)[id]?.[p]||'',nom=by('traitements',b).nom+(PN[p]?', '+PN[p]:'');if(await cocher(d,id,p,!h))toast(h?`${nom} : décoché.`:`${nom} : donné.`,()=>cocher(d,id,p,!!h,h))}
 else if(a==='jsel'){jSel=b.dataset.d;soins()}else if(a==='sem'){sem=Math.max(0,sem+ +b.dataset.n);jSel='';soins()}
 else if(a==='achat')open_('achat',by('traitements',b));else if(a==='ed-soin')open_('soin',by('traitements',b));
 else if(a==='photo'){const p=by('photos',b);edit={k:'photo',id:p.id};$('ph-img').src=LAPIN.url(p.asset);$('ph-meta').textContent=(p.prise?'Prise le ':'Ajoutée le ')+fd((p.prise||p.ajout).slice(0,10),{day:'numeric',month:'long',year:'numeric'});$('ph-conf').hidden=true;$('ph-hero').hidden=p.id===S.hero;$('d-photo').showModal()}
 else if(a==='retour')location.hash='#accueil';
 else if(a==='choix'){if(b.dataset.id!==S.hero&&await run(()=>db.doc('profil/lapin').set({photo:b.dataset.id})))toast("C'est la photo d'accueil.")}
 else if(a==='ph-hero'){const id=edit.id;if(await run(()=>db.doc('profil/lapin').set({photo:id}))){close_();toast("C'est la photo d'accueil.")}}
 else if(a==='ph-del'){if($('ph-conf').hidden){$('ph-conf').hidden=false;return}const p=S.photos.find(x=>x.id===edit.id);close_();if(p.id===S.hero)await run(()=>db.doc('profil/lapin').set({photo:null}));if(await run(()=>db.collection('photos').doc(p.id).delete())){try{await assets?.delete(p.asset)}catch{}toast('Photo supprimée.')}}
});
$('d-rdv').addEventListener('close',()=>$('t-rdv').textContent='Vétérinaire');

/* données */
const etat=t=>{$('etat').hidden=!t;$('etat').textContent=t||''};
async function start(h){
 go();
 if(h?.v){per=h.per??per;cat=h.cat??cat;if(h.q)$('q').value=h.q;if(h.jour){$('jour-kg').value=h.jour;jourTouched=true}if(h.dlg&&FL[h.dlg]){open_(h.dlg,h.dlg==='achat'?{id:h.id,nom:'médicament'}:null,h.vals);edit.id=h.id;{const x=$('f-'+h.dlg).querySelector('.del');if(x)x.hidden=!h.id}if(h.fixe){$('r-fixe').checked=true;lab()}}go()}
 const use=n=>Promise.resolve(LAPIN.use(n)).catch(()=>null);
 use('assets').then(x=>{assets=x;render()});use('downloads').then(x=>{downloads=x;render()});use('mcp').then(x=>{mcp=x;render()});
 db=await use('db');if(!db){etat("Ce navigateur bloque le stockage : rien ne sera enregistré. Quitte la navigation privée, puis rouvre Lapin.");return}
 const t=setTimeout(()=>etat('Connexion lente : les données affichées peuvent ne pas être à jour.'),10000);
 const got=(k,s)=>{if(!s.metadata?.fromCache)ok[k]=1;if(Object.keys(ok).length>6){clearTimeout(t);etat()}render()};
 const dead=()=>{clearTimeout(t);etat("La connexion au carnet est coupée. Ferme puis rouvre Lapin.")};
 for(const c of['poids','observations','rendezvous','photos','traitements','donnees'])db.collection(c).onSnapshot(s=>{S[c]=s.docs.map(d=>({...d.data(),id:d.id})).filter(o=>c==='poids'?/^\d{4}-\d\d-\d\d$/.test(o.id)&&o.kg>0:c==='photos'?o.asset&&o.ajout:c==='traitements'?o.nom&&o.jour>0:c==='donnees'?/^\d{4}-\d\d-\d\d$/.test(o.id):o.date&&(o.texte||o.titre));if(c==='poids')S.poids.sort((a,b)=>a.id.localeCompare(b.id));got(c,s)},dead);
 db.doc('profil/lapin').onSnapshot(s=>{S.hero=s.data()?.photo||null;got('profil',s)},dead);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
let jv=today();setInterval(()=>{if(jv!==today()){jv=today();jSel='';sem=0;render()}},20000);
const hot=null;
/* sauvegarde et installation */
const sauve=()=>{const d=localStorage.getItem('lapin-sauvegarde');$('sauve-t').textContent='Tes données restent uniquement sur cet appareil. Garde une copie ailleurs, au cas où tu le perdrais ou en changerais. '+(d?`Dernière sauvegarde : ${fd(d)}.`:'Aucune sauvegarde pour le moment.')};sauve();
$('exp').onclick=async()=>{const b=$('exp');b.disabled=true;try{const f=new File([JSON.stringify(await LAPIN.dump())],'lapin-sauvegarde-'+today()+'.json',{type:'application/json'});await LAPIN.save(f);localStorage.setItem('lapin-sauvegarde',today());sauve();toast('Copie créée. Range le fichier dans ton cloud ou envoie-le-toi.')}catch(e){if(e?.name!=='AbortError')toast("La sauvegarde n'a pas pu être créée.")}finally{b.disabled=false}};
$('imp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const n=await LAPIN.load(JSON.parse(await f.text()));toast(n?`Sauvegarde reprise : ${n} élément${n>1?'s':''} ajouté${n>1?'s':''}.`:'Tout était déjà là, rien n\'a changé.')}catch(x){toast(x?.name==='QuotaExceededError'?"Pas assez de place sur le téléphone. Rien n'a été repris.":"Ce fichier n'est pas une sauvegarde de Lapin. Rien n'a changé.")}};
const seul=matchMedia('(display-mode: standalone)').matches||navigator.standalone;let inv;
if(!seul&&/iphone|ipad/i.test(navigator.userAgent)){$('install').hidden=false;$('install-a').hidden=true;$('install-t').textContent="Dans Safari, touche Partager puis « Sur l'écran d'accueil ». Fais-le avant de saisir tes données : l'application installée a son propre carnet."}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();inv=e;$('install').hidden=false;$('install-t').textContent="Lapin aura son icône et s'ouvrira en plein écran, même sans connexion."});
$('install-b').onclick=async()=>{inv?.prompt();await inv?.userChoice;$('install').hidden=true};addEventListener('appinstalled',()=>$('install').hidden=true);
const sw=navigator.serviceWorker,deja=sw?.controller;sw?.register('sw.js').catch(()=>{});
/* nouvelle version : l'afficher tout de suite, sauf si une saisie est en cours */
sw?.addEventListener('controllerchange',()=>{if(deja&&performance.now()<2e4&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,textarea,select'))location.reload()});
hot?.snapshot?.(()=>({v:1,per,cat,q:$('q').value,jour:jourTouched?$('jour-kg').value:'',dlg:edit&&FL[edit.k]?edit.k:null,id:edit?.id||null,vals:edit&&FL[edit.k]?FL[edit.k].map(i=>$(i).value):null,fixe:$('r-fixe').checked}));
hot?.ready?hot.ready(start):start(hot?.data);
}
