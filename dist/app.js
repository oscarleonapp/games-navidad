const $=id=>document.getElementById(id), C=id=>DECK[id-1];
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
let id=sessionStorage.getItem('loteriaId')||newId(), full=Lottery.create(id), state=Lottery.view(full,id), lan=false, ready=false, busy=false, auto=null, lastDraw=0, lastRound=1, lastWinner=null, voiceOn=localStorage.getItem('loteriaVoice')!=='off', voiceURI=localStorage.getItem('loteriaVoiceURI')||'', toastTimer;
sessionStorage.setItem('loteriaId',id);
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function notify(msg){$('toast').textContent=msg;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',3300)}
function card(c,{interactive=false,mark=false,available=false}={}){
 const tag=interactive?'button':'div';
 return '<'+tag+' class="lot-card illustrated '+(mark?'marked ':'')+(available?'available':'')+'" '+(interactive?'data-card="'+c.id+'" aria-pressed="'+mark+'" aria-label="'+safe(c.name)+(available?' disponible':' aún no cantada')+'"':'')+'><span class="artwork art-'+c.id+'" aria-hidden="true"></span><span class="num">'+String(c.id).padStart(2,'0')+'</span><span class="name">'+safe(c.name)+'</span></'+tag+'>'
}
function speak(c){if(!voiceOn||!c||!('speechSynthesis'in window))return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(c.rhyme+'… '+c.name+'!');u.lang='es-GT';let voices=speechSynthesis.getVoices();let v=voices.find(v=>v.voiceURI===voiceURI)||voices.find(v=>/es[-_]GT/i.test(v.lang))||voices.find(v=>/es[-_]MX/i.test(v.lang))||voices.find(v=>v.lang.startsWith('es'));if(v)u.voice=v;u.rate=.92;u.pitch=1.04;speechSynthesis.speak(u)}catch(e){}}
function stopAuto(){clearInterval(auto);auto=null;$('autoBtn').textContent='▶ Auto'}
function modal(title,html){if(!$('claimOverlay').hidden)return;$('modalTitle').textContent=title;$('modalBody').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
function close(){if($('modal').open)$('modal').close()}
function render(){
 const p=state.me;if(!p)return;let host=state.isHost,n=state.drawn.length,last=state.drawn.at(-1),ended=!!state.winner||!state.remainingCount,changed=last!==lastDraw||lastRound!==state.round;
 document.body.classList.toggle('is-guest',lan&&!host);document.body.classList.toggle('round-active',n>0);
 $('connection').textContent=lan?'● Red local LAN':'● Modo local';$('roundLabel').textContent='Ronda '+state.round+' · '+Lottery.modes[state.mode];$('playerTitle').textContent=p.name==='Anfitrión'?'Mi cartón':p.name;
 $('count').textContent=n+' / 54';$('marked').textContent=p.marks.length;$('progress').style.width=(n/54*100)+'%';$('remaining').textContent=state.remainingCount+' cartas por salir';
 if(changed||!ready){$('current').innerHTML=last?card(C(last)):'<div class="card-back"><div class="ornament">✺</div><b>LOTERÍA</b><span>LATINA</span><small>BUENA SUERTE</small></div>';$('rhyme').textContent=last?C(last).rhyme:'Saque la primera carta para iniciar la ronda.';if(last&&ready&&changed)speak(C(last));lastDraw=last;lastRound=state.round}
 $('board').innerHTML=p.board.map(c=>card(C(c),{interactive:true,mark:p.marks.includes(c),available:state.drawn.includes(c)})).join('');
 $('history').innerHTML=n?[...state.drawn].reverse().slice(0,6).map(c=>card(C(c))).join(''):'<div class="placeholder">Aquí aparecerán las cartas cantadas durante la ronda.</div>';
 $('players').innerHTML=state.players.map(x=>'<div class="player"><div class="avatar">'+safe(x.name.slice(0,1).toUpperCase())+'</div><div><b>'+safe(x.name)+(x.isMe?' (usted)':'')+'</b><small>'+(x.isHost?'Anfitrión':'Jugador')+' · '+x.marked+' marcadas'+(x.away!=null?' · <b class="away'+(x.away<=1?' hot':'')+'">'+(x.away?'a '+x.away+' carta'+(x.away>1?'s':''):'¡completo!')+'</b>':'')+'</small></div><span class="score">'+x.wins+' 🏆'+(x.prizes?' · '+x.prizes+' 🎁':'')+(lan&&x.earned?'<br>'+money(x.earned):'')+'</span></div>').join('');
 $('mode').value=state.mode;$('mode').disabled=!!n||!host;$('shuffle').disabled=!!n;$('drawBtn').disabled=ended||!host;$('autoBtn').disabled=ended||!host;$('repeatBtn').disabled=!last;$('newRound').disabled=!host;$('claim').disabled=!!state.winner;
 $('drawBtn').textContent=!host?'Esperando al cantor':ended?'Ronda finalizada':'Sacar carta ✦';const d=new Set(state.drawn),won=Lottery.patterns[state.mode].some(pt=>pt.every(i=>d.has(p.board[i])));
 $('hintTitle').textContent=state.winner?'Ganó '+state.winner.name:won?'¡Patrón completo!':'Marque las cartas que salgan';$('hint').textContent=won?'¡Presiónelo antes que los demás! Gana solo quien lo presione primero.':'Complete '+Lottery.modes[state.mode].toLowerCase()+' para ganar.';
 if(ended)stopAuto();
 if(state.winner)$('claimOverlay').hidden=true; // let the winner modal through
 if(state.winner&&(!lastWinner||lastWinner!==state.round)){lastWinner=state.round;if(ready)confetti(state.winner.isMe?220:90);modal('¡Tenemos ganador!','<div class="win-icon">🏆</div><div class="win">'+safe(state.winner.name)+'</div><p style="text-align:center">Completó el patrón de '+safe(Lottery.modes[state.mode].toLowerCase())+'.'+(lan&&state.winner.amount!=null?'<br>Gana el 1er lugar: <b>'+money(state.winner.amount)+'</b>':'')+'</p>'+(host?'<button class="primary" id="winNext">Jugar otra ronda</button>':'<button class="primary" id="winClose">Continuar</button>'));if($('winNext'))$('winNext').onclick=()=>{close();act({type:'reset'})};if($('winClose'))$('winClose').onclick=close}
 renderGuess();renderPrizes();renderClaim(won);
 ready=true;
 if(!lan&&tvChannel)tvChannel.postMessage(Lottery.view(full,''));
}
async function api(action){const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,...action})});const data=await r.json();if(!r.ok)throw Error(data.error||'No se pudo conectar');return data}
async function act(action){if(busy)return false;busy=true;try{state=lan?await api(action):Lottery.view(Lottery.update(full,id,action),id);render()}catch(e){notify(e.message)}finally{busy=false}return true}
$('board').addEventListener('click',e=>{let b=e.target.closest('[data-card]');if(b)act({type:'mark',card:Number(b.dataset.card)})});
$('mode').innerHTML=Object.entries(Lottery.modes).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('');$('mode').onchange=e=>act({type:'mode',mode:e.target.value});
$('drawBtn').onclick=()=>{const a=state.alert;if(a&&a.away<=1&&!confirm(a.name+' está a '+a.away+' carta de ganar y quedan '+a.pending+' rifa(s) pendiente(s). Si la ronda termina, pasan acumuladas a la siguiente. ¿Sacar carta de todos modos?'))return;act({type:'draw'})};$('repeatBtn').onclick=()=>{if(!voiceOn){voiceOn=true;localStorage.setItem('loteriaVoice','on')}speak(C(state.drawn.at(-1)))};
$('shuffle').onclick=()=>act({type:'reshuffle'});$('claim').onclick=()=>act({type:'claim'});$('newRound').onclick=()=>{if(state.drawn.length&&!state.winner&&!confirm('¿Finalizar esta ronda y repartir nuevos cartones? Los premios no entregados pasan acumulados a la siguiente ronda.'))return;stopAuto();act({type:'reset'})};
function startAuto(){if(auto){stopAuto();return}if(state.drawn.length===0)act({type:'draw'});$('autoBtn').textContent='Ⅱ Pausar';auto=setInterval(()=>tryDraw(5),Number($('interval').value)*1000)}
// If another request is in flight, retry shortly instead of silently skipping this draw.
async function tryDraw(left){if(!auto)return;if(!(await act({type:'draw'}))&&left>0)setTimeout(()=>tryDraw(left-1),300)}
$('autoBtn').onclick=startAuto;$('interval').onchange=()=>{if(auto){stopAuto();startAuto()}};
$('historyBtn').onclick=()=>modal('Cartas cantadas ('+state.drawn.length+'/54)',state.drawn.length?'<div class="modal-history">'+[...state.drawn].reverse().map(x=>card(C(x))).join('')+'</div>':'<p>Todavía no ha salido ninguna carta.</p>');
$('help').onclick=()=>modal('Cómo jugar','<p>1. El anfitrión selecciona el patrón de victoria y saca cartas manualmente o con el modo automático.</p><p>2. Escuche la rima y marque las cartas que aparezcan en su cartón. Solo puede marcar una carta que haya salido.</p><p>3. Al completar el patrón, pulse <b>¡LOTERÍA!</b>. El juego comprueba automáticamente la victoria.</p><p>4. Inicie una nueva ronda para repartir cartones distintos.</p>');
$('settings').onclick=()=>{let voices='speechSynthesis'in window?speechSynthesis.getVoices().filter(v=>v.lang.startsWith('es')):[];modal('Narrador y ajustes','<label for="voiceToggle">Narración</label><select id="voiceToggle"><option value="on">Activada</option><option value="off">Silenciada</option></select><label for="voiceSelect">Voz en español</label><select id="voiceSelect"><option value="">Automática del dispositivo</option>'+voices.map(v=>'<option value="'+safe(v.voiceURI)+'">'+safe(v.name)+' ('+safe(v.lang)+')</option>').join('')+'</select><p>La voz depende de las voces instaladas en su dispositivo. Algunas requieren Internet.</p><button id="testVoice" class="primary">Probar narrador</button>');$('voiceToggle').value=voiceOn?'on':'off';$('voiceSelect').value=voiceURI;$('voiceToggle').onchange=e=>{voiceOn=e.target.value==='on';localStorage.setItem('loteriaVoice',e.target.value);if(!voiceOn&&'speechSynthesis'in window)speechSynthesis.cancel()};$('voiceSelect').onchange=e=>{voiceURI=e.target.value;localStorage.setItem('loteriaVoiceURI',voiceURI)};$('testVoice').onclick=()=>speak(C(32))};
function room(){const p=state.me;modal('Sala y jugadores','<label for="playerName">Su nombre</label><input id="playerName" maxlength="25" value="'+safe(p.name)+'"><button class="primary" id="saveName">Guardar nombre</button>'+(lan?'<p>Ya está en una sala LAN. Comparta esta dirección con los jugadores de la misma red WiFi.</p><input id="joinLink" readonly value="'+safe(location.origin)+'"><button id="copyLink" class="secondary full">Copiar enlace</button>':'<p>Está jugando en modo local. Para que otros jugadores se unan utilizando sus celulares, inicie el servidor LAN en un equipo conectado a la misma red WiFi.</p><button id="openLan" class="secondary full">Configurar multijugador LAN</button>')+'<p>Jugadores conectados a esta sala: <b>'+state.players.length+'</b></p>');$('saveName').onclick=()=>{act({type:'name',name:$('playerName').value});close()};if($('openLan'))$('openLan').onclick=showLan;if($('copyLink'))$('copyLink').onclick=()=>{const input=$('joinLink');input.select();try{document.execCommand('copy');notify('Enlace copiado')}catch(e){notify('Copie la dirección del campo')}}}
function showLan(){modal('Jugar en red local','<p>El modo LAN permite hasta 30 jugadores sin Internet. El servidor es el anfitrión de la partida.</p><ol><li>Descargue y extraiga el paquete en una computadora con Node.js instalado.</li><li>Abra una terminal en la carpeta y ejecute <code>node server.cjs</code>.</li><li>Abra la dirección WiFi que se muestra en la terminal en todos los celulares. Entre primero desde el dispositivo anfitrión.</li></ol><a class="primary" href="loteria-lan.zip" download>Descargar versión LAN (.zip)</a><p>La versión web publicada funciona en modo individual. La APK con servidor Android nativo es una fase posterior.</p>')}
$('roomBtn').onclick=room;$('playersBtn').onclick=room;$('lanBtn').onclick=()=>lan?room():showLan();document.querySelector('.close').onclick=close;
const joinLan=()=>api({type:'join',name:'Jugador '+Math.floor(Math.random()*90+10)});
async function poll(){if(busy)return;try{const r=await fetch('/api/state',{cache:'no-store',headers:{'X-Player-Id':id}});if(r.status===404||r.status===403){state=await joinLan();render();notify('Reconectado a la sala LAN');return}if(r.ok){let next=await r.json();if(next.revision!==state.revision&&!busy){state=next;render()}}}catch(e){notify('Conexión LAN interrumpida; intentando reconectar.')}}
async function init(){try{const r=await fetch('/api/lan',{cache:'no-store'});if(r.ok&&(await r.json()).lan){lan=true;state=await joinLan();render();setInterval(poll,1000);return}}catch(e){}render()}init();

