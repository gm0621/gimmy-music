const prefix='gimmy-music-shell-', build=85, version=prefix+'v'+build;
const root=new URL('./',self.location.href).href;
const mascots=['rice','cat','goose','star'];
const entries=mascots.map(id=>root+id+'.html');
const iconFiles=['apple-touch-icon.png','gimmy-192.png','gimmy-512.png','gimmy-maskable-512.png'];
importScripts('./levels.js');
const files=['index.html','artwork.js','levels.js',...mascots.flatMap(id=>[
 (id==='rice'?'manifest':id)+'.webmanifest',
 ...iconFiles.map(file=>id==='rice'?file:'icons/'+id+'/'+file)
])].map(f=>root+f);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(files.map(url=>new Request(url,{cache:'reload'})));
 const page=await cache.match(files[0]);
 if(!page||!(await page.text()).includes('<meta name="gm-build" content="'+build+'">')){
   await caches.delete(version);throw Error('Release not ready')
 }
 await self.skipWaiting();
})()));
const introTasks=new Map();
self.addEventListener('message',e=>{
 if(e.data?.cancelIntro&&e.source?.id)introTasks.get(e.source.id+':'+e.data.cancelIntro)?.abort();
 if(e.data?.cancel38&&e.source?.id){
  const j=jobs.get(e.data.key);
  if(j&&!j.done&&j.owners?.get(e.source.id)===e.data.cancel38){
   j.owners.delete(e.source.id);
   if(!j.owners.size){
    jobs.delete(j.jobKey);j.failed=true;j.controller.abort();
    for(const fn of [...j.readers])fn()
   }
  }
 }
 if(e.data==='gm-version')e.ports[0]?.postMessage({build,notes:'修正讀取失敗後的待播順序、切換歌單時的續播來源和背景聆聽統計，改善連線切換與音量穩定性。'})
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const n of await caches.keys())if(n.startsWith(prefix)&&n!==version)await caches.delete(n);
 await caches.delete('gimmy-leads-v1');await self.clients.claim();
})()));

