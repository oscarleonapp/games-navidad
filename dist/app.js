let lastGameShown='';
// BASTA plays letters instead of cards: the host can only draw when no letter is in play.
const cantDraw=()=>{const b=state.basta;if(state.b21)return state.b21.phase!=='bet'||!state.b21.seats.some(x=>x.bet&&x.bet<=x.chips);if(state.ultima)return !!state.drawn.length||state.players.length<2;if(state.parchis)return !!state.drawn.length||state.players.length<2;return !!state.winner||(b?b.phase!=='idle'||state.drawn.length>=b.maxLetters:!state.remainingCount)};
const totalItems=()=>(state.ultima||state.b21)?Math.max(1,state.drawn.length):state.parchis?Math.max(1,state.drawn.length):state.basta?state.basta.maxLetters:(state.total||54);
const drawLabel=game=>{const b=state.basta;if(game==='ultima')return state.drawn.length?'Partida en juego':state.players.length<2?'Faltan jugadores':'Repartir cartas ✦';if(game==='b21'){const B=state.b21;return !B?'Repartir':B.phase==='play'?'Mano en juego':B.phase==='settle'?'Mano terminada':B.seats.some(x=>x.bet)?'Repartir mano ✦':'Esperando apuestas'}if(game==='parchis')return state.drawn.length?'Partida en juego':state.players.length<2?'Faltan jugadores':'Empezar partida 🎲';return game==='basta'?(b&&b.phase==='done'?'Partida terminada':b&&b.phase!=='idle'?'Letra en juego':'Sacar letra ✦'):game==='bingo'?'Sacar bola ✦':'Sacar carta ✦'};
const $=id=>document.getElementById(id), C=id=>DECK[id-1];
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
let id=sessionStorage.getItem('loteriaId')||newId(), full=Lottery.create(id), state=Lottery.view(full,id), lan=false, net=null, sala=null, ready=false, busy=false, auto=null, lastDraw=0, lastRound=1, lastWinner=null, voiceURI=localStorage.getItem('loteriaVoiceURI')||'', toastTimer;
sessionStorage.setItem('loteriaId',id);
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function notify(msg){$('toast').textContent=msg;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',3300)}
const card=(c,o)=>Items.card(c,o);
// ---- Narrador. Uses the device's own voices; quality varies a lot, so rank them and pick the best one.
// Score: natural/neural/premium voices first, Latin American Spanish over Spain, robotic engines (eSpeak) last.
function voiceScore(v){const n=v.name+' '+v.voiceURI,l=v.lang.replace('_','-');let sc=0;
 if(/natural|neural/i.test(n))sc+=40;if(/online/i.test(n))sc+=8;if(/premium|enhanced|mejorad/i.test(n))sc+=30;if(/google/i.test(n))sc+=20;
 if(/es-(MX|US|419|GT|CO|AR|CL|PE|VE)/i.test(l))sc+=6;else if(/es-ES/i.test(l))sc+=3;
 if(/paulina|m[oó]nica|dalia|jorge|elvira|alvaro|camila|valentina|sabina|helena|lupe|mia/i.test(n))sc+=4;
 if(/espeak|robot|compact|eloquence|grandma|grandpa|rocko|shelley|flo|sandy|reed|eddy/i.test(n))sc-=40;
 return sc}
const spanishVoices=()=>'speechSynthesis'in window?speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang)).sort((a,b)=>voiceScore(b)-voiceScore(a)):[];
const pickVoice=()=>{const vs=spanishVoices();return vs.find(v=>v.voiceURI===voiceURI)||vs[0]||null};
if('speechSynthesis'in window){speechSynthesis.getVoices();speechSynthesis.onvoiceschanged=()=>speechSynthesis.getVoices()}
// Only the device running the game narrates by default: many phones talking at once, slightly out of sync, sounds awful.
const voiceEnabled=()=>{const p=localStorage.getItem('loteriaVoice');return p?p==='on':net!=='guest'};
function speak(text,force){if((!force&&!voiceEnabled())||!text||!('speechSynthesis'in window))return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text),v=pickVoice();u.lang=v?v.lang:'es-MX';if(v)u.voice=v;u.rate=.95;u.pitch=1;speechSynthesis.speak(u)}catch(e){}}
function stopAuto(){clearInterval(auto);auto=null;$('autoBtn').textContent='▶ Auto';$('hvAuto').textContent='▶ Auto'}
function modal(title,html){if(!$('claimOverlay').hidden)return;$('modalTitle').textContent=title;$('modalBody').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
function close(){settingsOpen=false;if($('modal').open)$('modal').close();
 // A pending Modo Bebedor invitation waits until no other dialog is open.
 setTimeout(()=>{if(typeof renderDrinkPlayer==='function'&&state&&state.drink)renderDrinkPlayer()},120)}
function render(){
 // A host who isn't playing has no card (me=null) but still drives the game.
 if(!state.me&&!state.isHost)return;const p=state.me||{name:'Anfitrión',board:[],marks:[],wins:0};let host=state.isHost,n=state.drawn.length,last=state.drawn.at(-1),ended=cantDraw(),changed=last!==lastDraw||lastRound!==state.round||lastGameShown!==(state.game||'loteria');lastGameShown=state.game||'loteria';
 document.body.classList.toggle('is-guest',lan&&!host);document.body.classList.toggle('round-active',n>0);
 renderConn();$('roundLabel').textContent=state.game==='ultima'?'Partida '+state.round+' · ¡Última!':state.game==='b21'?'21 · apuestas de Q'+(state.b21?state.b21.min:1)+' a Q'+(state.b21?state.b21.max:5)+' por mano':state.game==='parchis'?'Partida '+state.round+' · Parchís por equipos':state.game==='basta'?'Partida '+state.round+' · Basta ('+(state.basta?state.basta.maxLetters:5)+' letras)':'Ronda '+state.round+' · '+Lottery.modes[state.mode];$('playerTitle').textContent=p.name==='Anfitrión'?'Mi cartón':p.name;
 const total=totalItems(),game=state.game||'loteria';$('count').textContent=game==='ultima'?(state.ultima.deck||0)+' en mazo':game==='b21'?'Mano '+(state.b21.hand||0):game==='parchis'?Math.max(0,n-1)+' tiros':n+' / '+total;document.querySelector('.draw-panel h2').textContent=game==='ultima'?'La mesa':game==='b21'?'La banca':game==='parchis'?'El dado':game==='basta'?'La letra':game==='bingo'?'La bola':'La carta';$('marked').textContent=p.marks.length;$('progress').style.width=(n/total*100)+'%';$('remaining').textContent=game==='basta'?Math.max(0,total-n)+' letras por jugar':state.remainingCount+(game==='bingo'?' bolas por salir':' cartas por salir');
 document.body.classList.toggle('game-bingo',game==='bingo');document.querySelector('h1').textContent=game==='ultima'?'¡A jugar cartas!':game==='b21'?'¡Que comience el 21!':game==='parchis'?'¡Que comience el Parchís!':game==='basta'?'¡Que comience el Basta!':game==='bingo'?'¡Que comience el bingo!':'¡Que comience la lotería!';$('claim').textContent=state.word||'¡LOTERÍA!';$('claimBig').textContent=state.word||'¡LOTERÍA!';$('game').value=game;$('markTotal').textContent=game==='bingo'?24:16;$('game').disabled=!!n||!host;
 if(changed||!ready){$('current').innerHTML=last?Items.item(game,last):Items.back(game);$('rhyme').textContent=(last||game==='ultima'||game==='b21')?Items.caption(game,last):game==='bingo'?'Saque la primera bola para iniciar la ronda.':'Saque la primera carta para iniciar la ronda.';if(last&&ready&&changed)speak(Items.speech(game,last));lastDraw=last;lastRound=state.round}
 $('board').classList.toggle('bingo',game==='bingo');$('board').innerHTML=state.me?Items.boardHtml(game,p.board,{marks:p.marks,drawn:state.drawn}):'<div class="placeholder" style="grid-column:1/-1">El anfitrión no está jugando esta ronda. Actívelo en 🎛 Modo anfitrión → «El anfitrión también juega».</div>';
 $('history').innerHTML=n?[...state.drawn].reverse().slice(0,6).map(c=>Items.item(game,c)).join(''):'<div class="placeholder">Aquí aparecerán '+(game==='bingo'?'las bolas':'las cartas')+' cantadas durante la ronda.</div>';$('deckBtn').textContent=game==='bingo'?'Ver tablero de 75 números':'Ver baraja de 54 cartas';
 $('players').innerHTML=state.players.map(x=>'<div class="player"><div class="avatar">'+safe(x.name.slice(0,1).toUpperCase())+'</div><div><b>'+safe(x.name)+(x.isMe?' (usted)':'')+(x.drinking?' <span class="drinks">🍺'+(x.drinks||'')+'</span>':'')+'</b><small>'+(x.isHost?'Anfitrión':'Jugador')+' · '+x.marked+' marcadas'+(x.away!=null?' · <b class="away'+(x.away<=1?' hot':'')+'">'+(x.away?'a '+x.away+' '+unit(x.away):'¡completo!')+'</b>':'')+'</small></div><span class="score">'+x.wins+' 🏆'+(x.prizes?' · '+x.prizes+' 🎁':'')+(lan&&x.earned?'<br>'+money(x.earned):'')+'</span></div>').join('');
 $('mode').value=state.mode;$('mode').disabled=!!n||!host;$('shuffle').disabled=!!n;$('drawBtn').disabled=ended||!host;$('autoBtn').disabled=ended||!host;$('repeatBtn').disabled=!last;$('newRound').disabled=!host;$('claim').disabled=!!state.winner;
 $('drawBtn').textContent=!host?'Esperando al cantor':(ended&&(game==='loteria'||game==='bingo'))?'Ronda finalizada':drawLabel(game);const d=new Set(state.drawn);d.add(0);const won=Lottery.patternsFor(game)[state.mode].some(pt=>pt.every(i=>d.has(p.board[i])));
 $('hintTitle').textContent=state.winner?'Ganó '+state.winner.name:won?'¡Patrón completo!':(game==='bingo'?'Marque los números que salgan':'Marque las cartas que salgan');$('hint').textContent=won?'¡Presiónelo antes que los demás! Gana solo quien lo presione primero.':'Complete '+Lottery.modes[state.mode].toLowerCase()+' para ganar.';
 if(ended)stopAuto();
 if(state.winner)$('claimOverlay').hidden=true; // let the winner modal through
 if(state.winner&&(!lastWinner||lastWinner!==state.round)){lastWinner=state.round;if(ready)confetti(state.winner.isMe?220:90);modal('¡Tenemos ganador!','<div class="win-icon">🏆</div><div class="win">'+safe(state.winner.name)+'</div><p style="text-align:center">'+(state.game==='basta'?'Sumó más puntos en la partida ('+(state.basta&&state.basta.scores[0]?state.basta.scores[0].score:0)+' puntos).':'Completó el patrón de '+safe(Lottery.modes[state.mode].toLowerCase())+'.')+(lan&&state.winner.amount!=null?'<br>Gana el 1er lugar: <b>'+money(state.winner.amount)+'</b>':'')+'</p>'+(host?'<button class="primary" id="winNext">Jugar otra ronda</button>':'<button class="primary" id="winClose">Continuar</button>'));if($('winNext'))$('winNext').onclick=()=>{close();act({type:'reset'})};if($('winClose'))$('winClose').onclick=close}
 renderGuess();renderPrizes();renderClaim(won);renderHost();renderBasta();renderBastaCfg();renderParchis();renderUltima();renderB21();renderVote();if(typeof renderDrink==='function')renderDrink();renderPause();renderFinish();
 ready=true;
 if(holdsState()&&tvChannel)tvChannel.postMessage(tvPayload());
}
async function api(action){const r=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json','X-Game-Key':Access.key()},body:JSON.stringify({id,...action})});const data=await r.json();if(!r.ok)throw Error(data.error||'No se pudo conectar');return data}
// net: null = un solo dispositivo, 'server' = LAN con node server.cjs, 'host'/'guest' = sala P2P por PIN.
// Local and host hold the full state and run the engine here; server and guest ask someone else to.
async function act(action){if(busy)return false;busy=true;try{
 if(net==='server')state=await api(action);else if(net==='guest')state=await P2P.send(action);else{Lottery.update(full,id,action);changed()}
 render()}catch(e){notify(e.message)}finally{busy=false}return true}
const holdsState=()=>net!=='server'&&net!=='guest';
function changed(){state=Lottery.view(full,id);if(net==='host'){saveHost();P2P.broadcast(pid=>pid?Lottery.view(full,pid):tvPayload())}}
$('board').addEventListener('click',e=>{let b=e.target.closest('[data-card]');if(b)act({type:'mark',card:Number(b.dataset.card)})});
$('game').innerHTML=Object.entries(Lottery.games).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('');$('game').onchange=e=>act({type:'game',game:e.target.value});
$('mode').innerHTML=Object.entries(Lottery.modes).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('');$('mode').onchange=e=>act({type:'mode',mode:e.target.value});
$('drawBtn').onclick=()=>{const a=state.alert;if(a&&a.away<=1&&!confirm(a.name+' está a '+a.away+' '+unit(a.away)+' de ganar y quedan '+a.pending+' rifa(s) pendiente(s). Si la ronda termina, pasan acumuladas a la siguiente. ¿Sacar carta de todos modos?'))return;act({type:'draw'})};$('repeatBtn').onclick=()=>{speak(Items.speech(state.game||'loteria',state.drawn.at(-1)),true)};
$('shuffle').onclick=()=>act({type:'reshuffle'});$('claim').onclick=()=>act({type:'claim'});$('newRound').onclick=()=>{if(state.drawn.length&&!state.winner&&!confirm('¿Finalizar esta ronda y repartir nuevos cartones? Los premios no entregados pasan acumulados a la siguiente ronda.'))return;stopAuto();act({type:'reset'})};
function startAuto(){if(auto){stopAuto();return}if(state.drawn.length===0)act({type:'draw'});$('autoBtn').textContent='Ⅱ Pausar';$('hvAuto').textContent='Ⅱ Pausar';auto=setInterval(()=>tryDraw(5),Number($('interval').value)*1000)}
// If another request is in flight, retry shortly instead of silently skipping this draw.
async function tryDraw(left){if(!auto)return;if(!(await act({type:'draw'}))&&left>0)setTimeout(()=>tryDraw(left-1),300)}
$('autoBtn').onclick=startAuto;$('interval').onchange=()=>{if(auto){stopAuto();startAuto()}};
$('historyBtn').onclick=()=>state.game==='basta'?modal('Letras jugadas ('+state.drawn.length+')','<div class="modal-history">'+state.drawn.map(l=>Items.tile(l)).join('')+'</div>'):state.game==='bingo'?modal('Bolas cantadas ('+state.drawn.length+'/75)',Items.board75(state.drawn)):modal('Cartas cantadas ('+state.drawn.length+'/54)',state.drawn.length?'<div class="modal-history">'+[...state.drawn].reverse().map(x=>card(C(x))).join('')+'</div>':'<p>Todavía no ha salido ninguna carta.</p>');
$('help').onclick=()=>modal('Cómo jugar','<p>1. El anfitrión selecciona el patrón de victoria y saca cartas manualmente o con el modo automático.</p><p>2. Escuche la rima y marque las cartas que aparezcan en su cartón. Solo puede marcar una carta que haya salido.</p><p>3. Al completar el patrón, pulse <b>¡LOTERÍA!</b>. El juego comprueba automáticamente la victoria.</p><p>4. Inicie una nueva ronda para repartir cartones distintos.</p>');
// Voices load asynchronously (often empty on the first call), so the dialog refreshes itself when they arrive.
let settingsOpen=false;
if('speechSynthesis'in window)speechSynthesis.addEventListener('voiceschanged',()=>{if(settingsOpen&&$('modal').open&&$('modalTitle').textContent==='Narrador y ajustes')openSettings()});
$('settings').onclick=()=>{openSettings();if(!spanishVoices().length)setTimeout(()=>{if(settingsOpen&&spanishVoices().length)openSettings()},1200)};
function openSettings(){settingsOpen=true;
 const vs=spanishVoices(),best=vs[0],cur=pickVoice(),mac=/Mac/i.test(navigator.platform),edge=/Edg\//.test(navigator.userAgent),brave=!!navigator.brave,linux=/Linux/i.test(navigator.platform)&&!/Android/i.test(navigator.userAgent),chrome=/Chrome\//.test(navigator.userAgent)&&!edge&&!brave,all=('speechSynthesis'in window)?speechSynthesis.getVoices().length:0;
 modal('Narrador y ajustes','<label for="voiceToggle">Narración en este dispositivo</label><select id="voiceToggle"><option value="on">Activada</option><option value="off">Silenciada</option></select><p><small>Por defecto narra solo el dispositivo del anfitrión, para que no hablen todos los celulares a la vez.</small></p>'
  +'<label>Voz</label>'+(vs.length?'<div class="voice-list">'+vs.map((v,i)=>'<div class="voice-row'+(cur&&v.voiceURI===cur.voiceURI?' sel':'')+'"><label><input type="radio" name="voice" value="'+safe(v.voiceURI)+'"'+(cur&&v.voiceURI===cur.voiceURI?' checked':'')+'> '+safe(v.name)+' <small>'+safe(v.lang)+'</small>'+(i===0?' <span class="tag">mejor</span>':'')+'</label><button class="subtle" data-try="'+i+'">▶ Probar</button></div>').join('')+'</div>':'<p class="voice-none">'+(brave?'<b>Brave no trae voces para narrar</b> (quita las de Google). Para el narrador abra el juego en <b>Google Chrome</b> o <b>Microsoft Edge</b> en esta computadora; los celulares pueden seguir en Brave.':all?'Este navegador tiene voces, pero ninguna en español.':'Este navegador no tiene voces instaladas.')+'</p>')
  +'<details class="voice-help"'+(!best||voiceScore(best)<25?' open':'')+'><summary>¿Suena robótica? Consiga una voz mejor</summary><ul>'+(linux?'<li><b>Linux</b>: Google Chrome trae «Google español» (necesita internet), es la opción más fácil. Brave y Firefox en Linux usan voces del sistema (speech-dispatcher), que suelen sonar robóticas.</li>':'')+(edge?'':'<li><b>Microsoft Edge</b> trae voces muy naturales gratis (busque las que dicen «Natural», p. ej. Dalia o Jorge). Abra el juego en Edge.</li>')+(chrome?'':'<li><b>Google Chrome</b> incluye «Google español» (necesita internet).</li>')+(mac?'<li><b>Mac</b>: Ajustes del Sistema → Accesibilidad → Contenido leído → Voz del sistema → Gestionar voces → Español → descargue <b>Paulina (Mejorada)</b> o <b>Mónica (Premium)</b>, y reinicie el navegador.</li>':linux?'':'<li><b>Windows</b>: Configuración → Hora e idioma → Voz → Agregar voces → Español (México).</li>')+'</ul></details>');
 $('voiceToggle').value=voiceEnabled()?'on':'off';
 $('voiceToggle').onchange=e=>{localStorage.setItem('loteriaVoice',e.target.value);if(e.target.value==='off'&&'speechSynthesis'in window)speechSynthesis.cancel()};
 $('modalBody').onchange=e=>{if(e.target.name==='voice'){voiceURI=e.target.value;localStorage.setItem('loteriaVoiceURI',voiceURI);document.querySelectorAll('.voice-row').forEach(r=>r.classList.toggle('sel',r.contains(e.target)))}};
 $('modalBody').onclick=e=>{const b=e.target.closest('[data-try]');if(!b)return;const v=vs[+b.dataset.try];try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(Items.speech(state.game||'loteria',state.game==='bingo'?12:1));u.voice=v;u.lang=v.lang;u.rate=.95;speechSynthesis.speak(u)}catch(err){}};
};
const joinUrl=pin=>location.origin+location.pathname+'?sala='+pin;
const myName=()=>localStorage.getItem('loteriaName')||'Jugador '+Math.floor(Math.random()*90+10);
function qrSvg(text){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:6,margin:2,scalable:true})}
async function copyText(t){try{await navigator.clipboard.writeText(t);notify('Enlace copiado')}catch(e){notify('Copie el enlace del campo')}}
function room(){
 const p=state.me,name='<label for="playerName">Su nombre</label><input id="playerName" maxlength="25" value="'+safe(p?p.name:myName())+'"><button class="primary" id="saveName">Guardar nombre</button><div class="divider"></div>';
 let body='';
 if(net==='host'){const url=joinUrl(sala.pin);body='<p style="text-align:center">Para entrar, escaneen el código o abran el enlace y escriban el PIN:</p><div class="room-pin">'+sala.pin.replace(/(\d{3})(\d{3})/,'$1 $2')+'</div><div class="room-qr">'+qrSvg(url)+'</div><input id="joinLink" readonly value="'+safe(url)+'"><div class="room-actions"><button id="copyLink" class="secondary">Copiar enlace</button>'+(navigator.share?'<button id="shareLink" class="secondary">Compartir</button>':'')+'</div><p>Jugadores en la sala: <b>'+state.players.length+'</b>. Mantenga esta pestaña abierta y la computadora sin suspender: aquí corre la partida.</p><button id="closeRoom" class="secondary full">Cerrar sala</button>'}
 else if(net==='guest')body='<p>Está en la sala <b>'+sala.pin+'</b> ('+(sala.status==='open'?'conectado':'conectando…')+').</p><button id="leaveRoom" class="secondary full">Salir de la sala</button>';
 else if(net==='server')body='<p>Ya está en una sala LAN. Comparta esta dirección con los jugadores de la misma red WiFi.</p><input id="joinLink" readonly value="'+safe(location.origin)+'"><button id="copyLink" class="secondary full">Copiar enlace</button>';
 else body='<p>Juegue con otros desde sus celulares, cada quien con su propio internet (WiFi o datos).</p>'+(savedHost()?'<button class="secondary full" id="resumeRoom">Recuperar sala '+savedHost().pin+'</button>':'')+'<button class="primary" id="createRoom">Crear sala (soy el anfitrión)</button><label for="pinInput">¿Le pasaron un PIN?</label><div class="item-add"><input id="pinInput" inputmode="numeric" maxlength="7" placeholder="PIN de 6 dígitos" autocomplete="off"><button class="secondary" id="joinBtn">Unirme</button></div><p><small>¿Sin internet? <a href="#" id="openLan">Versión LAN con servidor propio</a>.</small></p>';
 modal('Sala y jugadores',name+body);
 $('saveName').onclick=()=>{const v=$('playerName').value.trim();if(v)localStorage.setItem('loteriaName',v);if(p)act({type:'name',name:v});close()};
 if($('copyLink'))$('copyLink').onclick=()=>copyText($('joinLink').value);
 if($('shareLink'))$('shareLink').onclick=()=>navigator.share({title:'OSCARLEON Games',text:'Entre a mi sala de OSCARLEON Games con el PIN '+sala.pin,url:joinUrl(sala.pin)}).catch(()=>{});
 if($('createRoom'))$('createRoom').onclick=()=>{close();startHost(P2P.newPin())};
 if($('resumeRoom'))$('resumeRoom').onclick=()=>{const v=savedHost();full=Lottery.migrate(v.full);id=v.id;sessionStorage.setItem('loteriaId',id);close();startHost(v.pin,true)};
 if($('joinBtn')){const go=()=>{const pin=$('pinInput').value.replace(/\D/g,'');if(pin.length!==6)return notify('El PIN tiene 6 dígitos');close();joinRoom(pin)};$('joinBtn').onclick=go;$('pinInput').onkeydown=e=>{if(e.key==='Enter')go()}}
 if($('openLan'))$('openLan').onclick=e=>{e.preventDefault();showLan()};
 if($('closeRoom'))$('closeRoom').onclick=()=>{if(!confirm('¿Cerrar la sala? Los jugadores se desconectarán.'))return;P2P.leave();localStorage.removeItem('loteriaHost');net=null;lan=false;sala=null;changed();close();render()};
 if($('leaveRoom'))$('leaveRoom').onclick=()=>{P2P.leave();location.href=location.pathname};
}
function renderConn(){
 const st=sala&&sala.status,wait=st&&st!=='open'?(st==='notfound'?' · sala no encontrada':st==='taken'?' · recuperando sala…':st==='offline'?' · sin internet':' · conectando…'):'';
 $('connection').textContent=net==='server'?'● Red local LAN':net==='host'?'● Sala '+sala.pin+' · anfitrión'+wait:net==='guest'?'● Sala '+sala.pin+wait:'● Modo local';
 $('connection').classList.toggle('warn',!!wait);
}
// Host room survives a page reload: the full game and the PIN are kept in this browser.
const savedHost=()=>{try{const v=JSON.parse(localStorage.getItem('loteriaHost'));return v&&v.full&&v.pin?v:null}catch(e){return null}};
const saveHost=()=>{try{localStorage.setItem('loteriaHost',JSON.stringify({pin:sala.pin,id,full}))}catch(e){}};
let wakeLock=null;
async function keepAwake(){try{if('wakeLock'in navigator&&document.visibilityState==='visible'&&!wakeLock){wakeLock=await navigator.wakeLock.request('screen');wakeLock.onrelease=()=>wakeLock=null}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(net==='host')keepAwake()});
function startHost(pin,resume){
 if(!P2P.available())return notify('No se pudo cargar el módulo de salas; revise su conexión');
 net='host';lan=true;sala={pin,status:'connecting'};sessionStorage.setItem('loteriaHostPin',pin);
 P2P.host(pin,{onAction:(pid,a)=>{Lottery.update(full,pid,a);changed();render()},viewFor:pid=>pid?Lottery.view(full,pid):tvPayload(),
  onStatus:st=>{
   // A fresh room whose PIN is taken just picks another; a resumed one waits for the old tab's registration to expire.
   if(st==='taken'&&!resume)return startHost(P2P.newPin());
   if(st==='taken')setTimeout(()=>{if(net==='host'&&sala.pin===pin)startHost(pin,true)},5000);
   sala.status=st;renderConn();if(st==='open'&&!resume&&!$('modal').open)room()}});
 changed();keepAwake();render();
 // Cast the room's spectator URL, so the Chromecast connects to the room itself.
 if(tvRequest){try{tvRequest=new PresentationRequest([tvUrl()]);navigator.presentation.defaultRequest=tvRequest}catch(e){}}
}
function joinRoom(pin){
 if(!P2P.available())return notify('No se pudo cargar el módulo de salas; revise su conexión');
 net='guest';lan=true;sala={pin,status:'connecting'};state={...state,me:null};
 history.replaceState(null,'',location.pathname+'?sala='+pin);
 P2P.join(pin,id,{onState:v=>{if(!busy){state=v;render()}},onStatus:async st=>{sala.status=st;renderConn();
  if(st==='open'){try{state=await P2P.send({type:'join',name:myName()});render()}catch(e){notify(e.message)}}
  else if(st==='denied')notify('La sala rechazó la clave de este dispositivo. Revise que sea la misma clave del anfitrión.');
  else if(st==='notfound')notify('No se encontró la sala '+pin+'. Revise el PIN y que el anfitrión tenga el juego abierto.')}});
 renderConn();
}
function showLan(){modal('Jugar en red local','<p>El modo LAN permite hasta 30 jugadores sin Internet. El servidor es el anfitrión de la partida.</p><ol><li>Descargue y extraiga el paquete en una computadora con Node.js instalado.</li><li>Abra una terminal en la carpeta y ejecute <code>node server.cjs</code>.</li><li>Abra la dirección WiFi que se muestra en la terminal en todos los celulares. Entre primero desde el dispositivo anfitrión.</li></ol><a class="primary" href="loteria-lan.zip" download>Descargar versión LAN (.zip)</a><p>La versión web publicada funciona en modo individual. La APK con servidor Android nativo es una fase posterior.</p>')}
$('roomBtn').onclick=room;$('playersBtn').onclick=room;$('lanBtn').onclick=room;document.querySelector('.close').onclick=close;
const joinLan=()=>api({type:'join',name:'Jugador '+Math.floor(Math.random()*90+10)});
async function poll(){if(busy)return;try{const r=await fetch('/api/state',{cache:'no-store',headers:{'X-Player-Id':id,'X-Game-Key':Access.key()}});if(r.status===404||r.status===403){state=await joinLan();render();notify('Reconectado a la sala LAN');return}if(r.ok){let next=await r.json();if(next.revision!==state.revision&&!busy){state=next;render()}}}catch(e){notify('Conexión LAN interrumpida; intentando reconectar.')}}
async function init(){
 try{const r=await fetch('/api/lan',{cache:'no-store'});if(r.ok&&(await r.json()).lan){net='server';lan=true;state=await joinLan();render();setInterval(poll,1000);return}}catch(e){}
 const pin=(new URLSearchParams(location.search).get('sala')||'').replace(/\D/g,'');
 if(pin.length===6){let saved=null;try{saved=JSON.parse(localStorage.getItem('loteriaHost'))}catch(e){}
  // Only the tab that created the room resumes it; anyone else opening the link joins as a player.
  if(!saved||saved.pin!==pin||sessionStorage.getItem('loteriaHostPin')!==pin)return joinRoom(pin)}
 // Auto-resume only in the tab that created the room (survives reload); other tabs offer it in the room dialog.
 try{const saved=JSON.parse(localStorage.getItem('loteriaHost'));if(saved&&saved.full&&saved.pin&&sessionStorage.getItem('loteriaHostPin')===saved.pin){full=Lottery.migrate(saved.full);id=saved.id;sessionStorage.setItem('loteriaId',id);startHost(saved.pin,true);notify('Sala '+saved.pin+' recuperada');return}}catch(e){}
 render()}
