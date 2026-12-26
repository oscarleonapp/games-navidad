// ---- MODO BEBEDOR: el anfitrión lo activa; cada jugador decide si se anota; antes de cada ronda se vota la regla.
// Usa lo que define app.js: state, act, $, safe, canHost, modal, close, notify, confetti, startRoundNow.
const DRINK_HELP={
 hit:{ultima:'Toma a quien le hacen robar con +2 o +4.',b21:'Toma quien se pasa de 21.',loteria:'Toma a quien le sale la carta en su cartón.',bingo:'Toma a quien le sale el número en su cartón.',basta:'Toma quien deja categorías vacías.',parchis:'Toma el equipo al que le comen una ficha.'},
 miss:{ultima:'Toma a quien atrapan sin decir ¡Última!',b21:'Toman los que pierden contra la banca.',loteria:'Cada 5 cartas, toman los que no marcaron ninguna.',bingo:'Cada 5 bolas, toman los que no marcaron ninguna.',basta:'Toma quien hizo menos puntos en la letra.',parchis:'Toma quien saca 1 en el dado.'},
 winner:{ultima:'Al final, el ganador y el que tiene más cartas.',b21:'En cada mano, el que más ganó y el que más perdió.',loteria:'Al final, brindan el ganador y el que quedó más lejos.',bingo:'Al final, brindan el ganador y el que quedó más lejos.',basta:'En cada letra brindan el mejor y el peor.',parchis:'Al final brindan el equipo ganador y el último.'}};
const drinkHelp=r=>(DRINK_HELP[r]||{})[state.game||'loteria']||'';
let drinkVoteShown='',drinkSeen=null,drinkAnchor=0,drinkVoteAsked=0,drinkClosing=0,autoAfterDrink=false;

// Host controls in the host panel.
function renderDrinkHost(){
 const box=$('hvDrink');if(!box)return;const d=state.drink;box.hidden=!lan||!canHost();if(box.hidden)return;
 const k=JSON.stringify([d&&d.on,d&&d.ruleName,d&&d.needsRule,d&&d.opted,d&&d.vote&&d.vote.open,state.drawn.length]);if(box.dataset.k===k)return;box.dataset.k=k;
 box.innerHTML='<label class="hv-check drink-toggle"><input type="checkbox" id="hvDrinkOn"'+(d&&d.on?' checked':'')+'> 🍺 <b>Modo Bebedor</b></label>'
  +(d&&d.on?'<p class="hv-note">'+d.opted+' jugador'+(d.opted===1?'':'es')+' anotado'+(d.opted===1?'':'s')+'. '+(d.ruleName?'Regla de esta ronda: <b>'+safe(d.ruleName)+'</b>.':'La regla se vota antes de empezar la ronda.')+'</p>'
   +(!state.drawn.length?'<div class="hv-buttons"><button class="secondary" id="hvDrinkVote">🗳 Votar regla</button><select id="hvDrinkRule"><option value="">o elegir…</option>'+Object.entries(Lottery.drinkRules).map(([r,n])=>'<option value="'+r+'">'+safe(n)+'</option>').join('')+'</select></div>':''):'<p class="hv-note">Cada jugador decide en su celular si participa; quien no quiera, no toma.</p>');
 $('hvDrinkOn').onchange=e=>act({type:'drinkMode',on:e.target.checked});
 if($('hvDrinkVote'))$('hvDrinkVote').onclick=()=>{const v=d.vote;if(v&&v.open)return drinkVoteModal(v,drinkPhase(v));act({type:'drinkVoteStart'})};
 if($('hvDrinkRule'))$('hvDrinkRule').onchange=e=>{if(e.target.value)act({type:'drinkRule',rule:e.target.value})};
}
// Player: join/leave, plus a header chip while the mode is on.
function renderDrinkPlayer(){
 const d=state.drink,btn=$('drinkBtn');if(!btn)return;const show=lan&&d&&d.on&&!!state.me;btn.hidden=!show;
 if(!show)return;btn.classList.toggle('on',d.myOpt);btn.title=d.myOpt?'Está en el Modo Bebedor ('+d.myCount+' tragos)':'Modo Bebedor: no participa';
 // Ask once each time the host turns the mode on.
 const askKey='drinkAsked:'+(sala?sala.pin:'')+':'+state.round;
 // Only mark it as asked once the invitation is really on screen (another dialog may have taken the spot).
 if(!d.myOpt&&!sessionStorage.getItem(askKey)&&!$('modal').open&&!(d.vote&&d.vote.open)){drinkOptModal();if($('modal').open&&$('drinkYes'))sessionStorage.setItem(askKey,'1')}
}
function drinkOptModal(){
 const d=state.drink;modal('🍺 Modo Bebedor','<p style="text-align:center">El anfitrión activó el <b>Modo Bebedor</b>. Si se anota, el juego le avisará cuando le toque un trago. Puede decir «Paso» cuando quiera.</p><div class="vote-choices"><button class="vote-choice" id="drinkYes"><span>🍺</span>Me anoto</button><button class="vote-choice" id="drinkNo"><span>🥤</span>No, gracias</button></div><p style="text-align:center"><small>Tome con responsabilidad: agua o refresco también cuentan, y nadie está obligado.</small></p>');
 $('drinkYes').onclick=()=>{close();act({type:'drinkOpt',on:true})};$('drinkNo').onclick=()=>{close();if(d.myOpt)act({type:'drinkOpt',on:false})};
}
$('drinkBtn').onclick=drinkOptModal;

