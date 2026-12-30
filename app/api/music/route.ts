import {env} from 'cloudflare:workers'
import {viewer} from '../../../lib/identity'
import tracks from '../../../lib/tracks.json'
export const dynamic='force-dynamic'
const error=(message:string,status=400)=>Response.json({error:message},{status})
const getId=(req:Request)=>new URL(req.url).searchParams.get('id')||''
const lookup=async(id:string)=>env.DB!.prepare('SELECT content FROM records WHERE path=?').bind('audio/'+id).first<string>('content')
const objectName=(id:string,rev:string)=>'music/'+id+'/'+rev+'.mp3'

export async function GET(req:Request){
 const id=getId(req)
 if(!tracks.includes(id))return error('Faixa inválida.',404)
 const current=await lookup(id)
 if(!current)return error('MP3 ainda não enviado.',404)
 const {rev,size}=JSON.parse(current)
 if(new URL(req.url).searchParams.get('v')!==rev)return error('Faixa atualizada.',404)
 const range=req.headers.get('range')
 let start=0,end=size-1
 if(range){
  const parts=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!parts||(!parts[1]&&!parts[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
  start=parts[1]?Number(parts[1]):Math.max(size-Number(parts[2]),0)
  if(parts[1]&&parts[2])end=Math.min(end,Number(parts[2]))
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
 }
 const length=end-start+1
 const f=await env.BUCKET!.get(objectName(id,rev),{range:{offset:start,length}})
 if(!f)return error('Áudio indisponível.',404)
 const headers=new Headers({'Content-Type':'audio/mpeg','Content-Length':String(length),'Accept-Ranges':'bytes','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"})
 if(range)headers.set('Content-Range','bytes '+start+'-'+end+'/'+size)
 return new Response(f.body,{status:range?206:200,headers})
}

export async function POST(req:Request){
 const {admin}=await viewer()
 if(!admin||req.headers.get('sec-fetch-site')==='cross-site'||req.headers.get('x-club-action')!=='music')return error('Somente a administração pode alterar as faixas.',403)
 const id=getId(req),query=new URL(req.url).searchParams
 if(!tracks.includes(id))return error('Faixa inválida.')
 const old=await lookup(id),previous=old?JSON.parse(old).rev:''
 if((query.get('v')||'')!==previous)return error('A faixa mudou. Atualize a página e confira.',409)
 const path='audio/'+id
 if(query.get('remove')==='1'&&old){
  const removed=await env.DB!.prepare('DELETE FROM records WHERE path=? AND content=?').bind(path,old).run()
  if(!removed.meta.changes)return error('A faixa mudou.',409)
 }else{
  const size=Number(req.headers.get('content-length'))
  if(!Number.isSafeInteger(size)||size<64||size>20*1024*1024||req.headers.get('content-type')!=='audio/mpeg')return error('Selecione um MP3 de até 20 MB.')
  const bytes=new Uint8Array(await req.arrayBuffer())
  if(bytes.length!==size||!((bytes[0]===73&&bytes[1]===68&&bytes[2]===51)||(bytes[0]===255&&(bytes[1]&224)===224)))return error('MP3 inválido.')
  const rev=crypto.randomUUID(),name=objectName(id,rev)
  await env.BUCKET!.put(name,bytes,{httpMetadata:{contentType:'audio/mpeg'}})
  const saved=await env.DB!.prepare('INSERT INTO records(path,content,changed) VALUES(?,?,?) ON CONFLICT(path) DO UPDATE SET content=excluded.content,changed=excluded.changed WHERE records.content=?').bind(path,JSON.stringify({rev,size}),Date.now(),old).run()
  if(!saved.meta.changes){await env.BUCKET!.delete(name);return error('A faixa mudou.',409)}
 }
 if(previous)await env.BUCKET!.delete(objectName(id,previous))
 return Response.json({ok:true})
}