// The family key screen comes first; nothing connects until it's unlocked.
Access.gate().then(init);

$("deckBtn").onclick=()=>state.game==='bingo'?modal('Tablero de 75 números',Items.board75(state.drawn)):modal("Baraja completa · 54 cartas",'<div class="modal-history gallery">'+DECK.map(c=>card(c)).join("")+'</div>');

// ---- Bolsa y premios (solo LAN). El dinero viene en centavos desde el motor.
const money=c=>(state.config?state.config.currency:'Q')+Math.round(c/100);
let alertPaused='';
function renderPrizes(){
 $('prizePanel').style.display=lan&&state.game!=='b21'?'':'none';if(!lan||state.game==='b21')return;
 const host=state.isHost,pot=state.pot,a=state.alert;
 $('prizeCfgBtn').style.display=host?'':'none';
 $('pot').innerHTML='<b>'+money(pot.cents)+'</b> en la bolsa<small>'+pot.players+' jugador'+(pot.players>1?'es':'')+' × '+money(state.config.fee)+(pot.locked?' · cerrada':' · abierta hasta la primera carta')+'</small>';
 $('prizes').innerHTML=state.prizes.map(z=>'<div class="prize'+(z.awarded?' done':'')+'"><div><b>'+safe(z.label)+'</b>'+(z.carried?'<span class="tag">acumulado</span>':'')+'<small>'+(z.awarded?'🏅 '+z.winners.map(w=>safe(w.name)+(w.isMe?' (usted)':'')).join(', '):z.key==='first'?'Para quien cante '+(state.word||'¡Lotería!'):z.kind==='cash'&&!z.amount?'Se activa con 3 jugadores o más':'Pendiente de rifa')+'</small></div><span class="amount">'+(z.kind==='cash'?money(z.amount):'🎁')+'</span></div>').join('')+(state.history.length?'<details class="prize-history"><summary>Ganadores anteriores</summary>'+state.history.map(h=>'<p>R'+h.round+' · '+safe(h.label)+(h.amount!=null?' '+money(h.amount):'')+': <b>'+h.winners.map(safe).join(', ')+'</b></p>').join('')+'</details>':'');
 // Host-only: warn before the round can end with raffles still pending, and pause auto mode once per round.
 const show=host&&a&&a.away<=2;$('hostAlert').style.display=show?'':'none';
 if(show)$('hostAlert').innerHTML='⚠ <b>'+safe(a.name)+'</b> está a '+(a.away?a.away+' '+unit(a.away):'0 cartas (puede cantar ya)')+' de ganar. Quedan <b>'+a.pending+'</b> rifa(s): hágalas ahora o pasarán acumuladas.';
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
// A host who isn't playing never answers: they only see the count and the reveal button.
function guessPhase(q){return !q?'':q.open?(q.myNumber==null&&state.me?'ask':'wait'):q.result?'result':''}
function guessModal(q,phase){
 const title='🎁 Rifa: '+q.prize;
 if(phase==='ask'){modal(title,'<p>Adivine el número que saldrá entre <b>1 y '+q.max+'</b>. Solo gana quien acierte exacto.</p><label for="guessInput">Su número</label><input id="guessInput" type="number" inputmode="numeric" min="1" max="'+q.max+'" autocomplete="off"><button class="primary" id="guessSend">Enviar número</button>');const inp=$('guessInput');inp.focus();const send=async()=>{await act({type:'guess',number:Number(inp.value)})};$('guessSend').onclick=send;inp.onkeydown=e=>{if(e.key==='Enter')send()}}
 else if(phase==='wait'){modal(title,(q.myNumber!=null?'<p style="text-align:center">Su número: <b class="guess-mine">'+q.myNumber+'</b></p>':'')+'<p style="text-align:center" id="guessCount"></p>'+(state.isHost?'<button class="primary" id="guessReveal">Revelar número ganador</button><button class="secondary full" id="guessCancel">Cancelar rifa</button>':'<p style="text-align:center">Esperando a que el anfitrión revele el número…</p>'));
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
const tvPayload=()=>({...Lottery.view(full,''),room:net==='host'&&sala?{pin:sala.pin,url:joinUrl(sala.pin)}:null});
if(tvChannel)tvChannel.onmessage=e=>{if(e.data&&e.data.type==='hello'&&holdsState())tvChannel.postMessage(tvPayload())};
const tvUrl=()=>new URL('tv.html',location.href).href+(net==='host'&&sala?'?sala='+sala.pin:'');
// Presentation API: Chrome renders tv.html itself and streams it to the Chromecast (no Google Cast app to register).
// It needs a secure context: https (GitHub Pages) or http://localhost, not http://192.168.x.x.
let tvRequest=null;
if('PresentationRequest'in window&&isSecureContext){try{tvRequest=new PresentationRequest([tvUrl()]);navigator.presentation.defaultRequest=tvRequest}catch(e){tvRequest=null}}
const isAndroid=/Android/i.test(navigator.userAgent),isIOS=/iPhone|iPad/i.test(navigator.userAgent);
$('tvBtn').onclick=()=>{
 const canCast=!!tvRequest&&!isAndroid&&!isIOS,room=net==='host'&&sala;
 let html='<p>Muestra en grande la carta cantada, las cartas que salieron, la bolsa, los premios, los jugadores, las rifas y el ganador.</p>';
 if(room)html+='<p><b>Opción 1 · En el navegador de la TV</b> (o en otra computadora): abra esta dirección o escanee el código. Se conecta sola a la sala '+sala.pin+', sin cables.</p><div class="room-qr">'+qrSvg(tvUrl())+'</div><input id="tvLink" readonly value="'+safe(tvUrl())+'"><button class="secondary full" id="tvCopy">Copiar dirección</button>';
 else if(net!=='server')html+='<p>Cree una sala (<b>👥 Jugar con otros</b>) para poder abrir la pantalla TV en el navegador de la TV o en otro dispositivo.</p>';
 html+='<p><b>'+(room?'Opción 2 · ':'')+'Chromecast</b>: '+(canCast?'</p><button class="primary" id="tvCast">Enviar a la TV (Chromecast)</button>':isAndroid?'desde Android no se puede enviar una página al Chromecast. Use la opción 1, o en el celular: <b>Ajustes rápidos → Transmitir pantalla</b> (o la app Google Home → Transmitir pantalla) con la pantalla TV abierta.</p>':isIOS?'el iPhone no envía al Chromecast. Use la opción 1.</p>':navigator.brave?'Brave trae el envío apagado: active <b>brave://settings/extensions → Media Router</b> y reinicie, o use Google Chrome.</p>':'use Google Chrome o Edge en una computadora.</p>');
 html+='<button class="secondary full" id="tvOpen">Abrir pantalla TV aquí</button>';
 modal('📺 Pantalla para la TV',html);
 if($('tvCopy'))$('tvCopy').onclick=()=>copyText($('tvLink').value);
 if($('tvCast'))$('tvCast').onclick=()=>tvRequest.start().then(()=>{close();notify('Pantalla enviada a la TV')}).catch(e=>{if(e.name==='NotAllowedError'||e.name==='AbortError')return notify('Envío cancelado');castHelp()});
 $('tvOpen').onclick=()=>{window.open(tvUrl(),'loteria-tv');close()};
};

// PWA: instalar y abrir sin conexión. Solo en https o localhost (lo exige el navegador).
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});

// Shown when the browser finds no Chromecast. Brave ships with casting (Media Router) turned off.
function castHelp(){
 modal('No se encontró ninguna TV','<p>Revise, en este orden:</p><ol>'+(navigator.brave?'<li><b>Está usando Brave</b>, que trae el envío apagado: abra <code>brave://settings/extensions</code>, active <b>Media Router</b> y reinicie. O use Google Chrome.</li>':'')+'<li>La TV debe tener <b>Chromecast o Google TV</b>. Las Samsung y LG sin Chromecast no aparecen.</li><li>Esta computadora y la TV en el <b>mismo WiFi</b> (no la red de invitados) y sin VPN.</li><li>Pruebe desde el menú del navegador: <b>⋮ → Enviar…</b>. Si ahí tampoco aparece, el problema es de red o del navegador.</li></ol><p>Alternativa sin Chromecast: abra la pantalla TV en el <b>navegador de la TV</b> con la dirección de la sala (botón 📺).</p>');
}

const unit=k=>(state.game==='bingo'?'bola':'carta')+(k===1?'':'s');

// ---- MODO ANFITRIÓN: panel para la laptop con todo lo que el anfitrión controla en una sola vista.
// Remembered on this device (the host's laptop), across tabs and browser restarts.
let hostMode=localStorage.getItem('loteriaHostMode')==='1';
const canHost=()=>state.isHost&&net!=='guest';
function setHostMode(on){hostMode=on;localStorage.setItem('loteriaHostMode',on?'1':'0');render()}
$('hostModeBtn').onclick=()=>setHostMode(!hostMode);
['hvGame','hvMode'].forEach(k=>$(k).innerHTML=$(k==='hvGame'?'game':'mode').innerHTML);
$('hvGame').onchange=e=>act({type:'game',game:e.target.value});$('hvMode').onchange=e=>act({type:'mode',mode:e.target.value});
// In host mode the laptop is just the host's screen: the host doesn't play unless they tick the box (remembered here).
const hostPlaysPref=()=>localStorage.getItem('loteriaHostPlays')==='1';
$('hvHostPlays').onchange=e=>{localStorage.setItem('loteriaHostPlays',e.target.checked?'1':'0');act({type:'hostPlays',on:e.target.checked})};
let syncingHost=false;
// Applies the preference whenever it can (before the first card of a round), e.g. right after "Nueva ronda".
function syncHostPlays(){if(syncingHost||busy||state.drawn.length||!!state.hostPlays===hostPlaysPref())return;syncingHost=true;setTimeout(()=>act({type:'hostPlays',on:hostPlaysPref()}).finally(()=>syncingHost=false),0)}
$('hvDraw').onclick=()=>$('drawBtn').click();$('hvRepeat').onclick=()=>$('repeatBtn').click();$('hvAuto').onclick=()=>$('autoBtn').click();
$('hvInterval').onchange=e=>{$('interval').value=e.target.value;$('interval').onchange()};
$('hvPrizeCfg').onclick=prizeConfig;$('hvTv').onclick=()=>$('tvBtn').click();$('hvNewRound').onclick=()=>$('newRound').click();
$('hvPrizes').onclick=e=>{const b=e.target.closest('[data-raffle]');if(b)openRaffle(b.dataset.raffle)};
$('hvRoom').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='hvCreate')startHost(P2P.newPin());else if(b.id==='hvResume'){const v=savedHost();full=Lottery.migrate(v.full);id=v.id;sessionStorage.setItem('loteriaId',id);startHost(v.pin,true)}else if(b.id==='hvCopy')copyText(joinUrl(sala.pin));else if(b.id==='hvRoomMore')room()};
function renderHost(){
 const show=hostMode&&canHost();
 $('hostModeBtn').hidden=!canHost();$('hostModeBtn').textContent=show?(state.me?'← Ver mi cartón':'← Salir del modo anfitrión'):'🎛 MODO ANFITRIÓN';
 applySavedCarry();
 document.body.classList.toggle('host-mode',show);$('hostView').hidden=!show;if(!show)return;syncHostPlays();
 const game=state.game||'loteria',n=state.drawn.length,last=state.drawn.at(-1),total=totalItems(),ended=cantDraw(),a=state.alert;
 $('hvCallerTitle').textContent=game==='ultima'?'La mesa':game==='b21'?'La banca':game==='parchis'?'El dado':game==='basta'?'La letra':game==='bingo'?'La bola':'La carta';$('hvCount').textContent=game==='ultima'?(state.ultima.deck||0)+' en mazo':game==='b21'?'Mano '+(state.b21.hand||0):game==='parchis'?Math.max(0,n-1)+' tiros':n+' / '+total;$('hvProgress').style.width=(n/total*100)+'%';
 if($('hvCurrent').dataset.k!==game+':'+last){$('hvCurrent').dataset.k=game+':'+last;$('hvCurrent').innerHTML=last?Items.item(game,last):Items.back(game)}
 $('hvCaption').textContent=last?Items.caption(game,last):'Pulse «Sacar» para empezar la ronda.';
 $('hvDraw').disabled=ended;$('hvDraw').textContent=(ended&&(game==='loteria'||game==='bingo'))?'Ronda finalizada':drawLabel(game);$('hvAuto').disabled=ended;$('hvAuto').textContent=auto?'Ⅱ Pausar':'▶ Auto';$('hvRepeat').disabled=!last;$('hvInterval').value=$('interval').value;
 $('hvHistory').classList.toggle('bingo',game==='bingo');$('hvHistory').innerHTML=game==='bingo'?'<div class="hv-recent">'+[...state.drawn].reverse().slice(0,5).map(c=>Items.ball(c)).join('')+'</div>'+Items.board75(state.drawn):[...state.drawn].reverse().slice(0,10).map(c=>Items.item(game,c)).join('');
 $('hvAlert').hidden=!(a&&a.away<=2);if(a&&a.away<=2)$('hvAlert').innerHTML='⚠ <b>'+safe(a.name)+'</b> está a '+(a.away?a.away+' '+unit(a.away):'0 '+unit(0)+' (puede cantar ya)')+' de ganar. Quedan <b>'+a.pending+'</b> rifa(s): hágalas ahora o pasarán acumuladas.';
 // Room box: PIN + QR so people can join straight from the laptop screen.
 const roomKey=net+':'+(sala?sala.pin+sala.status:'')+':'+(savedHost()?savedHost().pin:'');
 if($('hvRoom').dataset.k!==roomKey){$('hvRoom').dataset.k=roomKey;$('hvRoom').innerHTML=net==='host'?'<div class="hv-room"><div class="room-qr">'+qrSvg(joinUrl(sala.pin))+'</div><div><small>PIN de la sala</small><div class="room-pin">'+sala.pin.replace(/(\d{3})(\d{3})/,'$1 $2')+'</div><p>Escaneen el código o abran la página y escriban el PIN.'+(sala.status!=='open'?' <b>(conectando…)</b>':'')+'</p><div class="room-actions"><button class="secondary" id="hvCopy">Copiar enlace</button><button class="secondary" id="hvRoomMore">Más opciones</button></div></div></div>':net==='server'?'<p>Sala LAN: los jugadores abren <b>'+safe(location.origin)+'</b> en el mismo WiFi.</p>':(savedHost()?'<p>Tiene una sala guardada en esta computadora.</p><button class="primary" id="hvResume">Recuperar sala '+savedHost().pin+'</button><p><small>O empiece una nueva (los jugadores tendrán que entrar con el PIN nuevo):</small></p><button class="secondary full" id="hvCreate">Crear sala nueva</button>':'<p>Todavía no hay sala. Créela para que los jugadores entren desde sus celulares con un QR o PIN.</p><button class="primary" id="hvCreate">Crear sala</button>')}
 $('hvPlayerCount').textContent=state.players.length;
 $('hvPlayers').innerHTML=state.players.map(x=>'<tr><td><b>'+safe(x.name)+'</b>'+(x.drinking?' <span class="drinks">🍺'+(x.drinks||'')+'</span>':'')+(x.isHost?' <small>anfitrión</small>':'')+'</td><td>'+(x.away==null?'—':'<span class="away'+(x.away<=1?' hot':'')+'">'+(x.away?'a '+x.away+' '+unit(x.away):'¡completo!')+'</span>')+'</td><td>'+x.marked+'</td><td>'+(x.wins||'')+'</td><td>'+(x.prizes||'')+'</td><td>'+(x.earned?money(x.earned):'')+'</td></tr>').join('')||'<tr><td colspan="6">Nadie ha entrado todavía.</td></tr>';
 $('hvRound').textContent='Ronda '+state.round;$('hvGame').value=game;$('hvMode').value=state.mode;$('hvGame').disabled=$('hvMode').disabled=$('hvHostPlays').disabled=!!n;$('hvHostPlays').checked=state.drawn.length?!!state.hostPlays:hostPlaysPref();
 $('hvPot').innerHTML=$('pot').innerHTML||'<b>'+money(state.pot.cents)+'</b> en la bolsa';
 $('hvPrizes').innerHTML=state.prizes.map(z=>{const can=z.key!=='first'&&!z.awarded&&(z.kind!=='cash'||z.amount>0)&&!(state.guess&&state.guess.open);return '<div class="prize'+(z.awarded?' done':'')+'"><div><b>'+safe(z.label)+(z.key==='first'?' · '+safe(state.word||''):'')+'</b>'+(z.carried?'<span class="tag">acumulado</span>':'')+'<small>'+(z.awarded?'🏅 '+z.winners.map(w=>safe(w.name)).join(', '):z.key==='first'?'Gana quien presione primero':z.kind==='cash'&&!z.amount?'Se activa con 3 jugadores o más':'Pendiente')+'</small></div><span class="amount">'+(z.kind==='cash'?money(z.amount):'🎁')+'</span>'+(can?'<button class="subtle" data-raffle="'+safe(z.key)+'">Rifar</button>':'')+'</div>'}).join('')+(state.guess&&state.guess.open?'<button class="primary full" onclick="document.getElementById(\'guessBtn\').click()">🎁 Rifa abierta: revelar ('+state.guess.answered+'/'+state.guess.total+')</button>':'');
}
// Open the raffle dialog with a given prize already chosen.
function openRaffle(key){$('guessBtn').onclick();const sel=$('guessPrize');if(sel){sel.value=key}}

