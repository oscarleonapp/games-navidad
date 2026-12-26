// ---- ¡ÚLTIMA!: mano del jugador, mesa, elegir color de comodín, robar/pasar, decir ¡Última! y atrapar.
// Usa lo que define app.js (state, act, $, safe, canHost, modal, close, Icon, hostMode).
const UC={rojo:'#d0453a',azul:'#2f6fb5',verde:'#2e8b57',amarillo:'#e0b21f',negro:'#111815'};
const UCNAME={rojo:'Rojo',azul:'Azul',verde:'Verde',amarillo:'Amarillo'};
const ucardFace=v=>v==='salta'?Icon('ban'):v==='reversa'?Icon('repeat-2'):v==='comodin'?Icon('palette'):safe(v);
const ucard=(c,{btn=false,ok=false,big=false}={})=>{const tag=btn?'button':'div';
 return '<'+tag+' class="ucard'+(big?' big':'')+(btn?(ok?' ok':' no'):'')+(c.c==='negro'?' wild':'')+'" style="--uc:'+UC[c.c]+'"'+(btn?' data-ucard="'+c.id+'"'+(ok?'':' aria-disabled="true"'):'')+' aria-label="'+safe(c.v+' '+c.c)+'"><span>'+ucardFace(c.v)+'</span><small>'+ucardFace(c.v)+'</small></'+tag+'>'};
let ultimaAnchor=0,ultimaAuto=0;
function ultimaHtml(uv,forHost){
 if(uv.phase==='idle')return '<p class="b-wait">'+(canHost()?'Pulse <b>Repartir cartas</b>: cada jugador recibe 7.':'Esperando que el anfitrión reparta…')+'</p>';
 const table='<div class="u-table"><div class="u-pile">'+(uv.top?ucard(uv.top,{big:true}):'')+'<div class="u-color" style="--uc:'+UC[uv.color]+'">Color: <b>'+(UCNAME[uv.color]||'')+'</b><small>'+(uv.dir===1?'→ sentido normal':'← sentido inverso')+' · mazo '+uv.deck+'</small></div></div>'
  +'<div class="u-seats">'+uv.seats.map(x=>'<div class="u-seat'+(x.turn?' turn':'')+(x.me?' me':'')+'"><b>'+safe(x.name)+(x.me?' (usted)':'')+'</b><span>'+x.count+' carta'+(x.count===1?'':'s')+'</span>'+(x.pending?(x.me?'':'<button class="subtle u-catch" data-ucatch="'+x.ref+'">¡Atrapar!</button>'):'')+'</div>').join('')+'</div></div>';
 if(uv.phase==='done')return table+'<p class="b-hint">'+(state.winner?'Ganó <b>'+safe(state.winner.name)+'</b>: se quedó sin cartas.':'Partida terminada.')+'</p>';
 const turn='<div class="p-turn" style="--pc:'+UC[uv.color]+'"><b>Turno: '+safe(uv.turnName||'')+'</b>'+(uv.myTurn?' <span class="tag">¡usted!</span>':'')+'<small data-u-timer></small></div>';
 if(forHost||!uv.myHand)return table+turn+(forHost&&canHost()?'<button class="secondary full" id="uAuto">Jugar este turno ahora</button>':'');
 const me=uv.seats.find(x=>x.me),mustSay=me&&me.pending;
 return table+turn+(mustSay?'<button class="claim u-say" id="uSay">¡ÚLTIMA!</button>':'')
  +'<div class="u-hand">'+uv.myHand.map(c=>ucard(c,{btn:true,ok:uv.playable.includes(c.id)})).join('')+'</div>'
  +(uv.myTurn?'<div class="hv-buttons">'+(uv.drew?'<button class="secondary" id="uPass">Pasar</button>':'<button class="primary" id="uDraw">Robar carta</button>')+'</div><p class="b-hint">'+(uv.drew?'Robó una carta: juéguela si puede, o pase.':uv.playable.length?'Toque una carta resaltada para jugarla.':'No tiene jugada: robe una carta.')+'</p>':'')
  +'<div class="p-log">'+uv.log.slice(-3).map(safe).join('<br>')+'</div>';
}
function renderUltima(){
 const uv=state.ultima,on=!!uv;document.body.classList.toggle('game-ultima',on);['ultimaView','hvUltima'].forEach(k=>{const el=$(k);if(el)el.hidden=!on});if(!on)return;
 ultimaAnchor=Date.now();const v=$('ultimaView');if(v)v.innerHTML=ultimaHtml(uv,false);const h=$('hvUltima');if(h&&typeof hostMode!=='undefined'&&hostMode)h.innerHTML=ultimaHtml(uv,true);
}
function ultimaPickColor(id){
 modal('Elija el color','<div class="u-colors">'+Object.keys(UCNAME).map(c=>'<button class="u-colorbtn" style="--uc:'+UC[c]+'" data-ucolor="'+c+'">'+UCNAME[c]+'</button>').join('')+'</div>');
 $('modalBody').onclick=e=>{const b=e.target.closest('[data-ucolor]');if(b){$('modalBody').onclick=null;close();act({type:'ultimaPlay',card:id,color:b.dataset.ucolor})}};
}
document.addEventListener('click',e=>{
 const uv=state.ultima;if(!uv)return;const c=e.target.closest('[data-ucard]'),t=e.target;
 if(c){if(c.getAttribute('aria-disabled'))return;const id=+c.dataset.ucard,card=(uv.myHand||[]).find(x=>x.id===id);if(card&&card.c==='negro')return ultimaPickColor(id);return act({type:'ultimaPlay',card:id})}
 if(t.closest('#uDraw'))act({type:'ultimaDraw'});else if(t.closest('#uPass'))act({type:'ultimaPass'});else if(t.closest('#uSay'))act({type:'ultimaSay'});else if(t.closest('#uAuto'))act({type:'ultimaAuto'});
 else{const k=t.closest('[data-ucatch]');if(k)act({type:'ultimaCatch',ref:+k.dataset.ucatch})}
});
// 45 s per turn; then the host's device plays it.
setInterval(()=>{const uv=state.ultima;if(!uv||uv.phase!=='play')return;const ms=Math.max(0,uv.turnLeft-(Date.now()-ultimaAnchor));
 document.querySelectorAll('[data-u-timer]').forEach(el=>{el.textContent=' ⏱ '+Math.ceil(ms/1000)+' s';el.classList.toggle('hot',ms<=10000)});
 if(canHost()&&ms<=0&&Date.now()-ultimaAuto>2500&&!state.paused){ultimaAuto=Date.now();act({type:'ultimaAuto'})}},500);
