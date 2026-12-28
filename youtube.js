// YouTube links stay in the per-device link library. Never hand video IDs to
// the audio downloader, Drive, cloud playlist sync, or artwork lookup.
function createYouTube76(){
 const panel=$('video76'),frame=$('videoFrame76'),bar=$('videoBar76'),status=$('videoStatus76');
 const offline=()=>disconnected||!navigator.onLine;
 const saved=id=>links.find(x=>x.video===id);
 const lists=x=>Array.isArray(x?.playlists)?x.playlists:[];
 // Old entries were explicitly saved via "YouTube 收藏".
 const favorite=x=>!!x&&x.favorite!==false;
 const keyFor=p=>p===personal?'mine':p.id;
 const inList=(x,p)=>lists(x).includes(keyFor(p));
 const fallbackTitle=id=>'YouTube · '+id;
 const heading=x=>x.title||fallbackTitle(x.video);
 const unnamed=x=>!x.title||x.title===fallbackTitle(x.video);
 let session=null,apiPromise=null,lookup=null;

 function videos(type,p,term=$('search').value){
  if(!['mine','mix','fav','youtube'].includes(type)||type==='mix'&&!p)return [];
  return links.filter(x=>(type==='fav'||type==='youtube'?favorite(x):inList(x,p))&&
   matches({entered:x,name:x.title+' '+(x.artist||'')+' YouTube'},term,$('field').value))
 }
 function update(x,changes,oldId=x.video){
  const old=saved(oldId),prev=saved(x.video);
  const item={video:x.video,title:heading(x),artist:x.artist||'',favorite:favorite(prev),
   playlists:[...new Set([...lists(old),...lists(prev)])],...changes};
  const rows=links.filter(z=>z.video!==x.video&&z.video!==oldId);
  if(item.favorite||item.playlists.length){
   const index=links.findIndex(z=>z.video===oldId);
   rows.splice(Math.max(0,index),0,item)
  }
  if(!saveLinks(rows))return false;
  if(session?.item.video===item.video){session.item=item;renderBar()}
  draw();return true
 }
 function forgetList(p){
  if(!links.some(x=>inList(x,p)))return;
  const rows=links.map(x=>inList(x,p)?{...x,playlists:lists(x).filter(k=>k!==keyFor(p))}:x);
  saveLinks(rows.filter(x=>favorite(x)||lists(x).length))
 }
 function toggleFavorite(x){
  const next=!favorite(saved(x.video));
  if(update(x,{favorite:next}))confirmAdd67(next?'已加入收藏':'已取消收藏')
 }
 function heart(x){
  const on=favorite(saved(x.video)),b=btn('',()=>toggleFavorite(x),'videoHeart76');
  b.append(favoriteIcon69.cloneNode(true));
  b.setAttribute('aria-label',(on?'取消收藏 ':'收藏 ')+heading(x));
  b.setAttribute('aria-pressed',String(on));return b
 }
 function setMembership(x,p,add){
  const ids=new Set(lists(saved(x.video)));
  if(add)ids.add(keyFor(p));else ids.delete(keyFor(p));
  if(update(x,{playlists:[...ids]})){
   closeSheet();confirmAdd67((add?'已加入「':'已移出「')+p.name+'」')
  }
 }
 function membershipButton(x,p){
  const on=inList(saved(x.video),p);
  const b=btn((on?'✓ ':'＋ ')+p.name,()=>setMembership(x,p,!on));
  b.setAttribute('aria-pressed',String(on));return b
 }
 function pickList(x){
  const box=sheet('加入歌單');
  for(const p of [personal,...mixes])box.append(membershipButton(x,p));
  box.append(btn('＋ 新增播放清單',()=>nameForm(null,null,[],p=>setMembership(x,p,true)),'blue'));
  box.append(el('small','再點已勾選的歌單即可移除。YouTube 連結只儲存在這台裝置。'))
 }
 function thumbnail(id){
  const img=el('img',null,'videoThumb76');img.alt='';img.loading='lazy';
  if(!offline()){
   img.referrerPolicy='no-referrer';
   img.onerror=()=>img.replaceWith(el('span','▶','videoThumb76'));
   img.src='https://i.ytimg.com/vi/'+id+'/mqdefault.jpg'
  }else return el('span','▶','videoThumb76');
  return img
 }
 function external(x){
  const link=ext('YouTube ↗',watchURL(x.video),'videoExternal76');
  link.setAttribute('aria-label','在 YouTube 開啟 '+heading(x));
  return link
 }
 function row(x,group){
  const active=session?.item.video===x.video;
  const item=el('div',null,'row videoRow76'+(active?' active':''));
  const play=btn('',()=>open(x,group,stableView(view())),'videoTarget76');
  play.append(thumbnail(x.video),info(heading(x),offline()?'YouTube · 需要網路':['YouTube',x.artist].filter(Boolean).join(' · ')));
  play.setAttribute('aria-label','播放 YouTube '+heading(x));
  if(active)play.setAttribute('aria-current','true');
  const more=more67(heading(x),()=>optionsFor(x));
  item.append(play,heart(x),more);return item
 }
 function optionsFor(x){
  const box=sheet(heading(x)),p=mode==='mine'?personal:selected();
  box.append(btn('加入歌單',()=>pickList(x)),btn('編輯歌名',()=>rename(x)),external(x));
  if(p&&inList(x,p))box.append(btn('從「'+p.name+'」移除',()=>setMembership(x,p,false),'danger'))
 }
 function rename(x){
  const box=sheet('編輯歌名'),form=el('form'),input=el('input');
  input.value=heading(x);input.maxLength=140;input.required=true;input.setAttribute('aria-label','歌名');
  form.append(input,el('button','儲存','blue'));box.append(form);
  form.onsubmit=e=>{
   e.preventDefault();const title=input.value.trim();
   if(title&&update(x,{title}))closeSheet()
  };input.focus();input.select()
 }
 function paste(target){
  const box=sheet('播放 YouTube'),form=el('form',null,'paste76'),input=el('input');
  input.type='text';input.inputMode='url';input.autocomplete='off';input.spellcheck=false;
  input.maxLength=2048;input.placeholder='貼上 YouTube 影片網址';input.setAttribute('aria-label',input.placeholder);
  const result=el('div',null,'videoResult76'),feedback=el('small'),actions=el('div',null,'videoActions76');
  feedback.setAttribute('role','status');
  const submit=el('button','播放','blue');submit.type='submit';
  form.append(input,result,actions,feedback);box.append(form);
  let track=null;
  function render(){
   const valid=!!track;
   result.replaceChildren();actions.replaceChildren(submit);
   submit.disabled=!valid||offline();result.hidden=!valid;
   if(!valid){
    feedback.textContent=offline()?'YouTube 需要網路連線。':input.value.trim()?'請貼上單支 YouTube 影片的完整網址。':'使用 YouTube 播放器，切到背景時會暫停。';return
   }
   result.append(thumbnail(track.video),info(heading(track),track.artist||'YouTube'));
   const add=target?membershipButton(track,target):btn('加入歌單',()=>pickList(track));
   if(target)add.textContent=inList(saved(track.video),target)?'已加入':'加入歌單';
   if(target&&inList(saved(track.video),target))add.disabled=true;
   const fav=heart(track);
   fav.onclick=()=>{toggleFavorite(track);render()};
   add.type=fav.type='button';actions.append(add,fav);
   feedback.textContent=offline()?'目前離線，連線後即可播放。':'連結只存於此裝置，切到背景時會暫停。'
  }
  input.oninput=()=>{
   lookup?.abort();
   const id=videoID(input.value);
   track=id?{...(saved(id)||{video:id,title:'',artist:''})}:null;
   render();
   if(!id||!unnamed(track)||offline())return;
   // Send only the canonical video URL, without share parameters.
   const request=lookup=new AbortController(),item=track;
   const timeout=setTimeout(()=>request.abort(),5000);
   fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(watchURL(id)),
    {signal:request.signal,credentials:'omit',referrerPolicy:'no-referrer'})
    .then(r=>r.ok?r.json():null).then(data=>{
     if(request.signal.aborted||typeof data?.title!=='string'||!data.title.trim())return;
     setTitle(item,data.title,data.author_name);
     if(form.isConnected&&track===item)render()
    }).catch(()=>{}).finally(()=>clearTimeout(timeout))
  };
  form.onsubmit=e=>{e.preventDefault();if(track&&!offline())open(track)};
  render();input.focus()
 }
 function setTitle(x,title,artist){
  const stored=saved(x.video);
  if(stored&&!unnamed(stored))return;
  x.title=title.trim().slice(0,140);
  x.artist=typeof artist==='string'?artist.trim().slice(0,80):'';
  if(stored)update(x,{title:x.title,artist:x.artist});
  else if(session?.item.video===x.video){session.item=x;renderBar()}
 }

 // Load the official player only after an explicit Play action. One script
 // promise serves rapid selections. Only the current session may handle events.
 function loadAPI(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(apiPromise)return apiPromise;
  apiPromise=new Promise((resolve,reject)=>{
   const script=el('script'),timer=setTimeout(failed,12000);
   function failed(){
    clearTimeout(timer);script.remove();apiPromise=null;
    reject(Error('YouTube API unavailable'))
   }
   window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve(window.YT)};
   script.src='https://www.youtube.com/iframe_api';script.onerror=failed;
   script.referrerPolicy='strict-origin-when-cross-origin';document.head.append(script)
  });
  return apiPromise
 }
 function visible(){
  if(!session||document.hidden||offline()||document.querySelector('dialog[open]'))return false;
  const r=frame.getBoundingClientRect();
  return r.width>=200&&r.height>=200&&Math.min(innerHeight,r.bottom)-Math.max(r.top,0)>r.height/2
 }
 function pause(forDialog=false){
  if(!session)return;
  session.resumeDialog=forDialog===true&&session.player?.getPlayerState?.()===1;
  session.playOnReady=false;
  session.player?.pauseVideo?.()
 }
 $('sheet').addEventListener('close',()=>{
  if(!session?.resumeDialog)return;
  session.resumeDialog=false;
  if(visible())session.player?.playVideo?.()
 });
 function stop(){
  if(!session)return;
  const old=session;session=null;clearTimeout(old.timer);
  old.player?.destroy?.();frame.replaceChildren();bar.replaceChildren();
  panel.hidden=true;status.hidden=true;document.body.classList.remove('watching76');
  document.querySelectorAll('.videoRow76.active').forEach(r=>r.classList.remove('active'))
 }
 function silenceAudio(){
  resetSkip();resume38=null;clearStall58();a.pause();stop44();
  if(busy||activeStream&&!activeStream.played){
   ++seq;warmId++;cancel38(null);busy=false;releaseSource();a.removeAttribute('src');a.load()
  }
 }
 function message(text){
  status.textContent=text;status.hidden=!text
 }
 function failure(s,text){
  if(session!==s)return;
  clearTimeout(s.timer);s.playOnReady=false;
  s.player?.destroy?.();s.player=null;frame.replaceChildren();frame.hidden=true;
  message(text);status.append(btn('重試',()=>open(s.item,s.group,s.source)))
 }
 function renderBar(){
  const {item,group,source}=session,index=group.findIndex(x=>x.video===item.video);
  const title=el('div',null,'videoName76');
  title.append(el('b',heading(item)),external(item));
  const close=btn('×',stop,'videoClose76');close.setAttribute('aria-label','關閉 YouTube 播放器');
  const add=btn('＋ 歌單',()=>pickList(item),'videoAdd76');add.setAttribute('aria-label','加入歌單');
  bar.replaceChildren(title);
  if(group.length>1){
   for(const d of [-1,1]){
    const jump=btn(d===1?'›':'‹',()=>open(group[(index+d+group.length)%group.length],group,source),'videoJump76');
    jump.setAttribute('aria-label',d===1?'下一部影片':'上一部影片');bar.append(jump)
   }
  }
  bar.append(heart(item),add,close)
 }
 function next(s){
  if(!visible())return;
  const i=s.group.findIndex(x=>x.video===s.item.video);
  if(i>=0&&i+1<s.group.length)return open(s.group[i+1],s.group,s.source);
  // Visible lists put video rows first. Continue with the original audio
  // queue only for a list started here, never for a standalone pasted URL.
  const first=s.source&&tracks(s.source)[0];
  if(first){stop();playingView=s.source;choose(first)}
 }
 async function open(item,group=[item],source=null){
  if(offline()){confirmAdd67('YouTube 需要網路連線');return}
  if($('sheet').open)closeSheet();
  stop();silenceAudio();
  const s=session={item:saved(item.video)||item,group,source,playOnReady:true};
  document.body.classList.add('watching76');frame.hidden=panel.hidden=false;
  renderBar();message('正在載入 YouTube…');draw();
  panel.scrollIntoView({block:'start',behavior:'instant'});
  try{
   const api=await loadAPI();
   if(session!==s)return;
   const mount=el('div');frame.replaceChildren(mount);
   s.timer=setTimeout(()=>failure(s,'載入逾時，請檢查連線或到 YouTube 開啟。'),16000);
   s.player=new api.Player(mount,{
    width:'100%',height:'100%',videoId:item.video,
    playerVars:{origin:location.origin,playsinline:1,controls:1},
    events:{
     onReady(e){
      if(session!==s)return;
      clearTimeout(s.timer);message('');
      if(s.playOnReady&&visible())e.target.playVideo()
     },
     onAutoplayBlocked(){if(session===s)message('請點影片上的播放鍵。')},
     onStateChange(e){
      if(session!==s)return;
      if(e.data===1){
       if(!visible()){pause();return}
       a.pause();message('');
       const meta=e.target.getVideoData?.();
       const current=videoID(e.target.getVideoUrl?.()||'');
       if(current&&current!==s.item.video){
        s.item=saved(current)||{video:current};s.group=[s.item];s.source=null;
        renderBar();draw()
       }
       if(meta?.title&&unnamed(s.item))setTitle(s.item,meta.title,meta.author)
      }else if(e.data===0)next(s)
     },
     onError(e){
      const reason=[101,150].includes(e.data)?'這部影片不允許嵌入，請到 YouTube 開啟。':
       e.data===100?'影片已移除或設為私人。':'目前無法播放，請到 YouTube 開啟。';
      failure(s,reason)
     }
    }
   })
  }catch{failure(s,'無法載入播放器，請檢查網路或到 YouTube 開啟。')}
 }
 $('launch76').onclick=()=>paste();
 a.addEventListener('play',()=>{if(!a.paused)stop()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 window.addEventListener('pagehide',pause);
 window.addEventListener('offline',()=>{if(session)failure(session,'連線中斷，YouTube 影片需要網路。');if(links.length)draw()});
 window.addEventListener('online',()=>{if(links.length)draw()});
 new IntersectionObserver(([e])=>{if(session&&e.intersectionRatio<.5&&!visible())pause()},{threshold:[0,.5]}).observe(frame);
 function count(p){return p.ids.length+links.filter(x=>inList(x,p)).length}
 function canPlay(group,items){return !!items.length||(!offline()&&!!group.length)}
 function playList(group,items){
  if(!offline()&&group.length)return open(group[0],group,stableView(view()));
  if(items.length)startTrack(pickFirst(items))
 }
 return {videos,canPlay,count,playList,update,forgetList,favorite,row,open,paste,pause,stop}
}