// Rule vote (30 s), same pattern as the game vote.
const drinkPhase=v=>!v?'':v.open?(state.me&&!v.myVote?'ask':'wait'):v.result?'result':'';
const drinkBars=v=>'<div class="vote-bars">'+Object.entries(Lottery.drinkRules).map(([r,n])=>{const c=v.result?v.result.counts[r]:v.counts[r],t=Math.max(1,v.voted);return '<div class="vote-bar'+(v.result&&v.result.rule===r?' win':'')+'"><span>'+safe(n)+'</span><div><i style="width:'+(c/t*100)+'%"></i></div><b>'+c+'</b></div>'}).join('')+'</div>';
function drinkVoteModal(v,ph){
 if(ph==='ask'){modal('🍺 ¿Quién toma esta ronda?','<div class="vote-timer" data-drink-timer></div><div class="drink-rules">'+Object.entries(Lottery.drinkRules).map(([r,n])=>'<button class="drink-rule" data-drule="'+r+'"><b>'+safe(n)+'</b><small>'+safe(drinkHelp(r))+'</small></button>').join('')+'</div>');
  $('modalBody').onclick=e=>{const b=e.target.closest('[data-drule]');if(b){$('modalBody').onclick=null;act({type:'drinkVote',rule:b.dataset.drule})}}}
 else if(ph==='wait'){modal('🍺 ¿Quién toma esta ronda?','<div class="vote-timer" data-drink-timer></div><div id="drinkLive">'+drinkBars(v)+'</div><p style="text-align:center" id="drinkCount">'+v.voted+' de '+v.total+' han votado</p>'+(canHost()?'<button class="secondary full" id="drinkCloseNow">Cerrar votación</button>':''));
  if($('drinkCloseNow'))$('drinkCloseNow').onclick=()=>{drinkClosing=0;act({type:'drinkVoteClose'})}}
 else if(ph==='result'){const r=v.result;modal('🍺 Regla de la ronda','<div class="win">'+safe(Lottery.drinkRules[r.rule])+'</div><p style="text-align:center">'+safe(drinkHelp(r.rule))+(r.none?'<br><small>Nadie votó: se sorteó.</small>':'')+'</p>'+drinkBars(v)+'<button class="primary" id="drinkOk">¡Salud!</button>');$('drinkOk').onclick=close;if(ready)confetti(60)}
}
function renderDrinkVote(){
 const d=state.drink,v=d&&d.vote,ph=drinkPhase(v);if(v&&v.open)drinkAnchor=Date.now();
 if(ph==='wait'&&$('drinkLive')){$('drinkLive').innerHTML=drinkBars(v);$('drinkCount').textContent=v.voted+' de '+v.total+' han votado'}
 const key=ph?v.seq+':'+ph:'';if(key!==drinkVoteShown){const first=!ready;drinkVoteShown=key;if(ph&&!(first&&ph==='result'))drinkVoteModal(v,ph)}
 // The host's device opens the vote by itself when a round is about to start without a rule.
 if(canHost()&&d&&d.on&&d.needsRule&&!state.drawn.length&&!(v&&v.open)&&!(state.vote&&state.vote.open)&&state.players.length&&drinkVoteAsked!==state.round&&!state.paused&&!state.finished){drinkVoteAsked=state.round;setTimeout(()=>act({type:'drinkVoteStart'}),300)}
 if(autoAfterDrink&&d&&!d.needsRule){autoAfterDrink=false;setTimeout(()=>startRoundNow(),1500)}
}
// Someone has to drink: a big "¡Salud!" for them, a toast for everyone else.
function renderDrinkEvents(){
 const d=state.drink;if(!d||!d.events.length){if(drinkSeen==null)drinkSeen=0;return}
 const last=d.events[d.events.length-1].seq;if(drinkSeen==null){drinkSeen=last;return}if(last<=drinkSeen)return;
 const fresh=d.events.filter(e=>e.seq>drinkSeen);drinkSeen=last;
 const mine=fresh.find(e=>e.me);
 if(mine&&!$('modal').open){modal('🍺 ¡Salud!','<div class="win-icon">🍺</div><div class="win">¡Le toca un trago!</div><p style="text-align:center">'+safe(mine.reason)+'</p><div class="hv-buttons"><button class="primary" id="drinkDone">🍺 ¡Salud!</button><button class="secondary" id="drinkPass">🥤 Paso</button></div>');$('drinkDone').onclick=close;$('drinkPass').onclick=close;if(navigator.vibrate&&navigator.userActivation&&navigator.userActivation.hasBeenActive)navigator.vibrate(200)}
 else fresh.forEach(e=>notify('🍺 Toma'+(e.names.length>1?'n':'')+': '+e.names.join(', ')+' — '+e.reason));
}
setInterval(()=>{
 const d=state.drink,v=d&&d.vote;if(!v||!v.open)return;const ms=Math.max(0,v.left-(Date.now()-drinkAnchor));
 document.querySelectorAll('[data-drink-timer]').forEach(el=>{el.innerHTML='⏱ <b>'+Math.ceil(ms/1000)+'</b> s para votar';el.classList.toggle('hot',ms<=10000)});
 if(canHost()&&ms<=0&&Date.now()-drinkClosing>3000){drinkClosing=Date.now();act({type:'drinkVoteClose'})}
},250);
function renderDrink(){renderDrinkHost();renderDrinkVote();renderDrinkEvents();renderDrinkPlayer()}
