import {env} from 'cloudflare:workers'
import tracks from '../../../lib/tracks.json'
export const dynamic='force-dynamic'
function source(req:Request){
 const id=new URL(req.url).searchParams.get('id')||''
 return tracks.includes(id)&&!id.startsWith('dxd')?'clips/club-1/'+id+'.mp4':''
}
const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}})
async function read(req:Request,head=false){
 const name=source(req)
 if(!name)return missing()
 const info=await env.BUCKET!.head(name)
 if(!info)return missing()
 const {size,httpEtag}=info
 const headers=new Headers({'Content-Type':'video/mp4','Cache-Control':'public, max-age=86400, immutable','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','ETag':httpEtag})
 const range=!head&&req.headers.get('range')
 let start=0,end=size-1
 if(range){
  const invalid=()=>new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
  const parts=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!parts||(!parts[1]&&!parts[2]))return invalid()
  start=parts[1]?Number(parts[1]):Math.max(size-Number(parts[2]),0)
  if(parts[1]&&parts[2])end=Math.min(end,Number(parts[2]))
  if(!Number.isSafeInteger(start)||start>end)return invalid()
  headers.set('Content-Range','bytes '+start+'-'+end+'/'+size)
 }
 const length=end-start+1
 headers.set('Content-Length',String(length))
 if(head)return new Response(null,{headers})
 const clip=await env.BUCKET!.get(name,{range:{offset:start,length}})
 if(!clip)return missing()
 return new Response(clip.body,{status:range?206:200,headers})
}
export function GET(req:Request){return read(req)}
export function HEAD(req:Request){return read(req,true)}
