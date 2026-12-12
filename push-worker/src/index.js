import {DurableObject} from 'cloudflare:workers';
const ORIGIN='https://ravidgo.github.io';
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin','Cache-Control':'no-store'};
const reply=(obj,status=200)=>Response.json(obj,{status,headers});
function subscriptionOK(s){try{const u=new URL(s.endpoint);return u.protocol==='https:'&&u.hostname.endsWith('.push.apple.com')&&!u.port&&!u.username&&!u.password&&s.endpoint.length<4096&&/^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh)&&/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth)}catch{return false}}
function validateRest(b,now){return typeof b.id==='string'&&/^[a-f0-9-]{36}$/.test(b.id)&&Number.isSafeInteger(b.seq)&&b.seq>0&&(b.due===null||(Number.isSafeInteger(b.due)&&b.due>=now-15000&&b.due<=now+300000))&&subscriptionOK(b.subscription)}

const enc=new TextEncoder();
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const cat=(...parts)=>{const r=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){r.set(p,i);i+=p.length}return r};
async function hkdf(ikm,salt,info,n){const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,n*8))}
async function makePush(subscription,env){
 let pub,priv,signKey;
 try{pub=bytes(env.VAPID_PUBLIC_KEY.trim());priv=bytes(env.VAPID_PRIVATE_KEY.trim());if(pub.length!==65||pub[0]!==4||priv.length!==32)throw Error();signKey=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64(pub.slice(1,33)),y:b64(pub.slice(33)),d:b64(priv),ext:true},{name:'ECDSA',namedCurve:'P-256'},false,['sign']);}catch{throw Error('vapid_key_invalid')}
 const audience=new URL(subscription.endpoint).origin;
 const claims=b64(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64(enc.encode(JSON.stringify({aud:audience,exp:Math.floor(Date.now()/1000)+3600,sub:'https://ravidgo.github.io/Workout-tracker/'})));
 let sig;
 try{sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},signKey,enc.encode(claims));const verifyKey=await crypto.subtle.importKey('raw',pub,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},verifyKey,sig,enc.encode(claims)))throw Error()}catch{throw Error('vapid_pair_mismatch')}
 let body;
 try{const ua=bytes(subscription.keys.p256dh),auth=bytes(subscription.keys.auth);const recipient=await crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[]);const ephemeral=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);const as=new Uint8Array(await crypto.subtle.exportKey('raw',ephemeral.publicKey));const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:recipient},ephemeral.privateKey,256));const ikm=await hkdf(shared,auth,cat(enc.encode('WebPush: info\0'),ua,as),32);const salt=crypto.getRandomValues(new Uint8Array(16));const cek=await hkdf(ikm,salt,enc.encode('Content-Encoding: aes128gcm\0'),16);const nonce=await hkdf(ikm,salt,enc.encode('Content-Encoding: nonce\0'),12);const aes=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);const plaintext=cat(enc.encode(JSON.stringify({kind:'rest'})),new Uint8Array([2]));const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,tagLength:128},aes,plaintext));body=cat(salt,new Uint8Array([0,0,16,0,65]),as,encrypted)}catch{throw Error('payload_encryption_error')}
 return {endpoint:subscription.endpoint,headers:{Authorization:'vapid t='+claims+'.'+b64(sig)+', k='+b64(pub),'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'45',Urgency:'high',Topic:'set-rest'},body}
}

export default {async fetch(req,env){try{if(req.headers.get('Origin')!==ORIGIN)return reply({error:'origin'},403);if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(req.method!=='POST')return reply({error:'method'},405);if(!env.SET_TOKEN||req.headers.get('Authorization')!=='Bearer '+env.SET_TOKEN)return reply({error:'auth'},401);const path=new URL(req.url).pathname;if(path==='/key')return reply({publicKey:env.VAPID_PUBLIC_KEY});if(path!=='/rest'&&path!=='/status')return reply({error:'path'},404);const raw=await req.text();if(raw.length>8000)return reply({error:'size'},413);const b=JSON.parse(raw);if(path==='/status'){if(typeof b.id!=='string'||!/^[a-f0-9-]{36}$/.test(b.id))return reply({error:'invalid'},400);const stub=env.REST.get(env.REST.idFromName(b.id));const r=await stub.fetch('https://internal/status');return reply(await r.json(),r.status)}if(!validateRest(b,Date.now()))return reply({error:'invalid'},400);const stub=env.REST.get(env.REST.idFromName(b.id));const r=await stub.fetch('https://internal/rest',{method:'POST',body:JSON.stringify(b)});return reply(await r.json(),r.status)}catch{return reply({error:'server'},500)}}};
export class RestAlarm extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.ctx=ctx;this.env=env}
 async fetch(req){
  const storage=this.ctx.storage;
  if(new URL(req.url).pathname==='/status'){
   const d=await storage.get('delivery')||{state:'none'};
   if(['encrypting','sending'].includes(d.state)&&Date.now()-d.at>25000)return Response.json({...d,state:'interrupted',reason:d.state});
   return Response.json(d);
  }
  const b=await req.json();
  return storage.transaction(async tx=>{
   const last=await tx.get('seq')||0;
   if(b.seq<=last)return Response.json({ok:true,stale:true});
   await tx.put('seq',b.seq);
   if(b.due===null){await tx.deleteAlarm();await tx.delete('job');await tx.put('delivery',{state:'cancelled',seq:b.seq});return Response.json({ok:true})}
   await tx.put('job',{due:b.due,seq:b.seq,subscription:b.subscription});
   await tx.put('delivery',{state:'scheduled',due:b.due,seq:b.seq});
   await tx.setAlarm(Math.max(Date.now(),b.due));return Response.json({ok:true});
  });
 }
 async alarm(){
  const storage=this.ctx.storage,job=await storage.get('job');if(!job)return;
  const now=Date.now();
  const report=(state,extra={},finish=false)=>storage.transaction(async tx=>{
   const current=await tx.get('job');if(!current||current.seq!==job.seq)return false;
   await tx.put('delivery',{state,seq:job.seq,due:job.due,at:Date.now(),...extra});
   if(finish)await tx.delete('job');
   return true;
  });
  if(job.due>now){await storage.transaction(async tx=>{const cur=await tx.get('job');if(cur?.seq===job.seq)await tx.setAlarm(job.due)});return}
  if(now-job.due>60000){await report('expired',{},true);return}
  if(!await report('encrypting'))return;
  let details;
  try{details=await makePush(job.subscription,this.env)}
  catch(e){await report('key_or_encryption_error',{reason:['vapid_key_invalid','vapid_pair_mismatch','payload_encryption_error'].includes(e.message)?e.message:'crypto_error'},true);return}
  if(!await report('sending'))return;
  try{
   let response;let target=new URL(details.endpoint);const signal=AbortSignal.timeout(15000);
   for(let hop=0;hop<3;hop++){
    response=await fetch(target.href,{method:'POST',headers:details.headers,body:details.body,redirect:'manual',signal});
    if(response.status<300||response.status>=400)break;
    const location=response.headers.get('Location');
    if(!location){await report('rejected',{code:response.status,reason:'redirect_without_location'},true);return}
    let next;try{next=new URL(location,target)}catch{await report('rejected',{code:response.status,reason:'invalid_redirect'},true);return}
    if(next.protocol!=='https:'||next.origin!==target.origin||next.username||next.password||!next.hostname.endsWith('.push.apple.com')){await report('rejected',{code:response.status,reason:'cross_origin_redirect_blocked'},true);return}
    if(![307,308].includes(response.status)){await report('rejected',{code:response.status,reason:'redirect_not_post_preserving'},true);return}
    if(hop===2){await report('rejected',{code:response.status,reason:'redirect_limit'},true);return}
    target=next;
   }
   if(response.ok){await report('accepted',{code:response.status},true);return}
   let reason='';try{const body=await response.json();if(typeof body.reason==='string'&&/^[A-Za-z][A-Za-z0-9_ -]{0,79}$/.test(body.reason))reason=body.reason}catch{}
   await report('rejected',{code:response.status,reason},true);
  }catch(e){const m=String(e?.message||'');const reason=e?.name==='TimeoutError'||e?.name==='AbortError'||/timed? ?out|timeout/i.test(m)?'timeout':/network connection lost|connection reset|socket hang up/i.test(m)?'connection_lost':/redirect/i.test(m)?'redirect_rejected':/dns|resolve/i.test(m)?'dns_failure':/tls|certificate|ssl/i.test(m)?'tls_failure':/not implemented|not supported/i.test(m)?'runtime_unsupported':/header|content-length/i.test(m)?'invalid_header':/fetch failed|failed to fetch/i.test(m)?'fetch_failed':'unknown_transport_error';await report('network_error',{reason},true)}
 }
}