// ---- Votación de juego: el anfitrión la abre antes de la ronda; cada jugador vota en su celular.
const GAME_ICON={loteria:'🎴',bingo:'🔴',basta:'⏱',parchis:'🎲',ultima:'🃏',b21:'💰'};
let voteShown='';
function votePhase(v){return !v?'':v.open?(state.me&&!v.myVote?'ask':'wait'):v.result?'result':''}
const voteBars=v=>'<div class="vote-bars">'+Object.entries(Lottery.games).map(([g,n])=>{const c=v.result?v.result.counts[g]:v.counts[g],t=Math.max(1,v.voted||Object.values(v.counts).reduce((a,b)=>a+b,0));return '<div class="vote-bar'+(v.result&&v.result.game===g?' win':'')+'"><span>'+GAME_ICON[g]+' '+n+'</span><div><i style="width:'+(c/t*100)+'%"></i></div><b>'+c+'</b></div>'}).join('')+'</div>';
function voteModal(v,phase){
 if(phase==='ask'){modal('🗳 ¿Qué jugamos?','<div class="vote-timer" data-vote-timer></div><p style="text-align:center">Vote por el juego de esta ronda:</p><div class="vote-choices">'+Object.entries(Lottery.games).map(([g,n])=>'<button class="vote-choice" data-vote="'+g+'"><span>'+GAME_ICON[g]+'</span>'+n+'</button>').join('')+'</div>');
  $('modalBody').onclick=e=>{const b=e.target.closest('[data-vote]');if(b){$('modalBody').onclick=null;act({type:'vote',game:b.dataset.vote})}}}
 else if(phase==='wait'){modal('🗳 ¿Qué jugamos?','<div class="vote-timer" data-vote-timer></div>'+(v.myVote?'<p style="text-align:center">Usted votó por <b>'+Lottery.games[v.myVote]+'</b>.</p>':'')+'<div id="voteLive">'+voteBars(v)+'</div><p style="text-align:center" id="voteCount">'+v.voted+' de '+v.total+' han votado</p>'+(state.isHost?'<button class="primary" id="voteClose">Cerrar votación</button><button class="secondary full" id="voteCancel">Cancelar votación</button>':'<p style="text-align:center"><small>Se cierra sola cuando voten todos o al terminar el tiempo.</small></p>'));
  if($('voteClose'))$('voteClose').onclick=()=>act({type:'voteClose'});if($('voteCancel'))$('voteCancel').onclick=()=>{close();act({type:'voteCancel'})}}
 else if(phase==='result'){const r=v.result;modal('🗳 Resultado','<div class="win-icon">'+GAME_ICON[r.game]+'</div><div class="win">¡Jugamos '+Lottery.games[r.game]+'!</div>'+(r.none?'<p style="text-align:center">Nadie votó a tiempo: seguimos con este juego.</p>':r.tie?'<p style="text-align:center">Hubo empate y se sorteó.</p>':'')+voteBars(v)+(canHost()&&!state.drawn.length?'<p class="vote-timer" id="autoStartMsg">La ronda empieza sola en <b id="autoStartLeft">5</b> s…</p><button class="primary" id="voteGo">Empezar ya</button><button class="secondary full" id="voteNoStart">No empezar todavía</button>':'<button class="primary" id="voteOk">¡A jugar!</button>'));
  if($('voteOk'))$('voteOk').onclick=close;if($('voteGo'))$('voteGo').onclick=()=>startRoundNow(v.seq);if($('voteNoStart'))$('voteNoStart').onclick=()=>{autoStart=null;close()};
  if(canHost()&&!state.drawn.length&&autoStartSeq!==v.seq){autoStartSeq=v.seq;autoStart={seq:v.seq,at:Date.now()+5000}}
  if(ready)confetti(80)}
}
function renderVote(){
 const v=state.vote,phase=votePhase(v),host=canHost(),before=!state.drawn.length,open=v&&v.open;if(open)voteAnchor=Date.now();
 $('voteBtn').hidden=!(lan&&host&&before);$('voteBtn').textContent=open?'🗳 Votación abierta ('+v.voted+'/'+v.total+')':'🗳 Votar juego';
 $('hvVote').hidden=!(lan&&before);$('hvVote').textContent=open?'🗳 Votación abierta: '+v.voted+' de '+v.total+' — ver':'🗳 Que voten: ¿Lotería o Bingo?';
 if(phase==='wait'&&$('voteLive')){$('voteLive').innerHTML=voteBars(v);$('voteCount').textContent=v.voted+' de '+v.total+' han votado'}
 const key=phase?v.seq+':'+phase:'';
 if(key!==voteShown){const first=!ready;voteShown=key;if(phase&&!(first&&phase==='result'))voteModal(v,phase);else if(!phase&&$('voteLive'))close()}
}
const openVote=()=>{const v=state.vote;if(v&&v.open)return voteModal(v,votePhase(v));if(!state.players.length)return notify('Todavía no hay jugadores en la sala');act({type:'voteStart'})};
$('voteBtn').onclick=openVote;$('hvVote').onclick=openVote;

