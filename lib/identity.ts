import {getChatGPTUser} from '../app/chatgpt-auth'
import {env} from 'cloudflare:workers'

// Only Sites supplies this identity. Public display names are never permissions.
export async function viewer(){
 const user=await getChatGPTUser()
 if(!user)return {uid:'',admin:false}
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user.userId))
 const uid=Array.from(new Uint8Array(bytes).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('')
 const allowed=env.CLUB_ADMIN_EMAIL?.trim().toLowerCase()
 return {uid,admin:!!allowed && user.email.trim().toLowerCase()===allowed}
}
export async function identity(){return (await viewer()).uid}