$("deckBtn").onclick=()=>modal("Baraja completa · 54 cartas",'<div class="modal-history gallery">'+DECK.map(c=>card(c)).join("")+'</div>');

// ---- Bolsa y premios (solo LAN). El dinero viene en centavos desde el motor.
const money=c=>(state.config?state.config.currency:'Q')+Math.round(c/100);
let alertPaused='';
function renderPrizes(){
 $('prizePanel').style.display=lan?'':'none';if(!lan)return;
 const host=state.isHost,pot=state.pot,a=state.alert;
 $('prizeCfgBtn').style.display=host?'':'none';
 $('pot').innerHTML='<b>'+money(pot.cents)+'</b> en la bolsa<small>'+pot.players+' jugador'+(pot.players>1?'es':'')+' × '+money(state.config.fee)+(pot.locked?' · cerrada':' · abierta hasta la primera carta')+'</small>';
 $('prizes').innerHTML=state.prizes.map(z=>'<div class="prize'+(z.awarded?' done':'')+'"><div><b>'+safe(z.label)+'</b>'+(z.carried?'<span class="tag">acumulado</span>':'')+'<small>'+(z.awarded?'🏅 '+z.winners.map(w=>safe(w.name)+(w.isMe?' (usted)':'')).join(', '):z.key==='first'?'Para quien cante ¡Lotería!':z.kind==='cash'&&!z.amount?'Se activa con 3 jugadores o más':'Pendiente de rifa')+'</small></div><span class="amount">'+(z.kind==='cash'?money(z.amount):'🎁')+'</span></div>').join('')+(state.history.length?'<details class="prize-history"><summary>Ganadores anteriores</summary>'+state.history.map(h=>'<p>R'+h.round+' · '+safe(h.label)+(h.amount!=null?' '+money(h.amount):'')+': <b>'+h.winners.map(safe).join(', ')+'</b></p>').join('')+'</details>':'');
 // Host-only: warn before the round can end with raffles still pending, and pause auto mode once per round.
 const show=host&&a&&a.away<=2;$('hostAlert').style.display=show?'':'none';
 if(show)$('hostAlert').innerHTML='⚠ <b>'+safe(a.name)+'</b> está a '+(a.away?a.away+' carta'+(a.away>1?'s':''):'0 cartas (puede cantar ya)')+' de ganar. Quedan <b>'+a.pending+'</b> rifa(s): hágalas ahora o pasarán acumuladas.';
 if(show&&auto&&alertPaused!==String(state.round)){alertPaused=String(state.round);stopAuto();notify('Modo automático en pausa: quedan rifas pendientes')}
}
function prizeConfig(){
 const c=state.config,locked=state.pot.locked,items=state.prizes.filter(z=>z.kind==='item'),dis=locked?' disabled':'';
 modal('⚙ Configurar premios','<label for="cfgFee">Cuota por jugador ('+safe(c.currency)+')</label><input id="cfgFee" type="number" min="1" step="1" inputmode="numeric" value="'+(c.fee/100)+'"'+dis+'><div class="cfg-split"><label>1er lugar %<input id="cfgFirst" type="number" min="0" max="100" value="'+c.split.first+'"'+dis+'></label><label>2do %<input id="cfgSecond" type="number" min="0" max="100" value="'+c.split.second+'"'+dis+'></label><label>3er %<input id="cfgThird" type="number" min="0" max="100" value="'+c.split.third+'"'+dis+'></label></div>'+(locked?'<p>La bolsa se cerró al sacar la primera carta. Podrá cambiar la cuota en la siguiente ronda.</p>':'<button class="primary" id="cfgSave">Guardar cuota y porcentajes</button>')+'<div class="divider"></div><label for="itemLabel">Premios extra para rifar</label><div class="item-add"><input id="itemLabel" maxlength="40" placeholder="Ej. Chocolates, juguete…"><button class="secondary" id="itemAdd">Agregar</button></div><div id="itemList">'+(items.length?items.map(z=>'<div class="prize'+(z.awarded?' done':'')+'"><div><b>'+safe(z.label)+'</b>'+(z.carried?'<span class="tag">acumulado</span>':'')+'<small>'+(z.awarded?'🏅 '+z.winners.map(w=>safe(w.name)).join(', '):'Pendiente')+'</small></div>'+(z.awarded?'':'<button class="subtle" data-remove="'+safe(z.key)+'">Quitar</button>')+'</div>').join(''):'<p>No hay premios extra.</p>')+'</div>');
 if($('cfgSave'))$('cfgSave').onclick=async()=>{await act({type:'config',fee:$('cfgFee').value,first:$('cfgFirst').value,second:$('cfgSecond').value,third:$('cfgThird').value});notify('Bolsa: '+money(state.pot.cents))};
 const add=async()=>{const v=$('itemLabel').value;if(!v.trim())return;await act({type:'itemAdd',label:v});prizeConfig()};$('itemAdd').onclick=add;$('itemLabel').onkeydown=e=>{if(e.key==='Enter')add()};
 $('itemList').onclick=async e=>{const b=e.target.closest('[data-remove]');if(b){await act({type:'itemRemove',key:b.dataset.remove});prizeConfig()}};
}
$('prizeCfgBtn').onclick=prizeConfig;

