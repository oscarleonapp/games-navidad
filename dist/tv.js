// Pantalla TV: solo muestra. En LAN lee la vista pública de /api/tv; en modo local la recibe de la pestaña del
// anfitrión por BroadcastChannel (mismo navegador), así también funciona desde GitHub Pages.
const $=id=>document.getElementById(id),C=id=>DECK[id-1];
// parchis.js is shared with the app; the TV never acts or hosts.
const canHost=()=>false,act=()=>{},modal=()=>{},close=()=>{},notify=()=>{};
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let voteShownTv='',voteUntil=0,lastGame='',room=null,roomKey='',state=null,lastKey='',lastDraw=null,winnerShown=null,resultShown=0,resultUntil=0;
const money=c=>(state&&state.config?state.config.currency:'Q')+Math.round(c/100);
function card(c){return '<div class="lot-card illustrated"><span class="artwork art-'+c.id+'" aria-hidden="true"></span><span class="num">'+String(c.id).padStart(2,'0')+'</span><span class="name">'+safe(c.name)+'</span></div>'}

function render(){
 if(!state)return;const s=state,n=s.drawn.length,last=s.drawn.at(-1);
 $('tvRound').textContent=s.game==='ultima'?'Partida '+s.round+' · ¡Última!':s.game==='b21'?'21 con fichas':s.game==='parchis'?'Partida '+s.round+' · Parchís':s.game==='basta'?'Partida '+s.round+' · Basta':'Ronda '+s.round+' · '+Lottery.modes[s.mode];
const game=s.game||'loteria',total=s.parchis?Math.max(1,s.drawn.length):s.basta?s.basta.maxLetters:(s.total||54),bb=s.basta;document.body.classList.toggle('game-bingo',game==='bingo');document.body.classList.toggle('game-parchis',game==='parchis');document.body.classList.toggle('game-ultima',game==='ultima');document.body.classList.toggle('game-b21',game==='b21');$('tvHistTitle').textContent=game==='ultima'?'La mesa':game==='b21'?'La mesa del 21':game==='parchis'?'Tablero':game==='basta'?'Puntos de la partida':game==='bingo'?'Tablero':'Cartas cantadas';
 if(last!==lastDraw||game!==lastGame){lastGame=game;$('tvCard').innerHTML=last?Items.item(game,last):Items.back(game);$('tvRhyme').textContent=last?Items.caption(game,last):'¡Que comience '+(game==='bingo'?'el bingo!':'la lotería!');lastDraw=last}
 $('tvCount').textContent=game==='ultima'?(s.ultima.deck||0)+' en mazo':game==='b21'?'Mano '+(s.b21.hand||0):game==='parchis'?Math.max(0,n-1)+' tiros':n+' / '+total;$('tvProgress').style.width=(n/total*100)+'%';
 $('tvHistory').innerHTML=game==='ultima'?ultimaHtml(s.ultima,true):game==='b21'?b21Html(s.b21,true):game==='parchis'?parchisSvg(s.parchis):game==='basta'?'<div class="tv-bscores">'+bb.scores.map((x,i)=>'<div><span>'+(i===0&&x.score?'👑 ':'')+safe(x.name)+'</span><b>'+x.score+'</b>'+(x.last!=null?'<small>+'+x.last+'</small>':'')+'</div>').join('')+'</div>'+(bb.last?'<p class="tv-empty">Última letra: «'+safe(bb.last.letter)+'»</p>':''):game==='bingo'?Items.board75(s.drawn):n>1?s.drawn.slice(0,-1).reverse().slice(0,12).map(c=>Items.item(game,c)).join(''):'<p class="tv-empty">Aquí aparecerán las cartas cantadas.</p>';
 const lan=!!s.pot&&s.players.length>0&&s.config;
 $('tvPot').innerHTML=s.pot?'<small>Bolsa</small><b>'+money(s.pot.cents)+'</b><small>'+s.pot.players+' × '+money(s.config.fee)+'</small>':'';
 $('tvPrizes').innerHTML=(s.prizes||[]).map(z=>'<div class="tv-prize'+(z.awarded?' done':'')+'"><div><b>'+safe(z.label)+'</b>'+(z.carried?' <span class="tag">acumulado</span>':'')+'<small>'+(z.awarded?'🏅 '+z.winners.map(w=>safe(w.name)).join(', '):z.key==='first'?'¡Para quien cante '+(s.word||'¡Lotería!').replace(/¡|!/g,'')+'!':z.kind==='cash'&&!z.amount?'Desde 3 jugadores':'Por rifar')+'</small></div><span>'+(z.kind==='cash'?money(z.amount):'🎁')+'</span></div>').join('')||'<p class="tv-empty">Sin premios configurados.</p>';
 $('tvPlayers').innerHTML=[...s.players].sort((a,b)=>(b.earned||0)-(a.earned||0)||b.wins-a.wins).map(p=>'<div class="tv-player"><span class="avatar">'+safe(p.name.slice(0,1).toUpperCase())+'</span><b>'+safe(p.name)+'</b><span>'+(p.wins?p.wins+' 🏆 ':'')+(p.prizes?p.prizes+' 🎁 ':'')+(p.earned?money(p.earned):'')+'</span></div>').join('');
 renderJoin();
 if(s.vote&&s.vote.open){tvVoteAnchor=Date.now();tvVoteLeft=s.vote.left}
 if(bb){tvBastaAnchor=Date.now();tvBasta=bb;tvBastaLine()}
 if(game==='ultima'){const U=s.ultima;$('tvRhyme').textContent=U.phase==='play'?'Turno: '+U.turnName+' · color '+U.color:U.phase==='done'?'Partida terminada':'¡Última! · cartas de colores';}
 if(game==='b21'){const B=s.b21;$('tvRhyme').textContent=B.phase==='bet'?'Hagan sus apuestas (Q'+B.min+' a Q'+B.max+')':B.phase==='play'?'Juega: '+B.turnName:'Mano '+B.hand+' terminada';}
 if(game==='parchis'){const P=s.parchis;$('tvRhyme').textContent=P.phase==='idle'?'Parchís por equipos de color':P.phase==='done'?'Partida terminada':'Turno: equipo '+P.turnTeam+' — '+(P.turnName||'')+(P.die?' · dado '+P.die:'');}
 tvDrinkEvents(s);
 overlay();
}
// Modo Bebedor: who drinks shows up on the TV for a few seconds.
let tvDrinkSeen=null,tvToastT=null;
function tvDrinkEvents(s){const d=s.drink;if(!d||!d.events.length)return;const last=d.events[d.events.length-1].seq;if(tvDrinkSeen==null){tvDrinkSeen=last;return}if(last<=tvDrinkSeen)return;const fresh=d.events.filter(e=>e.seq>tvDrinkSeen);tvDrinkSeen=last;const el=$('tvToast');el.innerHTML=fresh.map(e=>'<div>🍺 <b>'+e.names.map(safe).join(', ')+'</b> — '+safe(e.reason)+'</div>').join('');el.hidden=false;clearTimeout(tvToastT);tvToastT=setTimeout(()=>el.hidden=true,6000)}
// Room PIN + QR so people can join straight from the TV.
function renderJoin(){const el=$('tvJoin'),k=room?room.pin:'';if(k===roomKey)return;roomKey=k;el.hidden=!room;if(!room)return;const q=qrcode(0,'M');q.addData(room.url);q.make();el.innerHTML='<div class="tv-qr">'+q.createSvgTag({cellSize:4,margin:1,scalable:true})+'</div><div><small>Entre a la sala</small><b>'+room.pin.replace(/(\d{3})(\d{3})/,'$1 $2')+'</b><small>Escanee o use el PIN</small></div>'}
// Priority: round winner > open raffle > a raffle result (shown for 15 s).
function overlay(){
 const s=state,o=$('tvOverlay'),q=s.guess;let html='',key='';
 if(s.finished){const f=s.finished,c=f.carry,ct=c.first+c.second+c.third;key='f'+f.rounds;html='<div class="tv-big">🏁</div><h1>¡Gracias por jugar!</h1><div class="tv-final">'+f.players.slice(0,8).map((p,i)=>'<div><span>'+(i===0&&p.earned?'👑 ':'')+safe(p.name)+'</span><b>'+(p.earned?money(p.earned):'')+(p.wins?' · '+p.wins+' 🏆':'')+(p.prizes?' · '+p.prizes+' 🎁':'')+'</b></div>').join('')+'</div>'+(ct||c.items.length?'<p>💰 Acumulado para la próxima noche: <b>'+(ct?money(ct):'')+(ct&&c.items.length?' + ':'')+c.items.map(safe).join(', ')+'</b></p>':'')}
 else if(s.basta&&s.basta.phase==='stopping'){key='bs'+s.basta.letter+s.round;html='<div class="tv-big">✋</div><h1>¡BASTA!</h1><div class="tv-name">'+safe(s.basta.stopper)+'</div><p>Los demás tienen 5 segundos para terminar</p>'}
 else if(s.paused){key='p'+s.paused.msg;html='<div class="tv-big">⏸</div><h1>Juego en pausa</h1>'+(s.paused.msg?'<div class="tv-name" style="font-size:3.4vw">'+safe(s.paused.msg)+'</div>':'')+'<p>Volvemos en un momento</p>'}
 else if(s.winner){key='w'+s.round;html='<div class="tv-big">🏆</div><h1>'+(s.word||'¡LOTERÍA!')+'</h1><div class="tv-name">'+safe(s.winner.name)+'</div>'+(s.winner.amount!=null?'<p>Gana el 1er lugar: <b>'+money(s.winner.amount)+'</b></p>':'')}
 else if(s.vote&&s.vote.open){const v=s.vote;key='v'+v.seq+':'+v.voted;html='<div class="tv-big">🗳</div><h1>¿Qué jugamos?</h1><p>Vote en su celular · <b>'+v.voted+' / '+v.total+'</b> · ⏱ <b id="tvVoteLeft"></b> s</p><div class="tv-votes">'+Object.entries(Lottery.games).map(([g,n])=>'<div><span>'+(g==='bingo'?'🔴':g==='basta'?'⏱':g==='parchis'?'🎲':g==='ultima'?'🃏':g==='b21'?'💰':'🎴')+'</span><b>'+n+'</b><div class="tv-name">'+v.counts[g]+'</div></div>').join('')+'</div>'}
 else if(s.vote&&s.vote.result&&!s.drawn.length&&voteShownTv!==s.vote.seq+':done'){if(!voteUntil){voteUntil=Date.now()+10000;setTimeout(()=>{voteShownTv=s.vote.seq+':done';voteUntil=0;render()},10100)}const r=s.vote.result;key='vr'+s.vote.seq;html='<div class="tv-big">'+(r.game==='bingo'?'🔴':r.game==='basta'?'⏱':r.game==='parchis'?'🎲':r.game==='ultima'?'🃏':r.game==='b21'?'💰':'🎴')+'</div><h1>¡Jugamos '+Lottery.games[r.game]+'!</h1><p>'+Object.entries(r.counts).map(([g,c])=>Lottery.games[g]+': '+c).join(' · ')+(r.tie?' · empate sorteado':'')+'</p>'}
 else if(q&&q.open){key='q'+q.seq+':'+q.answered;html='<div class="tv-big">🎁</div><h1>Rifa: '+safe(q.prize)+'</h1><p>Escriba en su celular un número del <b>1 al '+q.max+'</b></p><div class="tv-name">'+q.answered+' / '+q.total+'</div><p>jugadores ya enviaron su número</p>'}
 else if(q&&q.result&&(resultShown!==q.seq||Date.now()<resultUntil)){if(resultShown!==q.seq){resultShown=q.seq;resultUntil=Date.now()+15000;setTimeout(render,15100)}const r=q.result;key='r'+q.seq;
  html='<p>Número ganador</p><div class="tv-number">'+r.number+'</div>'+(r.winners.length?'<div class="tv-name">'+r.winners.map(w=>safe(w.name)).join(', ')+'</div><p>'+(r.winners.length>1?'se reparten':'gana')+' <b>'+safe(r.label)+(r.kind==='cash'?' · '+money(r.amount):'')+'</b></p>':'<h1>Nadie acertó</h1><p>'+safe(r.label)+' sigue pendiente</p>')}
 o.hidden=!html;if(key!==lastKey){lastKey=key;o.innerHTML=html;if(key[0]==='w'||key[0]==='f'||key.startsWith('vr')||(key[0]==='r'&&q.result.winners.length))confetti(key[0]==='w'?260:160)}
}
// BASTA status (time left, who said BASTA, review) on the TV.
let tvBasta=null,tvBastaAnchor=0;
function tvBastaLine(){const b=tvBasta;if(!b||!state||state.game!=='basta')return;const el=$('tvRhyme'),left=k=>Math.max(0,b[k]-(Date.now()-tvBastaAnchor)),f=ms=>{const t=Math.ceil(ms/1000);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
 el.textContent=b.phase==='writing'?'Escriban palabras con «'+b.letter+'» · ⏱ '+f(left('timeLeft'))+' · '+b.answered+' escribiendo':b.phase==='stopping'?'¡'+b.stopper+' dijo BASTA! '+Math.ceil(left('stopLeft')/1000)+' s':b.phase==='review'?'Revisando respuestas…':b.phase==='done'?'Partida terminada':(b.lettersUsed?'Esperando la siguiente letra…':'Basta · '+b.cats.join(' · '))}
setInterval(tvBastaLine,500);
// Vote countdown on the TV, re-anchored on every update from the host.
let tvVoteAnchor=0,tvVoteLeft=0;
setInterval(()=>{const el=document.getElementById('tvVoteLeft');if(el)el.textContent=Math.max(0,Math.ceil((tvVoteLeft-(Date.now()-tvVoteAnchor))/1000))},250);
function confetti(n){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const c=document.createElement('canvas'),x=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight,cols=['#e7b65a','#ba503e','#9cb883','#f6d77f','#fff6df','#c35943'];
 c.className='confetti';document.body.appendChild(c);
 const ps=Array.from({length:n},()=>({x:Math.random()*W,y:-20-Math.random()*H*.5,vx:(Math.random()-.5)*4,vy:Math.random()*4+3,r:Math.random()*10+6,c:cols[Math.random()*cols.length|0],a:Math.random()*6,va:(Math.random()-.5)*.3}));
 let t=0;(function f(){x.clearRect(0,0,W,H);for(const p of ps){p.vy+=.06;p.x+=p.vx;p.y+=p.vy;p.a+=p.va;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);x.restore()}if(++t<300)requestAnimationFrame(f);else c.remove()})();
}

