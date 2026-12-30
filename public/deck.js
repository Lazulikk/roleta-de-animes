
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
 let member='',drag='',src='',busy=false,uploading=false,pick=null
 const viewer=()=>member||who()
 const grade=m=>D.tiers.get(m.id+'~'+viewer())?.rank||''
 const themes=()=>songs.filter(m=>m.type===track.type)
 const available=m=>D.audio.get(m.id)?.rev
 const short=t=>t.replace(/\s*[（(][^()（）]*[)）]\s*$/u,'')||t
 const title=m=>short(m.t)
 const listName=()=>member?D.people.get(member)?.nick:'Minha lista'
 const modeName=()=>track.type.toUpperCase()
 const band=r=>`style="--band:${colors[r]}"`
 const meta=(m)=>`${m.anime.t} · ${m.code} · ${m.t}`
 const button=(m,mini)=>`<button type="button" class="songTile ${mini?'tileMini':''}" data-act="song" data-id="${m.id}" data-ch="${m.id}" draggable="${!!who()&&!member}" ${m===track?'aria-current="true"':''} aria-label="${esc(meta(m))}" title="${esc(meta(m))}"><span><img src="${m.cover}" draggable="false" alt=""><b>${m.code}</b></span><span><strong>${esc(title(m))}</strong><small>${esc(m.anime.t)}</small></span></button>`
 function board(){
  const members=[...D.people].filter(([id])=>id!==who()).sort((a,b)=>a[1].nick.localeCompare(b[1].nick))
  if(member&&(!D.people.has(member)||member===who()))member=''
  const options=`<option value="">${who()?'Minha lista':'Minha lista · entrar'}</option>`+members.map(([id,p])=>`<option value="${esc(id)}">${esc(p.nick)}</option>`).join('')
  const select=$('tierMember')
  if(select._options!==options){select.innerHTML=options;select._options=options}
  select.value=member
  const all=themes(),todo=all.filter(m=>!grade(m))
  $('tierTitle').textContent='Tier list de '+modeName()
  $('tierProgress').textContent=`${all.length-todo.length} de ${all.length} classificadas · ${member?'Lista de '+listName():who()?'Minha lista':'Entre para salvar suas notas'}`
  html('tierGrid',ranks.map(r=>{
   const arr=all.filter(m=>grade(m)===r)
   return `<div class="tierRow" data-ch="${r}" data-rank="${r}" ${band(r)}><strong>${r}</strong><div>${arr.map(m=>button(m,true)).join('')||`<span class="emptyRank">${!member&&who()?'Sem faixas':'—'}</span>`}</div></div>`
  }).join(''))
  const q=$('trackSearch').value.toLocaleLowerCase().trim()
  const visible=todo.filter(m=>`${m.anime.t} ${m.t} ${m.a} ${m.code}`.toLocaleLowerCase().includes(q))
  $('pendingTitle').textContent='Sem nota · '+todo.length
  html('songQueue',visible.map(m=>button(m,false)).join('')||`<p>${todo.length?'Nenhuma faixa corresponde à busca.':'Todas as faixas foram classificadas.'}</p>`)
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
  html('songTypes',['op','ed'].map(t=>`<button data-act="songType" data-type="${t}" aria-pressed="${m.type===t}">${t==='op'?'Aberturas':'Encerramentos'} <b>${songs.filter(x=>x.type===t).length}</b></button>`).join(''))
  html('disco',`<img alt="" src="${m.cover}">`)
  html('trilhaC',`<p class="songKicker"><b>${m.code}</b><button data-act="ficha" data-k="${a.k}">${esc(a.t)}</button></p><h3>${esc(title(m))}</h3><p class="singer">${esc(m.a)}</p>`)
  syncPlayer()
  const label=m.l.includes('open.spotify.com')?'Spotify':m.l.includes('youtube.com')?'YouTube':m.l.includes('anilist.co')?'AniList':'Créditos'
  html('songActions',`<button data-act="jumpRank">Ver tier list</button><button data-act="shareSong">Copiar link</button><a href="${esc(m.l)}" target="_blank" rel="noopener noreferrer">${label}${ico('fora')}</a>`+(admin()?`<button data-act="attachMP3" ${uploading?'disabled':''}>${src?'Trocar':'Enviar'} MP3</button>${available(m)?`<button data-act="deleteMP3" ${uploading?'disabled':''}>Restaurar original</button>`:''}`:''))
  const tools=member?`<button data-act="myTier">Ver minha lista</button>`:rank?`<button data-act="setTier" data-rank="">Tirar nota</button>`:''
  html('quickRank',`<div><b>${member?'Nota de '+esc(listName()):'Minha nota'}</b>${tools}</div><div class="gradeKeys" role="group" aria-label="Classificar ${esc(m.t)}">${ranks.map(r=>`<button ${band(r)} data-act="setTier" data-rank="${r}" aria-pressed="${rank===r}" ${member||busy?'disabled':''}>${r}</button>`).join('')}</div>`)
 }
 function choose(m,scroll=false){
  if(!m)return
  if(track.type!==m.type)$('trackSearch').value=''
  track=m
  sessionStorage.setItem(key,m.id)
  if(new URL(location.href).searchParams.has('faixa'))history.replaceState(null,'','/?faixa='+m.id+location.hash)
  focus(m.anime.k);render()
  if(scroll)$('trilha').scrollIntoView({block:'start',behavior:parado?'instant':'smooth'})
 }
 async function save(m,rank){
  if(!who())return login()
  if(!m||member||busy||grade(m)===rank)return
  const id=m.id+'~'+who()
  busy=true;render()
  try{
   await post('tiers/'+id,rank?{rank}:null)
   if(rank)D.tiers.set(id,{rank});else D.tiers.delete(id)
   await sync()
   toast(rank?title(m)+' · '+rank:'Faixa sem nota')
  }catch(e){toast(e.message)}
  finally{busy=false;render()}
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
  for(const event of ['play','pause'])el.addEventListener(event,()=>{if(player===el)syncPlayer()})
  el.addEventListener('error',()=>{
   if(player!==el||!el.hasAttribute('src'))return
   if(player===clip){watch=false;syncPlayer();toast('Vídeo indisponível no momento. Voltando ao disco.');play()}
   else toast('Não foi possível carregar esta faixa.')
  })
 }
 $('trackSearch').oninput=board
 $('tierMember').onchange=e=>{member=e.target.value;render()}
 const area=$('tierBoard')
 const clear=()=>area.querySelectorAll('.dropSong').forEach(el=>el.classList.remove('dropSong'))
 area.addEventListener('dragstart',e=>{
  const b=e.target.closest('.songTile')
  if(!b||!who()||member){e.preventDefault();return}
  drag=b.dataset.id;e.dataTransfer.setData('text/plain',drag);e.dataTransfer.effectAllowed='move'
 })
 area.addEventListener('dragover',e=>{
  const row=e.target.closest('.tierRow,#songQueue')
  if(!drag||!row)return
  e.preventDefault();clear();row.classList.add('dropSong')
 })
 area.addEventListener('dragend',()=>{drag='';clear()})
 area.addEventListener('drop',e=>{
  const row=e.target.closest('.tierRow,#songQueue'),m=byId(drag)
  if(!m||!row)return
  e.preventDefault();clear();drag='';choose(m);save(m,row.dataset.rank||'')
 })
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
  jumpRank:()=>$('tierBoard').scrollIntoView({behavior:parado?'instant':'smooth'}),
  songType:b=>{const type=b.dataset.type;if(type!==track.type){const resume=isPlaying();choose(songs.find(m=>m.type===type&&m.anime===track.anime)||songs.find(m=>m.type===type));if(resume)play()}},
  song:b=>{choose(byId(b.dataset.id),true);play()},
  toggleClip:changeMode,
  shareSong:async()=>{
   const link=location.origin+'/?faixa='+track.id+'#trilha'
   try{await navigator.clipboard.writeText(link);toast('Link da faixa copiado.')}
   catch{prompt('Copie o link da faixa',link)}
  },
  playSong:()=>isPlaying()?player.pause():play(),
  prevSong:()=>skip(-1),nextSong:()=>skip(1),
  setTier:b=>save(track,b.dataset.rank),
  myTier:()=>{member='';render();if(!who())login()},
  attachMP3:()=>{if(admin()){pick=track;$('fileMP3').click()}},
  deleteMP3:()=>upload(track,null)
 }}
}