// ---- Rifas: el anfitrión elige un premio pendiente, cada jugador envía un número, el servidor sortea al revelar.
let guessShown='';
function guessPhase(q){return !q?'':q.open?(q.myNumber==null?'ask':'wait'):q.result?'result':''}
function guessModal(q,phase){
 const title='🎁 Rifa: '+q.prize;
 if(phase==='ask'){modal(title,'<p>Adivine el número que saldrá entre <b>1 y '+q.max+'</b>. Solo gana quien acierte exacto.</p><label for="guessInput">Su número</label><input id="guessInput" type="number" inputmode="numeric" min="1" max="'+q.max+'" autocomplete="off"><button class="primary" id="guessSend">Enviar número</button>');const inp=$('guessInput');inp.focus();const send=async()=>{await act({type:'guess',number:Number(inp.value)})};$('guessSend').onclick=send;inp.onkeydown=e=>{if(e.key==='Enter')send()}}
 else if(phase==='wait'){modal(title,'<p style="text-align:center">Su número: <b class="guess-mine">'+q.myNumber+'</b></p><p style="text-align:center" id="guessCount"></p>'+(state.isHost?'<button class="primary" id="guessReveal">Revelar número ganador</button><button class="secondary full" id="guessCancel">Cancelar rifa</button>':'<p style="text-align:center">Esperando a que el anfitrión revele el número…</p>'));
  $('guessCount').textContent=q.answered+' de '+q.total+' jugadores han enviado su número';
  if($('guessReveal'))$('guessReveal').onclick=()=>act({type:'guessReveal'});if($('guessCancel'))$('guessCancel').onclick=()=>{if(confirm('¿Cancelar esta rifa? El premio sigue pendiente.')){close();act({type:'guessCancel'})}}}
 else if(phase==='result'){const r=q.result,me=r.winners.some(w=>w.isMe),amt=r.kind==='cash'?money(r.amount):'';
  modal(me?'🎉 ¡Usted ganó!':'🎁 '+r.label,'<div class="guess-number">'+r.number+'</div>'+(r.winners.length?'<div class="win">'+r.winners.map(w=>safe(w.name)).join(', ')+'</div><p style="text-align:center">'+(r.winners.length>1?'acertaron y se reparten':'acertó y gana')+' <b>'+safe(r.label)+(amt?' · '+amt:'')+'</b>'+(r.winners.length>1&&r.kind==='cash'?' ('+money(r.each)+' c/u)':'')+'.'+(r.rolled?'<br><small>'+money(r.rolled)+' no se pudo dividir y pasa acumulado.</small>':'')+'</p>':'<p style="text-align:center"><b>Nadie acertó.</b> '+safe(r.label)+(amt?' ('+amt+')':'')+' sigue pendiente; si no sale en esta ronda, pasa acumulado.</p>')+'<details><summary>Números enviados ('+r.answers.length+')</summary><p>'+r.answers.map(a=>safe(a.name)+': <b>'+a.number+'</b>').join(' · ')+'</p></details><button class="primary" id="guessOk">Continuar</button>');$('guessOk').onclick=close}
}
function renderGuess(){
 const q=state.guess,phase=guessPhase(q),btn=$('guessBtn');
 btn.style.display=lan&&(state.isHost||phase==='ask')?'':'none';
 btn.textContent=phase==='ask'?'🎁 Enviar mi número':phase==='wait'&&state.isHost?'🎁 Revelar número ('+q.answered+'/'+q.total+')':'🎁 Rifar premio';
 if(phase==='wait'&&$('guessCount'))$('guessCount').textContent=q.answered+' de '+q.total+' jugadores han enviado su número';
 const key=phase?q.seq+':'+phase:'';
 if(key!==guessShown){const first=!ready;guessShown=key;if(phase&&!(first&&phase==='result'))guessModal(q,phase);else if(!phase&&$('guessCount'))close()}
}
$('guessBtn').onclick=()=>{const q=state.guess,phase=guessPhase(q);if(phase==='ask'||phase==='wait')return guessModal(q,phase);
 const pending=state.prizes.filter(z=>z.key!=='first'&&!z.awarded&&(z.kind!=='cash'||z.amount>0));
 if(!pending.length)return modal('🎁 Rifar premio','<p>No quedan premios por rifar en esta ronda. Puede agregar premios extra en <b>⚙ Configurar</b>.</p>');
 modal('🎁 Rifar premio','<p>Cada jugador escribirá un número en su pantalla. Al revelar, se sortea el número ganador y se muestra a todos. Solo gana quien acierte exacto; si nadie acierta, el premio sigue pendiente.</p><label for="guessPrize">Premio</label><select id="guessPrize">'+pending.map(z=>'<option value="'+safe(z.key)+'">'+safe(z.label)+(z.kind==='cash'?' · '+money(z.amount):'')+'</option>').join('')+'</select><label for="guessMax">Rango</label><select id="guessMax">'+Lottery.guessRanges.map(n=>'<option value="'+n+'"'+(n===10?' selected':'')+'>Del 1 al '+n+'</option>').join('')+'</select><p>Con pocos jugadores, un rango pequeño da más probabilidad de que alguien acierte.</p><button class="primary" id="guessStart">Preguntar a todos</button>');
 $('guessStart').onclick=()=>act({type:'guessStart',max:Number($('guessMax').value),prize:$('guessPrize').value})};