// Decode the existing Drive relay's JSON envelope as it arrives. Share one
// transfer between the cache reader, the audio element and Safari range probes.
const relay='https://script.google.com/macros/s/AKfycbydvyyhNs09voWFbyqJl5piJsbRTyiaiyoTjbYo4Tu72KQKwxXMAIwOL8WQcynUppW9/exec', jobs=new Map(), maxSong=16*1024*1024;
function pruneJobs(){
 let used=0;
 for(const [key,j] of [...jobs].reverse()){
  if(!j.done)continue;
  used+=j.size;
  if(used>40*1024*1024||Date.now()-j.last>600000)jobs.delete(key)
 }
}
function unpack(text){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
 const raw=atob(text),out=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out
}
const leadCache='gimmy-leads-v2',leadLimit=1572864;
async function seed(j){
 try{
  const store=await caches.open(leadCache),res=await store.match(root+'__lead/'+encodeURIComponent(j.key));
  if(!res||j.done||j.failed||j.fill)return;
  const head=new Uint8Array(await res.arrayBuffer());
  if(j.fill||j.failed||head.length!==Math.min(leadLimit,j.size-1))return;
  j.buf.set(head);j.fill=head.length;j.seeded=head.length;
  for(const fn of [...j.readers])fn()
 }catch{}
}
async function receive(j){
 let received=0;const began38=Date.now();
 const abort=j.controller||new AbortController(),timer=setTimeout(()=>abort.abort(),120000);
 try{
  const u=new URL(relay);u.searchParams.set('api','song');u.searchParams.set('id',j.id);
  const r=await fetch(u,{credentials:'omit',cache:'no-store',signal:abort.signal});
  if(!r.ok||!r.body)throw Error('relay');
  const reader=r.body.getReader(),decoder=new TextDecoder();
  let pending='',started=false,ended=false;
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   j.net52=(j.net52||0)+value.length;pending+=decoder.decode(value,{stream:true});
   if(!started){
    const m=/"data"\s*:\s*"/.exec(pending);
    if(!m){if(pending.length>4096)throw Error('header');continue}
    const head=JSON.parse(pending.slice(0,m.index)+'"data":""}');
    if(head.rev!==j.rev)throw Error('revision');
    pending=pending.slice(m.index+m[0].length);started=true
   }
   if(ended)continue;
   const stop=pending.indexOf('"');
   const n=stop<0?pending.length-pending.length%4:stop;
   if(n){
    const chunk=unpack(pending.slice(0,n));
    if(received+chunk.length>j.size)throw Error('size');
    if(j.intro){
     const left=j.buf.length-received;
     j.buf.set(chunk.subarray(0,left),received);received+=Math.min(left,chunk.length);
     if(received===j.buf.length){j.done=true;abort.abort();return}
     pending=pending.slice(n);
     if(stop>=0)throw Error('short');
     continue
    }
    if(!received)sample38(j,Date.now()-began38,true);
    if(received<j.seeded){
     const n=Math.min(chunk.length,j.seeded-received);
     for(let i=0;i<n;i++)if(chunk[i]!==j.buf[received+i])throw Error('changed');
    }
    j.buf.set(chunk,received);received+=chunk.length;
    if(received>j.fill){j.fill=received;for(const fn of [...j.readers])fn()}
   }
   pending=pending.slice(n);
   if(stop>=0)ended=true
  }
  if(!ended||received!==j.size||!/^"\s*}\s*$/.test(pending))throw Error('incomplete');
  j.done=true;j.last=Date.now();pruneJobs()
 }catch(err){
  abort.abort();if(j.failed)return;if(!j.intro)jobs.delete(j.jobKey||j.key);j.failed=true;
  if(j.seeded&&!j.probe)try{await (await caches.open(leadCache)).delete(root+'__lead/'+encodeURIComponent(j.key))}catch{}
 }finally{
  clearTimeout(timer);for(const fn of [...j.readers])fn()
 }
}
let retryAt34=0,slow38=0,relay38=0;
function sample38(j,ms,relay){
 if(j.probe||j.intro||j.failed)return;
 if(relay)relay38=relay38 ? .7*relay38+.3*ms:ms;
 else slow38=ms>3000&&(!relay38||ms>relay38*1.25)?slow38+1:0;
 if(slow38>=2&&relay38&&relay38<3000){retryAt34=Date.now()+45000;slow38=0}
}
function enabled33(){return Date.now()>=retryAt34}
// Serve validated byte ranges directly, preserving the same reader on fallback.
function route33(j,route){
 if(j.intro)return;
 j.route=route;
 self.clients.matchAll({type:'window'}).then(list=>{
  for(const client of list)if(client.url?.startsWith(root))client.postMessage({type:'gm-route',key:j.key,route})
 }).catch(()=>{})
}
async function seek33(j,start,end,fallback,signal){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),3800);
 signal.addEventListener('abort',()=>ctl.abort(),{once:true});
 try{
  const r=await range33(j,start,end,ctl);
  if(j.fill>start){ctl.abort();return fallback()}
  return new Response(r.body,{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+j.size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes','Cache-Control':'no-store'}})
 }catch{return fallback()}finally{clearTimeout(timer)}
}
const cooldown33=new Map();
async function range33(j,start,end,controller){
 const u=new URL('https://gimmy-music-stream.jqnets.workers.dev/audio/'+encodeURIComponent(j.id));
 u.searchParams.set('rev',j.rev);u.searchParams.set('size',j.size);
 const headers={Range:'bytes='+start+'-'+end};
 let r;
 try{r=j.probe==='relay34'?new Response(null,{status:503}):await fetch(u,{headers,credentials:'omit',cache:'no-store',signal:controller.signal,redirect:'error'})}
 catch(e){if(!controller.signal.aborted)retryAt34=Date.now()+60000;throw e}
 if(!j.probe&&(r.status===429||r.status>=500))retryAt34=Date.now()+120000;
 if(r.status===403||r.status===404||r.status===409)cooldown33.set(j.id,Date.now()+300000);
 const range=r.headers.get('Content-Range');
 const date=Date.parse(r.headers.get('Last-Modified'));
 if(r.status!==206||!r.body||range!=='bytes '+start+'-'+end+'/'+j.size||
    Number.isFinite(date)&&Math.floor(date/1000)!==Math.floor(j.rev/1000)||
    Number(r.headers.get('Content-Length')||end-start+1)!==end-start+1||
    /text\/|json|html/i.test(r.headers.get('Content-Type')||'')){
  controller.abort();throw Error('range');
 }
 return r;
}
async function transfer33(j){
 const outer=j.controller?.signal;
 if(outer?.aborted)return;
 if(!j.probe&&!enabled33(j)||(cooldown33.get(j.id)||0)>Date.now()){route33(j,'relay');return receive(j)}
 const ctl=new AbortController(),abort=()=>ctl.abort();
 let timer=setTimeout(abort,6500);
 outer?.addEventListener('abort',abort,{once:true});
 try{
  const began38=Date.now(),offset=j.fill||0,limit=j.buf.length;
  const r=await range33(j,offset,limit-1,ctl);
  route33(j,'drive');const reader=r.body.getReader();
  let pos=offset;
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   clearTimeout(timer);timer=setTimeout(abort,10000);
   if(pos===offset)sample38(j,Date.now()-began38,false);
   if(pos+value.length>limit)throw Error('size');
   j.net52=(j.net52||0)+value.length;j.buf.set(value,pos);pos+=value.length;
   if(!j.intro){j.fill=pos;for(const fn of [...j.readers])fn()}
  }
  if(pos!==limit)throw Error('short');
  j.done=true;j.last=Date.now();
  if(!j.intro){pruneJobs();for(const fn of [...j.readers])fn()}
 }catch{
  ctl.abort();
  if(outer?.aborted)return;
  if(!j.probe&&!j.intro&&++slow38>=2){retryAt34=Date.now()+60000;slow38=0}
  route33(j,'fallback');if(!j.intro)j.seeded=j.fill;
  return receive(j);
 }finally{clearTimeout(timer);outer?.removeEventListener('abort',abort)}
}