// Vote countdown (1 minute) and automatic round start. `left` is a duration from whoever runs the engine, so it
// works even if phones' clocks disagree; it's re-anchored each time a new view arrives.
let voteAnchor=0,voteClosing=0,autoStart=null,autoStartSeq=0;
const voteLeft=()=>{const v=state.vote;return v&&v.open?Math.max(0,v.left-(Date.now()-voteAnchor)):0};
function startRoundNow(seq){autoStart=null;close();if(state.drawn.length||!canHost())return;
 // Modo Bebedor: the round's drinking rule is voted first; the round starts right after.
 if(state.drink&&state.drink.needsRule){autoAfterDrink=true;return}
 if(state.game==='parchis'){act({type:'draw'});return}if(!auto)startAuto()}
setInterval(()=>{
 const v=state.vote;
 if(v&&v.open){const ms=voteLeft(),sec=Math.ceil(ms/1000);document.querySelectorAll('[data-vote-timer]').forEach(el=>{el.innerHTML='⏱ <b>'+sec+'</b> s para votar';el.classList.toggle('hot',sec<=10)});
  // The host (or the device running the engine) closes the vote when time is up.
  if(canHost()&&ms<=0&&Date.now()-voteClosing>3000){voteClosing=Date.now();act({type:'voteClose'})}}
 if(autoStart){const left=Math.ceil((autoStart.at-Date.now())/1000);if($('autoStartLeft'))$('autoStartLeft').textContent=Math.max(0,left);if(left<=0){const seq=autoStart.seq;autoStart=null;startRoundNow(seq)}}
},250);

