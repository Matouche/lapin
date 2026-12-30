/* Tout reste dans l'IndexedDB de cet appareil : aucun envoi réseau. */
const LAPIN=(()=>{
const docs=new Map,urls=new Map,subs=new Set;let base;
const ouvrir=new Promise((ok,ko)=>{const q=indexedDB.open('lapin',1);q.onupgradeneeded=()=>{q.result.createObjectStore('docs');q.result.createObjectStore('photos')};q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)});
const tout=(b,n)=>new Promise((ok,ko)=>{const m=[],q=b.transaction(n).objectStore(n).openCursor();q.onsuccess=()=>{const c=q.result;if(c){m.push([c.key,c.value]);c.continue()}else ok(m)};q.onerror=()=>ko(q.error)});
const ecrire=f=>new Promise((ok,ko)=>{const t=base.transaction(['docs','photos'],'readwrite');t.oncomplete=()=>ok();t.onerror=t.onabort=()=>ko(t.error||new Error('écriture'));f(t.objectStore('docs'),t.objectStore('photos'))});
const poser=(id,b)=>{if(urls.has(id))URL.revokeObjectURL(urls.get(id));urls.set(id,URL.createObjectURL(b))};
const prevenir=()=>subs.forEach(f=>f());
const pret=ouvrir.then(async b=>{base=b;b.onversionchange=()=>b.close();for(const[k,v]of await tout(b,'docs'))docs.set(k,v);for(const[k,v]of await tout(b,'photos'))poser(k,v);navigator.storage?.persist?.().catch(()=>{});return true}).catch(()=>false);
const neuf=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10),meta={fromCache:false};
const suivre=f=>{subs.add(f);f();return()=>subs.delete(f)};
const doc=p=>({id:p.split('/')[1],set:async d=>{const v=JSON.parse(JSON.stringify(d));await ecrire(s=>s.put(v,p));docs.set(p,v);prevenir()},delete:async()=>{await ecrire(s=>s.delete(p));docs.delete(p);prevenir()},onSnapshot:f=>suivre(()=>f({exists:docs.has(p),data:()=>docs.get(p),metadata:meta}))});
const db={doc,collection:c=>({doc:i=>doc(c+'/'+(i||neuf())),onSnapshot:f=>suivre(()=>f({docs:[...docs].filter(([k])=>k.startsWith(c+'/')).map(([k,v])=>({id:k.slice(c.length+1),data:()=>v})),metadata:meta}))})};
const assets={upload:async b=>{const id=neuf();await ecrire((_,p)=>p.put(b,id));poser(id,b);return{id}},delete:async id=>{await ecrire((_,p)=>p.delete(id));URL.revokeObjectURL(urls.get(id));urls.delete(id)}};
const save=async f=>{if(navigator.maxTouchPoints&&f.name.endsWith('.json')&&navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')throw e}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
const downloads={save:x=>save(new File([x.data],x.filename,{type:'text/calendar'}))};
const b64=b=>new Promise((ok,ko)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>ko(r.error);r.readAsDataURL(b)});
const dump=async()=>{const photos={};for(const[k,v]of await tout(base,'photos'))photos[k]=await b64(v);return{app:'lapin',version:1,docs:Object.fromEntries(docs),photos}};
const COLS=/^(poids|observations|rendezvous|photos|traitements|donnees|profil)\/[\w.~:@+-]{1,120}$/;
const load=async o=>{if(o?.app!=='lapin'||o.version!==1||typeof o.docs!=='object'||!o.docs)throw Error('format');
 const d=Object.entries(o.docs),ph=Object.entries(o.photos||{}).map(([k,v])=>{if(!/^[\w-]{1,120}$/.test(k))throw Error('format');return[k,new Blob([Uint8Array.from(atob(v),c=>c.charCodeAt(0))],{type:'image/jpeg'})]});
 for(const[k,v]of d)if(!COLS.test(k)||!v||typeof v!=='object'||Array.isArray(v))throw Error('format');
 /* ce qui est déjà sur l'appareil n'est jamais remplacé */
 const nd=d.filter(([k])=>!docs.has(k)),np=ph.filter(([k])=>!urls.has(k));
 await ecrire((s,p)=>{for(const[k,v]of nd)s.put(v,k);for(const[k,v]of np)p.put(v,k)});
 for(const[k,v]of np)poser(k,v);for(const[k,v]of nd)docs.set(k,v);prevenir();return nd.filter(([k])=>!k.startsWith('profil/')).length};
return{url:id=>urls.get(id)||'',dump,load,save,use:async n=>await pret?({db,assets,downloads,mcp:{}})[n]:null};
})();
