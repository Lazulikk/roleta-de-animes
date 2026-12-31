
window.createClubDeck=function({$,esc,html,ico,D,who,post,request,sync,login,admin,focus,toast,parado,discoBate}){
 const colors={S:'#ff8588',A:'#ffb376',B:'#ffe27b',C:'#93e9a7',D:'#8dcfff',F:'#c7a1ff'}
 const ranks=Object.keys(colors),songs=[]
 for(const type of ['op','ed'])for(const a of ANIMES)for(const [i,m] of a[type].entries()){
  if(!m.id)continue // Only tracks with local audio belong in the player.
  songs.push({...m,anime:a,type,code:type.toUpperCase()+(i+1),cover:'img/p_'+a.k+(a.extra?'.jpg':'.webp')})
 }
 const byId=id=>songs.find(m=>m.id===id)

 const key='club.song'
 let track=byId(new URL(location.href).searchParams.get('faixa'))||byId(sessionStorage.getItem(key))||byId('oddtaxiop1')||songs[0]
 let member='',src='',uploading=false,pick=null
 const typeKey='club.tierType'
 let tierType=new URL(location.href).searchParams.has('faixa')?track.type:sessionStorage.getItem(typeKey)||track.type
 if(!['op','ed'].includes(tierType))tierType=track.type
 let compact=localStorage.getItem('club.compact')==='1', drag=null, editing=null, editRank=''
 const pending=[],undo={op:[],ed:[]},queries={op:'',ed:''}
 const viewer=()=>member||who()
 const record=(m,uid=viewer())=>D.tiers.get(m.id+'~'+uid)
 const grade=m=>{
  for(let i=pending.length-1;i>=0;i--){
   const change=pending[i]
   if(change.uid===viewer()&&change.m===m)return change.rank
  }
  return record(m)?.rank||''
 }
 function ordered(type,rank,uid=viewer(),changes=pending){
  const order=m=>record(m,uid)?.position??Number.MAX_SAFE_INTEGER
  const list=songs.filter(m=>m.type===type&&record(m,uid)?.rank===rank).sort((a,b)=>order(a)-order(b))
  for(const edit of changes){
   if(edit.uid!==uid||edit.m.type!==type)continue
   const old=list.indexOf(edit.m)
   if(old>=0)list.splice(old,1)
   if(edit.rank===rank){
    const target=list.findIndex(m=>m.id===edit.before)
    list.splice(target<0?list.length:target,0,edit.m)
   }
  }
  return list
 }
 const themes=()=>songs.filter(m=>m.type===track.type)
 const available=m=>D.audio.get(m.id)?.rev
 const short=t=>t.replace(/\s*[（(][^()（）]*[)）]\s*$/u,'')||t
 const title=m=>short(m.t)
 const listName=()=>member?D.people.get(member)?.nick:'Minha lista'
 const band=r=>`style="--band:${colors[r]}"`
 const meta=m=>`${m.anime.t} · ${m.code} · ${m.t}`
 const editable=()=>!!who()&&!member
 const area=$('tierBoard'),editor=$('tierEdit')
 const typeSwitch=(active,action)=>['op','ed'].map(t=>`<button data-act="${action}" data-type="${t}" aria-pressed="${active===t}"><b>${t.toUpperCase()}</b><span>${t==='op'?'Aberturas':'Encerramentos'}</span> <small>${songs.filter(x=>x.type===t).length}</small></button>`).join('')
 function tile(m,index){
  const placed=index!=null, current=m===track, playing=current&&isPlaying()
  const label=esc(meta(m)),action=editable()?'editTier':'song'
  const grip=editable()?'<span class="tileGrip" aria-hidden="true"></span>':''
  return `<div class="songTile${placed?' tileMini':''}" data-id="${m.id}" data-ch="${m.id}" ${current?'aria-current="true"':''}>
   <button type="button" class="tileMain" data-act="${action}" data-id="${m.id}" aria-label="${editable()?'Organizar':'Ouvir'} ${label}${placed?', posição '+(index+1):''}" title="${label}">
    ${grip}<span class="tileArt"><img src="${m.cover}" draggable="false" alt=""><b>${m.code}</b>${placed?`<em>${index+1}</em>`:''}</span>
    <span class="tileNames"><strong>${esc(title(m))}</strong><small>${esc(m.anime.t)}</small></span>
   </button>
   <button class="tileListen" data-act="tierListen" data-id="${m.id}" aria-label="${playing?'Pausar':'Ouvir'} ${label}" title="${playing?'Pausar':'Ouvir'}">${ico(playing?'pausa':'toca')}</button>
  </div>`
 }
 function switchBoard(type){
  if(!['op','ed'].includes(type))return
  cancelDrag()
  if(tierType!==type)$('orderStatus').textContent=''
  tierType=type
  sessionStorage.setItem(typeKey,type)
  $('trackSearch').value=queries[type]
  $('songQueue').scrollTop=0
  board()
 }
 function board(){
  if(drag?.active)return
  const members=[...D.people].filter(([id])=>id!==who()).sort((a,b)=>a[1].nick.localeCompare(b[1].nick))
  if(member&&(!D.people.has(member)||member===who()))member=''
  const options=`<option value="">${who()?'Minha lista':'Minha lista · entrar'}</option>`+members.map(([id,p])=>`<option value="${esc(id)}">${esc(p.nick)}</option>`).join('')
  const select=$('tierMember')
  if(select._options!==options){select.innerHTML=options;select._options=options}
  select.value=member
  const all=songs.filter(m=>m.type===tierType),todo=all.filter(m=>!grade(m))
  area.classList.toggle('compact',compact)
  area.classList.toggle('editable',editable())
  $('tierCompact').setAttribute('aria-pressed',String(compact))
  $('tierUndo').disabled=!editable()||!undo[tierType].length
  $('tierUndo').hidden=!editable()
  if(pending.length)$('orderStatus').setAttribute('aria-busy','true');else $('orderStatus').removeAttribute('aria-busy')
  $('tierTitle').textContent=member?'Lista de '+listName():'Tier list'
  $('tierProgress').textContent=`${all.length-todo.length} de ${all.length} ${tierType==='op'?'aberturas':'encerramentos'} na lista`
  $('tierMeter').style.width=(100*(all.length-todo.length)/(all.length||1))+'%'
  html('tierTypes',typeSwitch(tierType,'tierType'))
  html('tierTip',member?'Você está vendo a lista de '+esc(listName())+'. <button data-act="myTier">Ver minha lista</button>':who()?
   'Arraste pela alça ou toque na capa para escolher o tier e a posição. <span>Use Alt + ← ou → para reordenar.</span>':
   '<button data-act="myTier">Entre para organizar sua lista</button> ou escolha uma pessoa para ver a dela.')
  html('tierGrid',ranks.map(r=>{
   const arr=ordered(tierType,r)
   return `<div class="tierRow" data-ch="${r}" data-rank="${r}" ${band(r)} role="group" aria-label="Tier ${r}, ${arr.length} faixas"><strong>${r}<small>${arr.length}</small></strong><div class="tierLane">${arr.map(tile).join('')||`<span class="emptyRank">${editable()?'Solte aqui':'Sem faixas'}</span>`}</div></div>`
  }).join(''))
  const q=$('trackSearch').value.toLocaleLowerCase().trim()
  const visible=todo.filter(m=>`${m.anime.t} ${m.t} ${m.a} ${m.code}`.toLocaleLowerCase().includes(q))
  $('pendingTitle').textContent='Sem nota · '+todo.length
  html('songQueue',visible.map(m=>tile(m)).join('')||`<p>${todo.length?'Nenhuma faixa corresponde à busca.':'Todas as faixas foram classificadas.'}</p>`)
 }

 const audioUrl=m=>available(m)?`/api/music?id=${m.id}&v=${available(m)}`:'/records/'+m.id+'.mp3'
 const canWatch=m=>!m.id.startsWith('dxd')
 const clip=$('songClip'),audio=$('songAudio')
 let player=audio,watch=false
 const isPlaying=()=>!!src&&!player.paused
 function syncPlayer(){
  const video=watch&&canWatch(track)
  const next=video?'/api/clip?id='+track.id:audioUrl(track)
  if(src!==next){
   const previous=player
   previous.pause()
   previous.removeAttribute('src')
   previous.load()
   src=next
   player=video?clip:audio
   player.volume=previous.volume
   player.muted=previous.muted
   player.src=next
   player.load()
  }
  clip.hidden=!video
  audio.hidden=video
  $('vinylStage').hidden=video
  $('songState').hidden=!video
  $('songState').textContent=`Clipe ${themes().indexOf(track)+1} de ${themes().length}`
  $('toggleClip').hidden=!canWatch(track)
  $('toggleClip').setAttribute('aria-pressed',String(video))
  $('toggleClip').textContent=video?'Voltar ao disco':'Assistir ao clipe'
  $('disco').disabled=false
  $('disco').setAttribute('aria-label',(isPlaying()?'Pausar ':'Tocar ')+title(track))
  $('disco').classList.toggle('isPlaying',isPlaying()&&!parado&&!video)
 }
 function changeMode(){
  const position=player.currentTime, resume=isPlaying()
  watch=player!==clip
  syncPlayer()
  if(position>0&&!available(track))player.currentTime=position
  if(resume||watch&&position===0)play()
 }

 function render(){
  board()
  const m=track,rank=grade(m),a=m.anime
  clip.setAttribute('aria-label','Clipe de '+meta(m))
  audio.setAttribute('aria-label','Ouvir '+meta(m))
  html('songTypes',typeSwitch(m.type,'songType'))
  html('disco',`<img alt="" src="${m.cover}">`)
  html('trilhaC',`<p class="songKicker"><b>${m.code}</b><button data-act="ficha" data-k="${a.k}">${esc(a.t)}</button></p><h3>${esc(title(m))}</h3><p class="singer">${esc(m.a)}</p>`)
  syncPlayer()
  const label=m.l.includes('open.spotify.com')?'Spotify':m.l.includes('youtube.com')?'YouTube':m.l.includes('anilist.co')?'AniList':'Créditos'
  html('songActions',`<button data-act="jumpRank">Ver tier list</button><button data-act="shareSong">Copiar link</button><a href="${esc(m.l)}" target="_blank" rel="noopener noreferrer">${label}${ico('fora')}</a>`+(admin()?`<button data-act="attachMP3" ${uploading?'disabled':''}>${src?'Trocar':'Enviar'} MP3</button>${available(m)?`<button data-act="deleteMP3" ${uploading?'disabled':''}>Restaurar original</button>`:''}`:''))
  const tools=member?`<button data-act="myTier">Ver minha lista</button>`:rank?`<button data-act="setTier" data-rank="">Tirar nota</button>`:''
  html('quickRank',`<div><b>${member?'Nota de '+esc(listName()):'Minha nota'}</b>${tools}</div><div class="gradeKeys" role="group" aria-label="Classificar ${esc(m.t)}">${ranks.map(r=>`<button ${band(r)} data-act="setTier" data-rank="${r}" aria-pressed="${rank===r}" ${member?'disabled':''}>${r}</button>`).join('')}</div>`)
 }
 function choose(m,scroll=false){
  if(!m)return
  if(scroll&&tierType!==m.type)switchBoard(m.type)
  track=m
  sessionStorage.setItem(key,m.id)
  if(new URL(location.href).searchParams.has('faixa'))history.replaceState(null,'','/?faixa='+m.id+location.hash)
  focus(m.anime.k);render()
  if(scroll)$('trilha').scrollIntoView({block:'start',behavior:parado?'instant':'smooth'})
 }
 function save(m,rank,before=null,restore=false){
  if(!who())return login()
  if(!m||member||(rank&&!ranks.includes(rank)))return
  const old=grade(m),list=old?ordered(m.type,old):[]
  const next=list[list.indexOf(m)+1]?.id||null
  if(old===rank&&(before===next||before===m.id))return
  if(!restore){
   undo[m.type].push({m,rank:old,before:next,uid:who()})
   if(undo[m.type].length>50)undo[m.type].shift()
  }
  pending.push({m,rank,before,uid:who()})
  const pos=rank?ordered(m.type,rank).indexOf(m)+1:0
  $('orderStatus').textContent=title(m)+(rank?' · '+rank+' · '+pos+'º lugar':' · Sem nota')
  render()
  if(pending.length===1)flush()
 }
 async function flush(){
  while(pending.length){
   const {m,rank,before,uid}=pending[0]
   try{
    if(who()!==uid)throw Error('Entre novamente para organizar sua lista.')
    await post('tiers/'+m.id+'~'+uid,rank?{rank,before}:null)
    // Keep the optimistic order during polling, even if a second move is queued.
    const list=rank?ordered(m.type,rank,uid,[pending[0]]):[]
    if(!rank)D.tiers.delete(m.id+'~'+uid)
    list.forEach((song,position)=>D.tiers.set(song.id+'~'+uid,{rank,position}))
    pending.shift()
   }catch(e){
    pending.length=0
    undo.op.length=undo.ed.length=0
    $('orderStatus').textContent='Não foi possível salvar a alteração.'
    toast(e.message)
   }
  }
  render()
  await sync()
 }
 function undoMove(){
  if(!editable())return
  const last=undo[tierType].pop()
  if(!last||last.uid!==who())return board()
  const anchor=byId(last.before)
  save(last.m,last.rank,anchor&&grade(anchor)===last.rank?anchor.id:null,true)
  board()
 }
 function editPosition(rank,before=null){
  editRank=rank
  html('editRanks',ranks.map(r=>`<button ${band(r)} data-act="tierRank" data-rank="${r}" aria-pressed="${r===rank}">${r}</button>`).join(''))
  const list=ordered(editing.type,rank).filter(m=>m!==editing)
  const select=$('editPosition')
  select.innerHTML=list.map((m,i)=>`<option value="${m.id}">${i+1}º · Antes de ${esc(title(m))} (${esc(m.anime.t)} · ${m.code})</option>`).join('')+`<option value="">${list.length+1}º · ${list.length?'Final da linha':'Primeira faixa'}</option>`
  select.value=list.some(t=>t.id===before)?before:''
  $('tierApply').textContent='Salvar no tier '+rank
 }
 function openEdit(m){
  if(!m||!editable())return
  editing=m
  const rank=grade(m),list=rank?ordered(m.type,rank):[]
  html('editSong',`<img src="${m.cover}" alt=""><div><small>${m.code} · ${esc(m.anime.t)}</small><h3 id="editTitle">${esc(title(m))}</h3><p>${esc(m.a)}</p></div>`)
  $('tierRemove').hidden=!rank
  editPosition(rank||'A',list[list.indexOf(m)+1]?.id)
  editor.showModal()
 }
 function applyEdit(remove=false){
  const m=editing,rank=remove?'':editRank,before=remove?null:$('editPosition').value||null
  editor.close()
  save(m,rank,before)
  focusTile(m)
 }
 function focusTile(m){
  const tile=area.querySelector('.songTile[data-id="'+m.id+'"] .tileMain')
  if(tile){tile.focus({preventScroll:true});tile.scrollIntoView({block:'nearest',behavior:'instant'})}
 }
 function listen(m){
  if(m===track&&isPlaying())return player.pause()
  if(m!==track)choose(m)
  play()
 }

 function play(){
  const active=player
  active.play().catch(e=>{if(e.name!=='AbortError'&&active===player&&!active.error)toast('Use o controle de reprodução para iniciar a faixa.')})
 }
 function skip(dir,auto=false){
  const all=themes(),i=all.indexOf(track),resume=auto||isPlaying()
  choose(all[(i+dir+all.length)%all.length])
  if(resume)play()
 }
 $('prevSong').innerHTML=ico('ant')
 $('nextSong').innerHTML=ico('prox')
 for(const el of [audio,clip]){
  el.addEventListener('ended',()=>{if(player===el)skip(1,true)})
  for(const event of ['play','pause'])el.addEventListener(event,()=>{if(player===el){syncPlayer();board()}})
  el.addEventListener('error',()=>{
   if(player!==el||!el.hasAttribute('src'))return
   if(player===clip){watch=false;syncPlayer();toast('Vídeo indisponível no momento. Voltando ao disco.');play()}
   else toast('Não foi possível carregar esta faixa.')
  })
 }
 $('trackSearch').oninput=e=>{queries[tierType]=e.target.value;board()}
 $('tierMember').onchange=e=>{cancelDrag();$('orderStatus').textContent='';member=e.target.value;render()}
 editor.querySelector('.editClose').innerHTML=ico('x')
 editor.addEventListener('close',()=>{if(!editor.open)editing=null})
 area.addEventListener('keydown',e=>{
  const tile=e.target.closest('.tileMini'),dir={ArrowLeft:-1,ArrowRight:1}[e.key]
  if(!editable()||!tile||!dir||!e.altKey)return
  e.preventDefault()
  const m=byId(tile.dataset.id),rank=grade(m),list=ordered(m.type,rank),index=list.indexOf(m)
  if(!list[index+dir])return
  list.splice(index,1)
  save(m,rank,list[index+dir]?.id||null)
  focusTile(m)
 })
 let suppressClick=false
 area.addEventListener('click',e=>{
  if(suppressClick&&e.detail){e.preventDefault();e.stopPropagation();suppressClick=false}
 },true)
 area.addEventListener('pointerdown',e=>{
  suppressClick=false
  const tile=e.target.closest('.tileMain')
  if(!editable()||!tile||!e.isPrimary||e.button!==0||drag)return
  const tapOnly=e.pointerType!=='mouse'&&!e.target.closest('.tileGrip,.tileArt')
  drag={tile,tapOnly,m:byId(tile.dataset.id),pointer:e.pointerId,x:e.clientX,y:e.clientY}
 })
 function cancelDrag(){
  if(!drag)return
  if(drag.active){
   cancelAnimationFrame(drag.frame)
   drag.ghost.remove()
   drag.tile.closest('.songTile')?.classList.remove('moving')
   area.classList.remove('sorting')
   if(area.hasPointerCapture(drag.pointer))area.releasePointerCapture(drag.pointer)
   suppressClick=true
  }
  clearMark()
  drag=null
 }
 function clearMark(){
  area.querySelectorAll('.dropSong,.insertBefore,.insertAfter').forEach(el=>el.classList.remove('dropSong','insertBefore','insertAfter','verticalMark'))
 }
 function targetAt(x,y){
  const hit=document.elementFromPoint(x,y)
  if(hit?.closest('#unranked,#jumpQueue'))return {rank:'',before:null,row:$('unranked')}
  const row=hit?.closest('.tierRow')
  if(!row)return null
  const tiles=[...row.querySelectorAll('.songTile')].filter(t=>t.dataset.id!==drag.m.id)
  const vertical=!compact&&row.querySelector('.tierLane').clientWidth<426
  let nearest,dist=Infinity,after=false
  for(const tile of tiles){
   const r=tile.getBoundingClientRect()
   const dy=Math.max(0,r.top-y,y-r.bottom)
   const d=vertical?Math.abs(y-r.top-r.height/2):dy*10+Math.abs(x-r.left-r.width/2)
   if(d<dist){dist=d;nearest=tile;after=vertical?y>r.top+r.height/2:x>r.left+r.width/2}
  }
  const anchor=after?tiles[tiles.indexOf(nearest)+1]:nearest
  return {rank:row.dataset.rank,before:anchor?.dataset.id||null,row,nearest,after,vertical}
 }
 function showMark(){
  const {x,y}=drag,target=targetAt(x,y)
  clearMark()
  if(!target)return
  target.row.classList.add('dropSong')
  if(target.nearest){
   target.nearest.classList.add(target.after?'insertAfter':'insertBefore')
   if(target.vertical)target.nearest.classList.add('verticalMark')
  }
 }
 function autoScroll(){
  if(!drag?.active)return
  const top=Math.min($('tierTools').getBoundingClientRect().bottom,155)
  const speed=drag.y<top+38?-14:drag.y>innerHeight-58?14:0
  if(speed){window.scrollBy({top:speed,behavior:'instant'});showMark()}
  drag.frame=requestAnimationFrame(autoScroll)
 }
 window.addEventListener('pointermove',e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  if(!drag.active){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return
   if(drag.tapOnly||!editable()||!drag.tile.isConnected)return cancelDrag()
   drag.active=true
   area.setPointerCapture(e.pointerId)
   area.classList.add('sorting')
   drag.tile.closest('.songTile').classList.add('moving')
   drag.ghost=document.createElement('div')
   drag.ghost.className='tierGhost'
   drag.ghost.textContent=drag.m.code+' · '+title(drag.m)
   document.body.append(drag.ghost)
   drag.frame=requestAnimationFrame(autoScroll)
  }
  drag.x=e.clientX;drag.y=e.clientY
  drag.ghost.style.transform='translate3d('+(drag.x+12)+'px,'+(drag.y+12)+'px,0)'
  showMark()
 })
 window.addEventListener('pointerup',e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  const {m,active,tile}=drag
  const tapped=!active&&e.pointerType==='touch'&&tile.isConnected&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7
  const target=active&&targetAt(e.clientX,e.clientY)
  cancelDrag()
  // A touch just after sorting can end without a synthesized click.
  if(tapped){suppressClick=true;openEdit(m);return}
  if(target)save(m,target.rank,target.before)
  if(active)board()
 })
 window.addEventListener('pointercancel',e=>{if(drag?.pointer===e.pointerId)cancelDrag()})
 window.addEventListener('blur',cancelDrag)
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag){cancelDrag();board()}})

 async function upload(item,file){
  if(!admin()||uploading||!item)return
  if(file&&(!/\.mp3$/i.test(file.name)||file.size>20*1024*1024||file.size<64))return toast('Escolha um MP3 de até 20 MB.')
  const action=file?`Publicar ${file.name} para todos com o link`:'Restaurar o áudio original'
  if(!confirm(`${action}?\n\n${meta(item)}\n${file?'Envie apenas arquivos que você pode compartilhar. As notas serão mantidas.':'As notas serão mantidas.'}`))return
  uploading=true;render();$('uploadInfo').textContent=file?'Enviando MP3…':'Restaurando…'
  try{
   const url=`/api/music?id=${item.id}&v=${available(item)||''}${file?'':'&remove=1'}`
   await request(url,{method:'POST',headers:{'Content-Type':'audio/mpeg','X-Club-Action':'music'},body:file||null})
   await sync();toast(file?'MP3 publicado.':'Áudio original restaurado.')
  }catch(e){toast(e.message)}
  finally{uploading=false;$('uploadInfo').textContent='';render()}
 }
 $('fileMP3').onchange=e=>{const f=e.target.files[0];if(f)upload(pick,f);e.target.value=''}
 return {render,current:()=>track.anime.k,actions:{
  jumpRank:()=>{switchBoard(track.type);area.scrollIntoView({behavior:parado?'instant':'smooth'})},
  tierType:b=>{
   switchBoard(b.dataset.type)
   if(area.getBoundingClientRect().top<0)area.scrollIntoView({block:'start',behavior:'instant'})
  },
  tierCompact:()=>{compact=!compact;localStorage.setItem('club.compact',compact?'1':'0');board()},
  tierUndo:undoMove,
  jumpQueue:()=>$('unranked').scrollIntoView({block:'start',behavior:parado?'instant':'smooth'}),
  editTier:b=>openEdit(byId(b.dataset.id)),
  tierRank:b=>{if(editRank!==b.dataset.rank)editPosition(b.dataset.rank)},
  tierApply:()=>applyEdit(),
  tierRemove:()=>applyEdit(true),
  tierListen:b=>listen(byId(b.dataset.id)),
  songType:b=>{const type=b.dataset.type;switchBoard(type);if(type!==track.type){const resume=isPlaying();choose(songs.find(m=>m.type===type&&m.anime===track.anime)||songs.find(m=>m.type===type));if(resume)play()}},
  song:b=>{choose(byId(b.dataset.id),true);play()},
  toggleClip:changeMode,
  shareSong:async()=>{
   const link=location.origin+'/?faixa='+track.id+'#trilha'
   try{await navigator.clipboard.writeText(link);toast('Link da faixa copiado.')}
   catch{prompt('Copie o link da faixa',link)}
  },
  playSong:()=>isPlaying()?player.pause():play(),
  prevSong:()=>skip(-1),nextSong:()=>skip(1),
  setTier:b=>{if(grade(track)!==b.dataset.rank)save(track,b.dataset.rank)},
  myTier:()=>{member='';render();if(!who())login()},
  attachMP3:()=>{if(admin()){pick=track;$('fileMP3').click()}},
  deleteMP3:()=>upload(track,null)
 }}
}
