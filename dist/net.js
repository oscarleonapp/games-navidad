// Salas sin servidor: la pestaña del anfitrión ejecuta el motor y cada jugador se conecta directo a ella por
// WebRTC (PeerJS). El servidor público de PeerJS solo presenta a los dispositivos; la partida viaja entre ellos.
const P2P=(()=>{
 const PREFIX='loteria-latina-sala-';
 const opts={config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]}};
 const validId=id=>typeof id==='string'&&id.length>=16&&id.length<=100;
 let peer=null,conn=null,seq=0,retry=null;const conns=new Map(),pending=new Map();
 const newPin=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%900000+100000);
 const cleanup=()=>{clearTimeout(retry);conns.clear();if(peer&&!peer.destroyed)peer.destroy();peer=null;conn=null};

 // Anfitrión. onAction(playerId, action) aplica la acción al motor (lanza Error si no es válida);
 // viewFor(playerId) devuelve lo que ese jugador puede ver.
 function host(pin,{onAction,viewFor,onStatus}){
  cleanup();peer=new Peer(PREFIX+pin,opts);
  peer.on('open',()=>onStatus('open'));
  peer.on('error',e=>onStatus(e.type==='unavailable-id'?'taken':e.type==='network'||e.type==='server-error'||e.type==='socket-error'?'offline':'error',e));
  // Lost the PeerJS broker (sleep, WiFi blip): existing players stay connected; reconnect so new ones can join.
  peer.on('disconnected',()=>{onStatus('offline');retry=setTimeout(()=>{if(peer&&!peer.destroyed)peer.reconnect()},2500)});
  peer.on('connection',c=>{
   // Every device must answer a fresh random challenge with HMAC(family key) before it can do anything.
   c.nonce=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
   c.on('open',()=>c.send({type:'challenge',nonce:c.nonce}));
   c.on('data',async msg=>{
    if(!msg||typeof msg!=='object')return;
    // The first message binds this connection to a secret player id; it can't act as anyone else afterwards.
    // TV screens connect as spectators (empty player id): they get the public view and can't act.
    if(msg.type==='hello'){if(conns.has(c)||c.checking)return;c.checking=true;
     const ok=await Access.verify(c.nonce,msg.proof);c.checking=false;
     if(!ok){try{c.send({type:'denied'})}catch(e){}setTimeout(()=>c.close(),300);return}
     if(msg.tv){conns.set(c,'');c.send({type:'welcome'});c.send({type:'state',view:viewFor('')});return}
     if(!validId(msg.id))return c.close();conns.set(c,msg.id);c.send({type:'welcome'});return}
    const pid=conns.get(c);if(!pid||msg.type!=='act')return; // spectators ('') can't act
    let res;try{onAction(pid,msg.action);res={type:'res',req:msg.req,ok:true,view:viewFor(pid)}}catch(e){res={type:'res',req:msg.req,ok:false,error:e.message}}
    if(c.open)c.send(res);
   });
   c.on('close',()=>conns.delete(c));c.on('error',()=>conns.delete(c));
  });
 }
 function broadcast(viewFor){for(const [c,pid] of conns)if(c.open)try{c.send({type:'state',view:viewFor(pid)})}catch(e){}}

 // Jugador. Reintenta solo si se corta la conexión (celular bloqueado, cambio de red, anfitrión recargó).
 // tv=true joins as a spectator screen instead of a player.
 function join(pin,id,{onState,onStatus},tv){
  cleanup();peer=new Peer(opts);
  const connect=()=>{
   if(!peer||peer.destroyed)return;if(peer.disconnected)peer.reconnect();
   conn=peer.connect(PREFIX+pin,{reliable:true});
   let denied=false;
   conn.on('data',async msg=>{if(!msg)return;
    if(msg.type==='challenge'){const proof=await Access.proof(msg.nonce);conn.send(tv?{type:'hello',tv:true,proof}:{type:'hello',id,proof});return}
    if(msg.type==='welcome')return onStatus('open');
    if(msg.type==='denied'){denied=true;clearTimeout(retry);return onStatus('denied')}
    if(msg.type==='state')onState(msg.view);else if(msg.type==='res'){const p=pending.get(msg.req);if(p){pending.delete(msg.req);msg.ok?p.res(msg.view):p.rej(Error(msg.error))}}});
   conn.on('close',()=>{if(denied)return;onStatus('closed');clearTimeout(retry);retry=setTimeout(connect,3000)});
  };
  peer.on('open',connect);
  peer.on('error',e=>{onStatus(e.type==='peer-unavailable'?'notfound':e.type==='network'||e.type==='server-error'||e.type==='socket-error'?'offline':'error',e);clearTimeout(retry);retry=setTimeout(connect,4000)});
 }
 function send(action){return new Promise((res,rej)=>{
  if(!conn||!conn.open)return rej(Error('Sin conexión con el anfitrión; reconectando…'));
  const req=++seq;pending.set(req,{res,rej});conn.send({type:'act',req,action});
  setTimeout(()=>{if(pending.delete(req))rej(Error('El anfitrión no respondió; intente de nuevo'))},8000)})}
 return {host,join,send,broadcast,newPin,leave:cleanup,players:()=>[...conns.values()].filter(Boolean).length,watch:(pin,h)=>join(pin,'',h,true),available:()=>typeof Peer==='function'};
})();
