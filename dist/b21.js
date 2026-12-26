// ---- 21 (Blackjack) con fichas: comprar fichas, apostar, pedir/plantarse/doblar; la laptop es la banca.
// Usa lo que define app.js (state, act, $, safe, canHost, money, notify, hostMode).
const pcard=c=>c==='?'?'<div class="pcard back"></div>':'<div class="pcard'+(/[♥♦]/.test(c)?' red':'')+'"><b>'+safe(c.slice(0,-1))+'</b><span>'+c.slice(-1)+'</span></div>';
const q=n=>'Q'+n;
let b21Anchor=0,b21Auto=0;
function b21Html(bv,forHost){
 const dealer='<div class="b21-dealer"><small>BANCA</small><div class="pcards">'+(bv.dealer.length?bv.dealer.map(pcard).join(''):'<i>—</i>')+'</div>'+(bv.dealerTotal!=null?'<b class="b21-total">'+bv.dealerTotal+(bv.dealerTotal>21?' · se pasó':'')+'</b>':'')+'</div>';
 const seats='<div class="b21-seats">'+bv.seats.filter(x=>x.cards||x.bet||forHost).map(x=>'<div class="b21-seat'+(x.turn?' turn':'')+(x.me?' me':'')+'"><div class="b21-who"><b>'+safe(x.name)+(x.me?' (usted)':'')+'</b><small>Fichas '+q(x.chips)+(x.bet?' · apuesta '+q(x.bet):'')+'</small></div>'
  +(x.cards?'<div class="pcards">'+x.cards.map(pcard).join('')+'</div><b class="b21-total">'+x.total+'</b>':'')+(x.res?'<span class="b21-res '+(x.res.delta>0?'win':x.res.delta<0?'lose':'')+'">'+safe(x.res.res)+' '+(x.res.delta>0?'+':'')+(x.res.delta?q(x.res.delta):'')+'</span>':'')+'</div>').join('')+'</div>';
 const head='<div class="p-turn" style="--pc:#0fa958"><b>'+(bv.phase==='bet'?'Apuestas abiertas · mano '+(bv.hand+1):bv.phase==='play'?'Juega: '+safe(bv.turnName||''):'Mano '+bv.hand+' terminada')+'</b>'+(bv.myTurn?' <span class="tag">¡usted!</span>':'')+'<small data-b21-timer></small><small> · apuesta Q'+bv.min+'–Q'+bv.max+'</small></div>';
 if(forHost)return head+dealer+seats+(canHost()&&bv.phase==='play'?'<button class="secondary full" id="b21Auto">Plantar a este jugador</button>':'')+(canHost()&&bv.phase==='settle'?'<button class="primary full" id="b21Next">Siguiente mano</button>':'')+b21Settle(bv);
 if(!state.me)return head+dealer+seats;
 const wallet='<div class="b21-wallet"><div><small>Sus fichas</small><b>'+q(bv.myChips)+'</b><small>Compró '+q(bv.myBought)+' · neto '+(bv.myChips-bv.myBought>=0?'+':'')+q(bv.myChips-bv.myBought)+'</small></div><div class="b21-buy"><button class="secondary" data-b21buy="5">+Q5</button><button class="secondary" data-b21buy="10">+Q10</button></div></div>';
 const bet=bv.phase==='bet'?'<div class="b21-bet"><span>Apuesta:</span>'+Array.from({length:bv.max-bv.min+1},(_,i)=>bv.min+i).map(n=>'<button class="b21-chip'+(bv.myBet===n?' on':'')+'" data-b21bet="'+n+'"'+(n>bv.myChips?' disabled':'')+'>'+q(n)+'</button>').join('')+(bv.myBet?'<button class="subtle" data-b21bet="0">No apostar</button>':'')+'</div><p class="b-hint">'+(bv.myBet?'Apostó '+q(bv.myBet)+'. Espere a que el anfitrión reparta.':'Elija cuánto apostar en esta mano.')+'</p>':'';
 const actions=bv.myTurn?'<div class="hv-buttons b21-actions"><button class="primary" id="b21Hit">Pedir</button><button class="secondary" id="b21Stand">Plantarse</button>'+(bv.canDouble?'<button class="secondary" id="b21Double">Doblar</button>':'')+'</div>':'';
 return wallet+head+dealer+seats+bet+actions;
}
// Final settlement in cash: who collects from the bank and who pays.
function b21Settle(bv){
 const rows=bv.seats.filter(x=>x.bought);if(!rows.length)return '';
 return '<details class="b-last"><summary>Liquidación (efectivo al terminar)</summary><table class="hv-table"><thead><tr><th>Jugador</th><th>Compró</th><th>Tiene</th><th>Neto</th></tr></thead><tbody>'+rows.map(x=>{const n=x.chips-x.bought;return '<tr><td>'+safe(x.name)+'</td><td>'+q(x.bought)+'</td><td>'+q(x.chips)+'</td><td><b>'+(n>0?'cobra '+q(n):n<0?'paga '+q(-n):'—')+'</b></td></tr>'}).join('')+'</tbody></table></details>';
}
function renderB21(){
 const bv=state.b21,on=!!bv;document.body.classList.toggle('game-b21',on);['b21View','hvB21'].forEach(k=>{const el=$(k);if(el)el.hidden=!on});if(!on)return;
 b21Anchor=Date.now();const v=$('b21View');if(v)v.innerHTML=b21Html(bv,false);const h=$('hvB21');if(h&&typeof hostMode!=='undefined'&&hostMode)h.innerHTML=b21Html(bv,true)+(canHost()&&bv.phase==='bet'?'<div class="hv-config b21-cfg"><label>Mínimo</label><select id="b21Min">'+[1,2,5,10].map(n=>'<option'+(n===bv.min?' selected':'')+'>'+n+'</option>').join('')+'</select><label>Máximo</label><select id="b21Max">'+[5,10,20,50].map(n=>'<option'+(n===bv.max?' selected':'')+'>'+n+'</option>').join('')+'</select></div><button class="subtle" id="b21Cfg">Guardar límites</button>':'');
}
document.addEventListener('click',e=>{
 if(!state.b21)return;const t=e.target,buy=t.closest('[data-b21buy]'),bet=t.closest('[data-b21bet]');
 if(buy)return act({type:'b21Buy',amount:+buy.dataset.b21buy}).then(()=>notify('Entregue '+q(+buy.dataset.b21buy)+' en efectivo al anfitrión'));
 if(bet)return act({type:'b21Bet',amount:+bet.dataset.b21bet});
 if(t.closest('#b21Hit'))act({type:'b21Hit'});else if(t.closest('#b21Stand'))act({type:'b21Stand'});else if(t.closest('#b21Double'))act({type:'b21Double'});
 else if(t.closest('#b21Auto'))act({type:'b21Auto'});else if(t.closest('#b21Next'))act({type:'b21Next'});
 else if(t.closest('#b21Cfg'))act({type:'b21Config',min:+$('b21Min').value,max:+$('b21Max').value});
});
// 30 s per player; then the host's device makes them stand.
setInterval(()=>{const bv=state.b21;if(!bv||bv.phase!=='play')return;const ms=Math.max(0,bv.turnLeft-(Date.now()-b21Anchor));
 document.querySelectorAll('[data-b21-timer]').forEach(el=>{el.textContent=' ⏱ '+Math.ceil(ms/1000)+' s';el.classList.toggle('hot',ms<=8000)});
 if(canHost()&&ms<=0&&Date.now()-b21Auto>2500&&!state.paused){b21Auto=Date.now();act({type:'b21Auto'})}},500);