// ---- Pausa: congela el juego y lo avisa en todas las pantallas (celulares y TV).
let pauseAnchor=0,pauseElapsed=0,resumeAuto=false;
const fmtTime=ms=>{const t=Math.floor(ms/1000);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
$('hvPause').onclick=()=>{
 if(state.paused)return act({type:'resume'});
 modal('⏸ Pausar juego','<p>Se detienen las cartas, las rifas y el botón para cantar. Todos verán el aviso en su pantalla.</p><label for="pauseMsg">Mensaje (opcional)</label><input id="pauseMsg" maxlength="80" placeholder="Volvemos después de la cena"><button class="primary" id="pauseGo">Pausar</button>');
 const go=()=>{resumeAuto=!!auto;stopAuto();close();act({type:'pause',msg:$('pauseMsg').value})};$('pauseGo').onclick=go;$('pauseMsg').onkeydown=e=>{if(e.key==='Enter')go()}};
function renderPause(){
 const p=state.paused,ov=$('pauseOverlay');$('hvPause').textContent=p?'▶ Reanudar juego':'⏸ Pausar juego';
 if(!p){if(!ov.hidden){ov.hidden=true;if(canHost()&&resumeAuto&&!state.winner){resumeAuto=false;startAuto()}}return}
 if(auto)stopAuto();pauseAnchor=Date.now();pauseElapsed=p.elapsed;
 if(ov.hidden){close();ov.innerHTML='<div class="pause-box"><div class="pause-icon">⏸</div><h2>Juego en pausa</h2>'+(p.msg?'<p class="pause-msg">'+safe(p.msg)+'</p>':'')+'<p>Lleva <b id="pauseClock">0:00</b> en pausa</p>'+(canHost()?'<button class="primary" id="pauseResume">▶ Reanudar juego</button>':'<p><small>El anfitrión reanudará el juego.</small></p>')+'</div>';ov.hidden=false;if($('pauseResume'))$('pauseResume').onclick=()=>act({type:'resume'})}
}
setInterval(()=>{const c=$('pauseClock');if(c&&state.paused)c.textContent=fmtTime(pauseElapsed+Date.now()-pauseAnchor)},500);

// ---- Finalizar: resumen para todos; el acumulado no entregado se guarda en esta laptop para la próxima noche.
const carryTotal=c=>c?c.first+c.second+c.third:0;
const carryText=c=>{const parts=[];if(carryTotal(c))parts.push(money(carryTotal(c))+' ('+[['first','1er'],['second','2do'],['third','3er']].filter(([k])=>c[k]).map(([k,n])=>n+' '+money(c[k])).join(', ')+')');if(c&&c.items.length)parts.push(c.items.map(safe).join(', '));return parts.join(' + ')};
$('hvFinish').onclick=()=>{
 const pend=state.prizes.filter(z=>!z.awarded&&(z.kind!=='cash'||z.amount>0));
 modal('🏁 Finalizar juego','<p>Se mostrará a todos el resumen de la noche y nadie podrá seguir jugando en esta sala.</p>'+(pend.length?'<p>Lo que no se entregó <b>se guarda para la próxima noche</b> en esta computadora: '+pend.map(z=>safe(z.label)+(z.kind==='cash'?' '+money(z.amount):'')).join(', ')+'.</p>':'')+'<button class="primary" id="finishGo">Finalizar y mostrar resumen</button>');
 $('finishGo').onclick=()=>{stopAuto();close();act({type:'finish'})}};
function renderFinish(){
 const f=state.finished,ov=$('finishOverlay');
 if(!f){if(!ov.hidden){ov.hidden=true;if(canHost())localStorage.removeItem('loteriaCarry')}return}
 // The device running the game keeps the leftover for the next room it creates.
 if(canHost()&&holdsState())localStorage.setItem('loteriaCarry',JSON.stringify(f.carry));
 if(!ov.hidden)return;close();stopAuto();
 const rows=f.players.map((p,i)=>'<tr'+(p.isMe?' class="me"':'')+'><td>'+(i===0&&p.earned?'👑 ':'')+safe(p.name)+(p.isMe?' (usted)':'')+'</td><td>'+(p.wins||'')+'</td><td>'+(p.prizes||'')+'</td><td><b>'+(p.earned?money(p.earned):'—')+'</b></td></tr>').join('');
 ov.innerHTML='<div class="finish-box"><div class="pause-icon">🏁</div><h2>¡Gracias por jugar!</h2><p>'+f.rounds+' ronda'+(f.rounds>1?'s':'')+'</p><table class="hv-table"><thead><tr><th>Jugador</th><th>🏆</th><th>🎁</th><th>Ganado</th></tr></thead><tbody>'+(rows||'<tr><td colspan="4">Sin jugadores</td></tr>')+'</tbody></table>'
  +(f.history.length?'<details class="prize-history" open><summary>Premios entregados</summary>'+f.history.map(h=>'<p>Ronda '+h.round+' · '+safe(h.label)+(h.amount!=null?' '+money(h.amount):'')+': <b>'+h.winners.map(safe).join(', ')+'</b></p>').join('')+'</details>':'')
  +(carryText(f.carry)?'<p class="carry-note">💰 Acumulado para la próxima noche: <b>'+carryText(f.carry)+'</b></p>':'')
  +(canHost()?'<div class="hv-buttons"><button class="secondary" id="finishUndo">↩ Seguir jugando</button><button class="primary" id="finishClose">Cerrar sala</button></div>':'')+'</div>';
 ov.hidden=false;confetti(160);
 if($('finishUndo'))$('finishUndo').onclick=()=>act({type:'unfinish'});
 if($('finishClose'))$('finishClose').onclick=()=>{if(net==='host'){P2P.leave();localStorage.removeItem('loteriaHost')}net=null;lan=false;sala=null;full=Lottery.create(id);changed();$('finishOverlay').hidden=true;render();notify(carryText(f.carry)?'Sala cerrada. El acumulado queda guardado para la próxima noche.':'Sala cerrada.')};
}
// A new room picks up the saved leftover before its first round starts.
let carryApplying=false;
function applySavedCarry(){
 if(carryApplying||net!=='host'||state.finished||state.drawn.length||busy)return;let c=null;try{c=JSON.parse(localStorage.getItem('loteriaCarry'))}catch(e){}
 if(!c||(!carryTotal(c)&&!c.items.length))return;carryApplying=true;
 setTimeout(async()=>{if(await act({type:'carryIn',carry:c})&&!state.finished){localStorage.removeItem('loteriaCarry');notify('Se sumó el acumulado de la noche anterior: '+carryText(c).replace(/<[^>]+>/g,''))}carryApplying=false},0);
}

// ---- Configuración de BASTA en el panel (antes de la primera letra de la partida).
function renderBastaCfg(){
 const box=$('hvBastaCfg');if(!box)return;const b=state.basta,show=!!b&&canHost()&&!state.drawn.length;box.hidden=!show;if(!show){box.dataset.k='';return}
 const k=b.cats.join('|')+b.maxLetters+b.seconds;if(box.dataset.k===k)return;box.dataset.k=k;
 box.innerHTML='<label for="bcCats">Categorías de Basta <small>(una por línea)</small></label><textarea id="bcCats" rows="5">'+b.cats.map(safe).join('\n')+'</textarea><div class="hv-config"><label for="bcLetters">Letras</label><select id="bcLetters">'+[3,5,7,10].map(v=>'<option'+(v===b.maxLetters?' selected':'')+'>'+v+'</option>').join('')+'</select><label for="bcSecs">Tiempo</label><select id="bcSecs">'+[60,90,120,180].map(v=>'<option value="'+v+'"'+(v===b.seconds?' selected':'')+'>'+(v/60>=1&&v%60===0?v/60+' min':v+' s')+'</option>').join('')+'</select></div><button class="secondary full" id="bcSave">Guardar configuración de Basta</button>';
 $('bcSave').onclick=()=>act({type:'bastaConfig',cats:$('bcCats').value.split('\n'),maxLetters:+$('bcLetters').value,seconds:+$('bcSecs').value}).then(()=>notify('Configuración de Basta guardada'));
}
