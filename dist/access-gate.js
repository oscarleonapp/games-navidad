// Pantalla de clave y prueba de conocimiento de la clave para las salas.
// ACCESS viene de access.js: null (sin clave), {salt,iter,hash} (publicado) o {server:true} (servidor LAN).
const Access=(()=>{
 const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
 const unhex=h=>new Uint8Array(h.match(/../g).map(x=>parseInt(x,16)));
 const cfg=()=>typeof ACCESS!=='undefined'?ACCESS:null;
 const key=()=>localStorage.getItem('loteriaKey')||'';
 async function derive(k){const c=cfg(),base=await crypto.subtle.importKey('raw',enc.encode(k),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:unhex(c.salt),iterations:c.iter,hash:'SHA-256'},base,256))}
 // LAN server mode runs over plain http (no WebCrypto there), so the server checks the key itself.
 async function check(k){const c=cfg();if(!k)return false;if(c.server){try{return (await fetch('/api/check',{headers:{'X-Game-Key':k},cache:'no-store'})).ok}catch(e){return false}}return await derive(k)===c.hash}
 // Proof for a room: HMAC-SHA256(key, host's random challenge). The key itself never travels.
 async function proof(nonce){const k=key();if(!k||!cfg()||!crypto.subtle)return '';const s=await crypto.subtle.importKey('raw',enc.encode(k),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',s,enc.encode(nonce)))}
 async function verify(nonce,p){if(!cfg())return true;return typeof p==='string'&&p.length===64&&p===await proof(nonce)}
 function gate(){
  const c=cfg();if(!c)return Promise.resolve('');
  return check(key()).then(ok=>ok?key():new Promise(res=>{
   const ov=document.createElement('div');ov.className='lock-overlay';
   ov.innerHTML='<form class="lock-box"><div class="lock-icon">'+(typeof Icon==='function'?Icon('lock'):'')+'</div><h2>OSCARLEON Games</h2><p>Escriba la clave de la familia para entrar.</p><input type="password" id="lockKey" autocomplete="current-password" placeholder="Clave" required><button class="primary" type="submit">Entrar</button><p class="lock-err" id="lockErr" hidden>Clave incorrecta. Intente de nuevo.</p></form>';
   document.body.appendChild(ov);const input=ov.querySelector('#lockKey');input.focus();
   ov.querySelector('form').onsubmit=async e=>{e.preventDefault();const btn=ov.querySelector('button');btn.disabled=true;
    const v=input.value;if(await check(v)){localStorage.setItem('loteriaKey',v);ov.remove();res(v)}else{ov.querySelector('#lockErr').hidden=false;input.select()}btn.disabled=false};
  }));
 }
 return {gate,proof,verify,key,enabled:()=>!!cfg(),forget:()=>localStorage.removeItem('loteriaKey')};
})();
