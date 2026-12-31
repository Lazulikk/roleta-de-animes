import { env } from 'cloudflare:workers'
import { chatGPTSignInPath, chatGPTSignOutPath } from '../../chatgpt-auth'
import { orderTier } from '../../../lib/tier-order'
import trackIds from '../../../lib/tracks.json'
import titles from '../../../lib/titles.json'
import { z } from 'zod'
export const dynamic='force-dynamic'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>reply({error},status)
const db=()=>env.DB!
import {viewer} from '../../../lib/identity'
const snapshot=async()=>{
 const {results}=await db().prepare('SELECT path,content FROM records ORDER BY rowid').all<{path:string,content:string}>()
 return Object.fromEntries(results.map(r=>[r.path,JSON.parse(r.content)]))
}
const put=(path:string,value:unknown,key:string|null=null)=>db().prepare(
 'INSERT INTO records(path,content,changed,unique_key) VALUES(?,?,?,?) ON CONFLICT(path) DO UPDATE SET content=excluded.content,changed=excluded.changed,unique_key=excluded.unique_key'
).bind(path,JSON.stringify(value),Date.now(),key)
const remove=(path:string)=>db().prepare('DELETE FROM records WHERE path=?').bind(path)
// Configure the comma-separated profile IDs in the server environment.
function clubMembers() {
 return new Set((env.CLUB_MEMBER_IDS ?? '').split(',').map(id=>id.trim()).filter(Boolean))
}
function canSpin(uid:string, admin:boolean, rows:ClubRows) {
 return !!uid && !!rows['people/'+uid] && (admin || clubMembers().has(uid))
}
type ClubRows = Awaited<ReturnType<typeof snapshot>>
function wheel(rows:ClubRows) {
 const mode = rows['state/modo']?.mode === 'voto' ? 'voto' : 'igual'
 const paths = Object.keys(rows)
 const keys = [...Object.keys(titles), ...paths.filter(p=>p.startsWith('custom/')).map(p=>p.slice(7))]
 const weights = new Map<string,number>()
 if(mode==='voto'){
  for(const path of paths){
   if(!path.startsWith('hype/'))continue
   const key=path.slice(5).split('~')[0]
   weights.set(key,(weights.get(key)??0)+1)
  }
 }
 const lista=keys.filter(k=>!rows['animes/'+k]?.off && !rows['animes/'+k]?.st)
   .map(k=>({k,w:1+(weights.get(k)??0)}))
 return {mode,lista}
}
// Give the other screens time to receive the spin before the wheel starts.
const spinLeadMs=1200, spinDurationMs=7600, spinLockMs=spinLeadMs+spinDurationMs+350
export async function GET(req:Request){
 if(new URL(req.url).searchParams.has('spin')){
  // Read just the active spin, without fetching the club's entire history.
  const {results}=await db().prepare("SELECT content FROM records WHERE path='state/giro' AND changed>?")
    .bind(Date.now()-spinLockMs).all<{content:string}>()
  return reply({serverNow:Date.now(),g:results.length?JSON.parse(results[0].content):null})
 }
 const [{uid,admin},data]=await Promise.all([viewer(),snapshot()])
 return reply({serverNow:Date.now(),uid,admin,canSpin:canSpin(uid,admin,data),wheel:wheel(data),data,login:chatGPTSignInPath('/'),logout:chatGPTSignOutPath('/')})
}
const status=z.enum(['watching','done','dropped','paused'])
const rating=z.number().min(0).max(10)
const time=z.number().int().positive().max(8640000000000000)
const text=(n:number)=>z.string().trim().max(n)
const optional=(max:number)=>z.number().int().min(1).max(max).nullable()
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Number}]/gu,'')
const keyOf=(k:string)=>'title:'+normalize(k)
const profile=z.object({nick:text(24).min(1),av:z.string().regex(/^[0-4]-(?:[0-9]|1[0-8])$/),note:text(140),walking:z.boolean(),removeImage:z.boolean().optional()})
const review=z.object({n:rating,s:z.object({h:rating,v:rating,t:rating,d:rating}),st:z.enum(['watching','done','dropped']),sp:z.boolean(),x:text(4000),f:text(100)})
const custom=z.object({t:text(80).min(1),eps:optional(2000),dur:optional(300),yr:optional(2100),nota:rating.nullable(),hook:text(200),url:text(300).refine(u=>!u||/^https:\/\/(?:www\.)?(?:myanimelist\.net|anilist\.co)\//i.test(u))})
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json') || req.headers.get('sec-fetch-site')==='cross-site')return fail('Requisição inválida.',403)
 const {uid,admin}=await viewer()
 if(!uid){ await req.body?.cancel();return fail('Entre para participar.',401) }
 try{
  if(Number(req.headers.get('content-length'))>30000)return fail('Mensagem muito grande.')
  const {path,data:v}=await req.json() as any
  if(typeof path!=='string'||!/^\w+\/[a-z0-9~]{1,115}$/.test(path))return fail('Ação inválida.')
  const [c,id]=path.split('/'),[k,who,actor]=id.split('~'),now=Date.now()
  if(!admin && (path==='state/modo'||c==='draws'||c==='moderate'))return fail('Somente a administração pode fazer isso.',403)
  const rows=await snapshot(),old=rows[path],me=rows['people/'+uid]
  const exists=(name:string)=>Object.hasOwn(titles,name)||!!rows['custom/'+name]
  if(!me&&c!=='people')return fail('Crie seu perfil para participar.',403)
  let data:any=null,unique:string|null=null
  if(c==='tiers' && trackIds.includes(k) && id===k+'~'+uid){
    if(v!==null){
      const {rank,before}=z.object({
        rank:z.enum(['S','A','B','C','D','F']),before:text(100).min(1).nullish()
      }).parse(v)
      const moves=orderTier(trackIds,rows,uid,k,rank,before)
      if(!moves)return fail('A ordem mudou. Confira a lista e tente de novo.',409)
      if(moves.length)await db().batch(moves.map(item=>put(item.path,{rank,position:item.position})))
      return reply({ok:true})
    }
  }else if(c==='moderate' && admin && /^[a-f0-9]{32}$/.test(id)){
    const target='people/'+id, person=rows[target]
    const field=z.enum(['image','note']).parse(v?.field)
    if(!person?.[field] || person[field]!==v.expected)return fail('Esse conteúdo mudou. Atualize o mural.',409)
    // Match the exact content that was confirmed. Never edit other profile fields.
    const pointer='$.'+field
    const result=await db().prepare("UPDATE records SET content=json_set(content,?,''),changed=? WHERE path=? AND json_extract(content,?)=?")
      .bind(pointer,now,target,pointer,person[field]).run()
    if(!result.meta.changes)return fail('O mural já mudou. Confira de novo.',409)
    if(field==='image')await env.BUCKET!.delete(person.image)
    return reply({ok:true})
  }else if(c==='people'&&id===uid){
    const {removeImage,...p}=profile.parse(v)
    if(!normalize(p.nick))return fail('Inclua uma letra ou número no apelido.')
    unique='nick:'+normalize(p.nick)
    data={...p,at:old?.at||now,image:removeImage?'':old?.image||''}
    if(old){
      const updated=await db().prepare('UPDATE records SET content=?,changed=?,unique_key=? WHERE path=? AND content=?')
        .bind(JSON.stringify(data),now,unique,path,JSON.stringify(old)).run()
      if(!updated.meta.changes)return fail('Seu perfil mudou. Abra o perfil de novo.',409)
      if(old.image&&!data.image)await env.BUCKET!.delete(old.image)
      return reply({ok:true})
    }
  }else if(c==='reviews'&&exists(k)&&(id===k+'~'+uid || (admin && v===null && old && id===k+'~'+old.by))){
    if(v)data={...review.parse(v),by:uid,k,at:old?.at||now,ed:old?now:null}
    else{
     await db().batch([remove(path),db().prepare('DELETE FROM records WHERE path LIKE ?').bind('reacts/'+id+'~%')])
     return reply({ok:true})
    }
  }else if(c==='hype'&&exists(k)&&id===k+'~'+uid){
    if(v)data={at:now}
  }else if(c==='reacts'&&actor===uid&&id===k+'~'+who+'~'+uid&&rows['reviews/'+k+'~'+who]){
    if(v)data={r:k+'~'+who,v:z.enum(['sim','nao','riso']).parse(v.v)}
  }else if(c==='hearts'&&rows['people/'+k]&&id===k+'~'+uid&&k!==uid){
    if(v)data={at:now}
  }else if(c==='presence'&&id===uid){
    data={at:now,wave:v.wave?now:(old?.wave||0)}
  }else if(path==='state/sessao'){
    if(v)data={...z.object({at:time,nota:text(120)}).parse(v),by:uid}
  }else if(c==='animes'&&exists(id)){
    // Members may record progress only for a title already being watched.
    if(!admin){
      if(old?.st!=='watching'||v?.st!=='watching'||v.off!==old.off)return fail('A administração escolhe os títulos da roleta.',403)
      const ep=z.number().int().min(0).max(10000).parse(v.ep)
      const saved=await db().prepare("UPDATE records SET content=json_set(content,'$.ep',?,'$.epAt',?),changed=? WHERE path=? AND json_extract(content,'$.st')='watching'")
        .bind(ep,now,now,path).run()
      return saved.meta.changes?reply({ok:true}):fail('A sessão já mudou.',409)
    }
    if(v){
     data=z.object({st:status.optional(),ep:z.number().int().min(0).max(10000).optional(),off:z.boolean().optional(),sAt:time.optional(),eAt:time.optional(),epAt:time.optional()}).parse(v)
     if(data.st){data.sAt=old?.sAt||now;data.by=old?.by||uid}
    }
  }else if(c==='custom'&&/^c[a-z0-9]{6,24}$/.test(id)){
    if(old&&old.by!==uid)return fail('Essa indicação é de outra pessoa.',403)
    if(v){
     if(old)return fail('Essa vaga já foi preenchida.')
     const item=custom.parse(v)
     unique=keyOf(item.t)
     if(!normalize(item.t)||Object.values(titles).some(s=>keyOf(s)===unique))return fail('Verifique o título. Ele pode já estar na lista.')
     if(Object.keys(rows).filter(p=>p.startsWith('custom/')&&rows[p].by===uid).length>=12)return fail('Você já adicionou 12 títulos.')
     const saved=await db().prepare('INSERT OR IGNORE INTO records(path,content,changed,unique_key) VALUES(?,?,?,?)').bind(path,JSON.stringify({...item,by:uid}),now,unique).run()
     return saved.meta.changes?reply({ok:true}):fail('Título ou vaga já em uso.')
    }
    if(Object.keys(rows).some(p=>p.startsWith('reviews/'+id+'~')||p.startsWith('draws/')&&rows[p].k===id))return fail('Esse título já tem resenha ou sorteio.')
    await db().batch([remove(path),remove('animes/'+id),db().prepare('DELETE FROM records WHERE path LIKE ?').bind('hype/'+id+'~%')])
    return reply({ok:true})
  }else if(path==='state/modo'){
    data={mode:z.enum(['igual','voto']).parse(v?.mode)}
  }else if(path==='state/giro'){
    if(!canSpin(uid,admin,rows))return fail('Sua conta pode votar, mas não pode girar.',403)
    const {mode,lista}=wheel(rows)
    if(!lista.length)return fail('Adicione outro anime à roda para girar.')
    if(v?.mode!==mode)return fail('O modo da roda mudou. Confira as chances e gire de novo.',409)
    const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296
    let n=random()*lista.reduce((total,item)=>total+item.w,0)
    const k=lista.find(item=>(n-=item.w)<0)!.k
    const startAt=Date.now()+spinLeadMs
    const from=lista.some(x=>x.k===v.from)?v.from:lista[0].k
    const g={startAt,from,id:'g'+crypto.randomUUID().replaceAll('-',''),k,lista,mode,fun:!admin,pos:.15+random()*.7,by:uid,at:now}
    // One shared lock for both modes. Only official spins create a decision.
    const locked=db().prepare('INSERT INTO records(path,content,changed) VALUES(?,?,?) ON CONFLICT(path) DO UPDATE SET content=excluded.content,changed=excluded.changed WHERE records.changed < ?').bind(path,JSON.stringify(g),startAt-spinLeadMs,startAt-spinLeadMs-spinLockMs)
    const draw=db().prepare('INSERT INTO records(path,content,changed) SELECT ?,?,? WHERE (SELECT content FROM records WHERE path=?)=?').bind('draws/'+g.id,JSON.stringify({k,at:now,by:uid,res:'pendente',mode,lista}),now,path,JSON.stringify(g))
    const result=await db().batch(admin?[locked,draw]:[locked])
    return result[0].meta.changes?reply({g,serverNow:Date.now()}):fail('Já tem um giro em andamento. Aguarde alguns segundos.',409)
  }else if(c==='draws'&&old&&old.res==='pendente'){
    const res=z.enum(['aceito','recusado']).parse(v.res)
    const result=await db().prepare("UPDATE records SET content=?,changed=? WHERE path=? AND json_extract(content,'$.res')='pendente'").bind(JSON.stringify({...old,res}),now,path).run()
    return result.meta.changes?reply({ok:true}):fail('O grupo já decidiu.')
  }else return fail('Ação indisponível.',403)
  await (data?put(path,data,unique):remove(path)).run()
  return reply({ok:true})
 }catch(e){
  if(String(e).includes('UNIQUE'))return fail('Esse apelido já está em uso. Escolha outro.')
  if(e instanceof z.ZodError)return fail('Confira os dados e o link do MAL ou AniList.')
  return fail('Não foi possível salvar. Tente de novo.',500)
 }
}

