import { env } from 'cloudflare:workers'
import { identity } from '../../../lib/identity'
export const dynamic='force-dynamic'
export async function GET(request:Request){
 const name=new URL(request.url).searchParams.get('id')||''
 if(!/^[a-f0-9-]{36}\.png$/.test(name))return new Response(null,{status:404})
 const active=await env.DB!.prepare("SELECT 1 FROM records WHERE path LIKE 'people/%' AND json_extract(content,'$.image')=? LIMIT 1").bind(name).first()
 if(!active)return new Response(null,{status:404})
 const object=await env.BUCKET!.get(name)
 if(!object)return new Response(null,{status:404})
 return new Response(object.body,{headers:{'Content-Type':'image/png','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}})
}
export async function POST(request:Request){
 const uid=await identity()
 const fail=(error:string)=>Response.json({error},{status:400})
 if(!uid||request.headers.get('content-type')!=='image/png'||request.headers.get('sec-fetch-site')==='cross-site')return fail('Entre e envie um PNG.')
 const path='people/'+uid
 const current=await env.DB!.prepare('SELECT content FROM records WHERE path=?').bind(path).first<string>('content')
 if(!current)return fail('Crie seu perfil primeiro.')
 if(Number(request.headers.get('content-length'))>210000)return fail('Arquivo grande demais.')
 const bytes=await request.arrayBuffer(),v=new DataView(bytes)
 if(bytes.byteLength<50||bytes.byteLength>210000||v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(12)!==0x49484452||v.getUint32(16)!==192||v.getUint32(20)!==192||v.getUint32(bytes.byteLength-8)!==0x49454e44)return fail('PNG inválido.')
 const image=crypto.randomUUID()+'.png'
 await env.BUCKET!.put(image,bytes,{httpMetadata:{contentType:'image/png'}})
 const updated=await env.DB!.prepare("UPDATE records SET content=json_set(content,'$.image',?),changed=? WHERE path=? AND content=?").bind(image,Date.now(),path,current).run()
 if(!updated.meta.changes){await env.BUCKET!.delete(image);return fail('Perfil alterado. Envie novamente.')}
 const old=JSON.parse(current).image
 if(old)await env.BUCKET!.delete(old)
 return Response.json({ok:true})
}