async function init(){
 // tv.html?sala=PIN: connect to the host's room over WebRTC as a spectator (TV browser, another laptop, a cast receiver).
 const pin=(new URLSearchParams(location.search).get('sala')||'').replace(/\D/g,'');
 if(pin.length===6&&typeof P2P!=='undefined'&&P2P.available()){
  $('tvRound').textContent='Conectando a la sala '+pin+'…';
  P2P.watch(pin,{onState:d=>{const{room:r,...v}=d;room=r||null;state=v;render()},onStatus:st=>{if(st==='denied')$('tvRound').textContent='La sala rechazó la clave de esta pantalla';else if(st!=='open'&&!state)$('tvRound').textContent=st==='notfound'?'No se encontró la sala '+pin+': revise que el anfitrión la tenga abierta':'Conectando a la sala '+pin+'…'}});
  return}
 try{const r=await fetch('api/lan',{cache:'no-store'});if(r.ok&&(await r.json()).lan){
  const poll=async()=>{try{const r=await fetch('api/tv',{cache:'no-store',headers:{'X-Game-Key':Access.key()}});if(r.ok){const next=await r.json();if(!state||next.revision!==state.revision){state=next;render()}}}catch(e){}};
  poll();setInterval(poll,1000);return}}catch(e){}
 // Local mode: the host tab broadcasts its public view on every change.
 if('BroadcastChannel'in window){const ch=new BroadcastChannel('loteria-tv');ch.onmessage=e=>{const d=e.data;if(!d||d.type==='hello')return;const{room:r,...v}=d;room=r||null;state=v;render()};ch.postMessage({type:'hello'})}
}
Access.gate().then(init);