async function media(e,u){
 const id=u.searchParams.get('id'),size=Number(u.searchParams.get('size')),rev=Number(u.searchParams.get('rev'));
 if(!/^[a-zA-Z0-9_-]{10,200}$/.test(id||'')||!Number.isSafeInteger(size)||size<=0||size>maxSong||!Number.isSafeInteger(rev)||rev<=0)return new Response(null,{status:400});
 const range=e.request.headers.get('Range');
 let start=0,end=size-1;
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/i.exec(range);
  if(m&&m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]))}
  else if(m&&m[2])start=Math.max(0,size-Number(m[2]));
  else start=size;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
 }
 const headers={'Accept-Ranges':'bytes','Content-Type':'audio/mpeg','Content-Length':String(end-start+1),'Cache-Control':'no-store','X-Gimmy-Stream':'1'};
 if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 const options={headers,status:range?206:200};
 if(e.request.method==='HEAD')return new Response(null,options);
 // Only the player's URL requests leveling. The cache reader, download,
 // seed and shared job always receive the unmodified Drive bytes.
 const level=gmLevel81.range(size,Number(u.searchParams.get('level81')),start,end);
 if(level){start=level.from;end=level.to}
 const key=id+'@'+rev+'-'+size;
 const probe=u.searchParams.get('probe');
 const test=probe==='worker34'||probe==='relay34';
 const jobKey=test?key+':'+probe:key;
 if(u.searchParams.get('intro')==='1'){
  if(size<65536)return new Response(null,{status:400});
  const intro={client52:e.clientId,id,rev,size,key,intro:true,buf:new Uint8Array(Math.min(leadLimit,size-1)),readers:new Set()};
  const task=u.searchParams.get('task'),token=e.clientId+':'+task;
  if(task&&e.clientId){intro.controller=new AbortController();introTasks.set(token,intro.controller)}
  return transfer33(intro).finally(()=>{report52(intro);if(task)introTasks.delete(token)}).then(()=>intro.done?new Response(intro.buf,{headers:{'X-Gimmy-Intro':'1','Cache-Control':'no-store'}}):new Response(null,{status:502}))
 }
 pruneJobs();
 let j=jobs.get(jobKey);
 if(!j){
  if([...jobs.values()].filter(x=>!x.done).length>=4)return new Response(null,{status:503});
  j={client52:e.clientId,key,jobKey,owners:new Map(),controller:new AbortController(),probe,id,rev,size,buf:new Uint8Array(size),fill:0,readers:new Set()};
  jobs.set(jobKey,j);j.task=(test?Promise.resolve():seed(j)).then(()=>transfer33(j)).finally(()=>report52(j))
 }else{jobs.delete(jobKey);jobs.set(jobKey,j);if(j.route)route33(j,j.route)}
 const owner=e.clientId||'anonymous';
 if(!j.owners.has(owner)||u.searchParams.has('task38'))j.owners.set(owner,u.searchParams.get('task38'));
 j.last=Date.now();e.waitUntil(j.task);
 const following=()=>{let cursor=start,pump;
 return new Response(new ReadableStream({
  start(c){
   pump=()=>{
    if(j.failed){j.readers.delete(pump);c.error(Error('relay'));return}
    const limit=Math.min(end+1,j.done?j.fill:Math.min(j.fill,size-1));
    if(cursor<limit){c.enqueue(j.buf.slice(cursor,limit));cursor=limit}
    if(cursor>end){j.readers.delete(pump);c.close()}
   };
   j.readers.add(pump);pump()
  },
  cancel(){j.readers.delete(pump)}
 }),options)};
 const response=enabled33()&&range&&start>j.fill+262144&&!j.done&&j.route==='drive'
  ?await seek33(j,start,end,following,e.request.signal):following();
 if(level)return new Response(response.body.pipeThrough(level.transform),options);
 return response
}

self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url), path=u.origin+u.pathname;
 if(path===root+'__audio.mp3'&&['GET','HEAD'].includes(e.request.method)){e.respondWith(media(e,u));return}
 if(e.request.method!=='GET'||!path.startsWith(root))return;
 const main=path===root||path===files[0]||entries.includes(path);
 if(!main&&!files.includes(path))return;
 e.respondWith((async()=>{
   const cache=await caches.open(version);
   const cached=await cache.match(main?files[0]:path);
   if(cached)return cached;
   if(u.searchParams.has('offline'))return Response.error();
   return fetch(e.request);
 })());
});
function report52(j){const bytes=j.net52||0;j.net52=0;if(!j.probe&&bytes&&j.client52&&self.clients.get)self.clients.get(j.client52).then(c=>c?.postMessage({type:'bytes52',bytes})).catch(()=>{})}