// ---- Botón gigante: aparece cuando su patrón ya salió completo. Gana solo quien lo presione primero (el servidor decide el orden).
const CLAIM_WORD='¡LOTERÍA!';
let claimShownRound=null;
function renderClaim(won){
 const show=won&&!state.winner,ov=$('claimOverlay');ov.hidden=!show;
 // A <dialog> always renders above fixed overlays, so close it: the claim button must win the screen.
 if(show)close();
 if(show&&claimShownRound!==state.round){claimShownRound=state.round;confetti(70);if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive)navigator.vibrate([120,60,120])}
}
$('claimBig').onclick=()=>act({type:'claim'});
// Lightweight canvas confetti, no external libraries (works offline on the LAN).
function confetti(n){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const c=document.createElement('canvas'),x=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight,cols=['#e7b65a','#ba503e','#173e35','#9cb883','#f6d77f','#c35943'];
 c.className='confetti';document.body.appendChild(c);
 const ps=Array.from({length:n},()=>({x:W/2+(Math.random()-.5)*W*.4,y:H*.55,vx:(Math.random()-.5)*14,vy:-Math.random()*16-6,r:Math.random()*6+4,c:cols[Math.random()*cols.length|0],a:Math.random()*6,va:(Math.random()-.5)*.4}));
 let t=0;(function f(){x.clearRect(0,0,W,H);for(const p of ps){p.vy+=.45;p.x+=p.vx;p.y+=p.vy;p.a+=p.va;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.fillRect(-p.r/2,-p.r/4,p.r,p.r/2);x.restore()}if(++t<160)requestAnimationFrame(f);else c.remove()})();
}

