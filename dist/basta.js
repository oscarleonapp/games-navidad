// ---- BASTA: pantalla del jugador (escribir, ¡BASTA!, revisar, puntajes) y controles del anfitrión.
// Usa lo que define app.js: state, act, $, safe, canHost, modal, notify, confetti, speak.
let bastaKey='',bastaAnchor=0,bastaSaveT=null,bastaClosing=0,bastaFlushed='';
const bastaLeft=k=>{const b=state.basta;return b?Math.max(0,b[k]-(Date.now()-bastaAnchor)):0};
const bastaFmt=ms=>{const t=Math.ceil(ms/1000);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const bastaNorm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
// The form lives in the host panel when the host plays in host mode, otherwise in the player view; only that one counts.
const bastaBox=()=>(typeof hostMode!=='undefined'&&hostMode&&canHost())?$('hvBasta'):$('bastaView');
// Answers currently typed in this phone's form (index of category -> text).
const bastaForm=()=>{const o={};bastaBox().querySelectorAll('[data-bcat]').forEach(el=>o[el.dataset.bcat]=el.value);return o};
const bastaComplete=()=>{const b=state.basta,L=bastaNorm(b.letter),f=bastaForm();return b.cats.every((c,i)=>{const t=bastaNorm(f[i]);return t&&t[0]===L})};
// Typing autosaves (debounced) so answers aren't lost if the phone locks or someone else says ¡BASTA!
function bastaSave(now){clearTimeout(bastaSaveT);const go=async()=>{if(!(await act({type:'bastaAnswer',answers:bastaForm()})))bastaSaveT=setTimeout(go,400)};if(now)go();else bastaSaveT=setTimeout(go,700)}

function bastaScores(b){
 return '<div class="b-scores"><h3>Puntos de la partida</h3>'+b.scores.map((x,i)=>'<div class="b-score'+(x.isMe?' me':'')+'"><span>'+(i===0&&x.score?'👑 ':'')+safe(x.name)+(x.isMe?' (usted)':'')+'</span><b>'+x.score+'</b>'+(x.last!=null?'<small>+'+x.last+'</small>':'')+'</div>').join('')+'</div>';
}
function bastaLast(b){
 if(!b.last)return '';
 return '<details class="b-last" open><summary>Resultados de la letra «'+safe(b.last.letter)+'»</summary><div class="b-table-wrap"><table class="hv-table"><thead><tr><th>Jugador</th>'+b.cats.map(c=>'<th>'+safe(c)+'</th>').join('')+'<th>Total</th></tr></thead><tbody>'
  +b.last.rows.map(r=>'<tr'+(r.isMe?' class="me"':'')+'><td><b>'+safe(r.name)+'</b></td>'+r.cells.map(c=>'<td class="pts-'+c.pts+'">'+(c.text?safe(c.text):'—')+' <small>'+c.pts+'</small></td>').join('')+'<td><b>'+r.total+'</b></td></tr>').join('')+'</tbody></table></div></details>';
}
function bastaHtml(){
 const b=state.basta,me=state.me,host=canHost(),n=b.lettersUsed;
 const head='<div class="b-head">'+(b.letter&&b.phase!=='idle'&&b.phase!=='done'?Items.tile(b.letter,'small'):'')+'<div><b>'+(b.phase==='done'?'Partida terminada':b.phase==='idle'?(n?'Letra '+n+' de '+b.maxLetters+' terminada':'Basta · '+b.maxLetters+' letras'):'Letra «'+safe(b.letter)+'» · '+n+' de '+b.maxLetters)+'</b><small data-basta-timer></small></div></div>';
 if(b.phase==='writing'||b.phase==='stopping'){
  if(!me)return head+'<p class="b-wait">Los jugadores están escribiendo… <b data-basta-count>'+b.answered+'</b> ya empezaron.</p>'+(host?'<button class="secondary full" id="bastaForce">Cerrar escritura ahora</button>':'');
  const mine=b.myAnswers||{};
  return head+'<p class="b-hint">Escriba una palabra que empiece con <b>«'+safe(b.letter)+'»</b> en cada categoría. El primero que termine presiona <b>¡BASTA!</b> y los demás tienen 5 segundos.</p><form class="b-form" id="bastaForm" autocomplete="off">'
   +b.cats.map((c,i)=>'<label><span>'+safe(c)+'</span><input data-bcat="'+i+'" maxlength="40" value="'+safe(mine[i]||'')+'" placeholder="'+safe(b.letter)+'…" autocapitalize="words"></label>').join('')
   +'</form><button class="claim b-stop" id="bastaStop" disabled>¡BASTA!</button>';
 }
 if(b.phase==='review'){
  return head+'<p class="b-hint">'+(me?'Marque las respuestas que <b>no valen</b> (no existen o no son de la categoría). Si más de la mitad la marca, vale 0.':'Los jugadores están revisando las respuestas.')+'</p><div class="b-review">'
   +b.review.map((rows,ci)=>'<div class="b-cat"><h4>'+safe(b.cats[ci])+'</h4>'+rows.map(r=>'<div class="b-ans'+(r.votes*2>state.players.length?' bad':'')+'"><span>'+(r.text?safe(r.text):'<i>vacía</i>')+' <small>'+safe(r.name)+'</small></span>'+(me&&!r.isMe&&r.text?'<button class="subtle'+(r.mine?' on':'')+'" data-bvote="'+r.ref+'|'+ci+'">✕ '+(r.votes||'')+'</button>':(r.votes?'<small class="b-votes">✕ '+r.votes+'</small>':''))+'</div>').join('')+'</div>').join('')
   +'</div>'+(host?'<button class="primary full" id="bastaScore">Calcular puntos</button>':'');
 }
 const end=b.phase==='done'?'<p class="b-hint">'+(state.winner?'Ganó <b>'+safe(state.winner.name)+'</b>.':'Nadie sumó puntos.')+(host?' Pulse «Nueva ronda» para otra partida.':'')+'</p>':'';
 return head+end+(b.phase==='idle'?'<p class="b-wait">'+(host?'Pulse <b>Sacar letra</b> para '+(n?'la siguiente letra':'empezar')+'.':'Esperando la '+(n?'siguiente ':'')+'letra…')+'</p>'+(host&&n?'<button class="secondary full" id="bastaEnd">Terminar partida ahora</button>':''):'')
  +bastaScores(b)+bastaLast(b)+(n?'':'<p class="b-cats-list">Categorías: '+b.cats.map(safe).join(' · ')+'</p>');
}
function renderBasta(){
 const b=state.basta,on=!!b;document.body.classList.toggle('game-basta',on);
 ['bastaView','hvBasta'].forEach(k=>{const el=$(k);if(el)el.hidden=!on});if(!on){bastaKey='';return}
 bastaAnchor=Date.now();
 // The form is built once per letter so re-renders never wipe what the player is typing.
 const key=b.phase+':'+b.letter+':'+state.round+':'+!!state.me+':'+canHost();
 const typing=b.phase==='writing'||b.phase==='stopping';
 if(key!==bastaKey||!typing){bastaKey=key;const html=bastaHtml(),box=bastaBox();['bastaView','hvBasta'].forEach(k=>{const el=$(k);if(el)el.innerHTML=el===box?html:''})}
 document.querySelectorAll('[data-basta-count]').forEach(el=>el.textContent=b.answered);
 const stop=bastaBox().querySelector('#bastaStop');if(stop){stop.disabled=b.phase!=='writing'||!bastaComplete()}
 if(b.phase==='stopping'&&bastaFlushed!==b.letter+state.round){bastaFlushed=b.letter+state.round;if(state.me)bastaSave(true)}
}
// Event delegation for both containers (player view and host panel).
document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.bcat!=null){const s=bastaBox().querySelector('#bastaStop');if(s)s.disabled=state.basta.phase!=='writing'||!bastaComplete();bastaSave(false)}});
document.addEventListener('click',async e=>{
 const t=e.target.closest('#bastaStop,#bastaForce,#bastaScore,#bastaEnd,[data-bvote]');if(!t||!state.basta)return;
 if(t.id==='bastaStop'){clearTimeout(bastaSaveT);act({type:'basta',answers:bastaForm()})}
 else if(t.id==='bastaForce')act({type:'bastaClose',force:true});
 else if(t.id==='bastaScore')act({type:'bastaScore'});
 else if(t.id==='bastaEnd'){if(confirm('¿Terminar la partida con los puntos actuales?'))act({type:'bastaEnd'})}
 else{const [ref,cat]=t.dataset.bvote.split('|');act({type:'bastaVote',ref:+ref,cat:+cat})}
});
document.addEventListener('submit',e=>{if(e.target.id==='bastaForm')e.preventDefault()});
// Timers: show time left; the host's device closes writing when time is up; phones save right before the 5 s end.
setInterval(()=>{
 const b=state.basta;if(!b)return;
 const w=b.phase==='writing',st=b.phase==='stopping',left=w?bastaLeft('timeLeft'):st?bastaLeft('stopLeft'):0;
 document.querySelectorAll('[data-basta-timer]').forEach(el=>{el.innerHTML=w?'⏱ '+bastaFmt(left):st?'<b class="b-alarm">¡'+safe(b.stopper)+' dijo BASTA! '+Math.ceil(left/1000)+' s</b>':'';el.classList.toggle('hot',(w&&left<=15000)||st)});
 if(st&&state.me&&left<800&&left>0&&!bastaSaveT)bastaSave(true);
 if(st&&left<=0)bastaBox().querySelectorAll('[data-bcat]').forEach(el=>el.disabled=true);
 if(canHost()&&(w||st)&&left<=0&&Date.now()-bastaClosing>2500){bastaClosing=Date.now();setTimeout(()=>act({type:'bastaClose'}),st?1200:0)}
},250);