// ---- Pantalla TV. LAN: tv.html lee /api/tv. Local: esta pestaña le envía la vista pública por BroadcastChannel.
const tvChannel='BroadcastChannel'in window?new BroadcastChannel('loteria-tv'):null;
if(tvChannel)tvChannel.onmessage=e=>{if(e.data&&e.data.type==='hello'&&!lan)tvChannel.postMessage(Lottery.view(full,''))};
const tvUrl=()=>new URL('tv.html',location.href).href;
// Presentation API: Chrome renders tv.html itself and streams it to the Chromecast (no Google Cast app to register).
// It needs a secure context: https (GitHub Pages) or http://localhost, not http://192.168.x.x.
let tvRequest=null;
if('PresentationRequest'in window&&isSecureContext){try{tvRequest=new PresentationRequest([tvUrl()]);navigator.presentation.defaultRequest=tvRequest}catch(e){tvRequest=null}}
$('tvBtn').onclick=()=>{
 const canCast=!!tvRequest,why=!('PresentationRequest'in window)?'Este navegador no permite enviar a Chromecast desde la página (Chrome y Edge sí; en Brave active <b>brave://settings/extensions → Media Router</b>).':!isSecureContext?'Para enviar desde aquí, abra el juego en esta computadora con <b>http://localhost:'+location.port+'</b> (la dirección con números de red no lo permite).':'';
 modal('📺 Pantalla para la TV','<p>Muestra en grande la carta cantada, las cartas que ya salieron, la bolsa, los premios, los jugadores, las rifas y el ganador.</p>'+(canCast?'<button class="primary" id="tvCast">Enviar a la TV (Chromecast)</button>':'<p>'+why+'</p>')+'<button class="secondary full" id="tvOpen">Abrir pantalla TV en otra ventana</button><p><small>Otra opción: abra la pantalla TV, póngala en pantalla completa (F11) y use el menú del navegador <b>⋮ → Enviar… → Enviar pestaña</b>.'+(lan?'':' En modo local, mantenga abierta también esta pestaña: la TV recibe la partida desde aquí.')+'</small></p>');
 if($('tvCast'))$('tvCast').onclick=()=>tvRequest.start().then(()=>{close();notify('Pantalla enviada a la TV')}).catch(e=>notify(e.name==='NotAllowedError'||e.name==='AbortError'?'Envío cancelado':'No se encontró un Chromecast en la red'));
 $('tvOpen').onclick=()=>{window.open(tvUrl(),'loteria-tv');close()};
};
