// ---- PARCHÍS: tablero SVG, dado y turnos por equipo. Usa lo que define app.js (state, act, $, safe, canHost...).
// Geometry on a 19×19 grid: a cross with 3-lane arms. The 68-square ring runs around the cross; each arm's middle
// lane is that colour's 7-square corridor to the goal in the centre. Indexes match engine.js (PTIP/PSTART).
const PC={amarillo:'#f2c230',azul:'#2f6fb5',rojo:'#d0453a',verde:'#2e8b57'};
const PNAME={amarillo:'Amarillo',azul:'Azul',rojo:'Rojo',verde:'Verde'};
const PRINGXY=(()=>{const r=[],seg=(c0,r0,c1,r1)=>{const n=Math.max(Math.abs(c1-c0),Math.abs(r1-r0));for(let k=0;k<=n;k++)r.push([c0+Math.sign(c1-c0)*k,r0+Math.sign(r1-r0)*k])};
 seg(10,18,10,11);seg(11,10,18,10);r.push([18,9]);seg(18,8,11,8);seg(10,7,10,0);r.push([9,0]);seg(8,0,8,7);seg(7,8,0,8);r.push([0,9]);seg(0,10,7,10);seg(8,11,8,18);r.push([9,18]);return r})();
const PCORR={amarillo:k=>[9,17-k],azul:k=>[17-k,9],rojo:k=>[9,1+k],verde:k=>[1+k,9]};
const PHOME={amarillo:[13.5,13.5],azul:[13.5,1.5],rojo:[1.5,1.5],verde:[1.5,13.5]};
const PGOALXY={amarillo:[9,10],azul:[10,9],rojo:[9,8],verde:[8,9]};
function pieceXY(c,p,i){
 const G=Lottery.parchisGeo;
 if(p<0){const [x,y]=PHOME[c];return [x+(i%2)*2+.5,y+Math.floor(i/2)*2+.5]}
 if(p<=G.PRING){const [x,y]=PRINGXY[(G.PSTART[c]+p)%68];return [x+.5,y+.5]}
 if(p<G.PGOAL){const [x,y]=PCORR[c](p-G.PRING-1);return [x+.5,y+.5]}
 const [x,y]=PGOALXY[c];return [x+.5,y+.5];
}
function parchisSvg(pv){
 const G=Lottery.parchisGeo,S=20,safe=new Set(G.PSAFE),cells=[];
 PRINGXY.forEach(([x,y],i)=>{const start=Object.keys(G.PSTART).find(c=>G.PSTART[c]===i);cells.push('<rect x="'+x*S+'" y="'+y*S+'" width="'+S+'" height="'+S+'" class="pc-cell" fill="'+(start?PC[start]:safe.has(i)?'#e6f6ed':'#fff')+'"'+(start?' fill-opacity=".55"':'')+'/>'+(safe.has(i)&&!start?'<circle cx="'+(x*S+S/2)+'" cy="'+(y*S+S/2)+'" r="3" fill="#0fa958"/>':''))});
 for(const c of Object.keys(PCORR))for(let k=0;k<7;k++){const [x,y]=PCORR[c](k);cells.push('<rect x="'+x*S+'" y="'+y*S+'" width="'+S+'" height="'+S+'" class="pc-cell" fill="'+PC[c]+'" fill-opacity=".35"/>')}
 const homes=Object.entries(PHOME).map(([c,[x,y]])=>'<rect x="'+(x-1.5)*S+'" y="'+(y-1.5)*S+'" width="'+7*S+'" height="'+7*S+'" rx="14" fill="'+PC[c]+'" fill-opacity=".9"/><rect x="'+(x-.5)*S+'" y="'+(y-.5)*S+'" width="'+5*S+'" height="'+5*S+'" rx="10" fill="#fff" fill-opacity=".85"/>').join('');
 const goal='<polygon points="'+[[8,8],[11,8],[9.5,9.5]].map(([a,b])=>a*S+','+b*S).join(' ')+'" fill="'+PC.rojo+'"/><polygon points="'+[[11,8],[11,11],[9.5,9.5]].map(([a,b])=>a*S+','+b*S).join(' ')+'" fill="'+PC.azul+'"/><polygon points="'+[[11,11],[8,11],[9.5,9.5]].map(([a,b])=>a*S+','+b*S).join(' ')+'" fill="'+PC.amarillo+'"/><polygon points="'+[[8,11],[8,8],[9.5,9.5]].map(([a,b])=>a*S+','+b*S).join(' ')+'" fill="'+PC.verde+'"/>';
 // Pieces sharing a square are fanned out a little so all stay visible.
 const seen={},pieces=[];
 for(const c of Object.keys(pv.pieces||{}))pv.pieces[c].forEach((p,i)=>{let [x,y]=pieceXY(c,p,i);const k=p>=0?x+','+y:null;if(k){const n=seen[k]=(seen[k]||0)+1;if(n>1){x+=(n%2?-.22:.22);y+=(n>2?.22:-.22)}}
  const mine=pv.myTurn&&c===pv.myTeam&&pv.movable.includes(i);
  pieces.push('<g class="pc-piece'+(mine?' movable':'')+'"'+(mine?' data-piece="'+i+'"':'')+'><circle cx="'+x*S+'" cy="'+y*S+'" r="'+(S*.36)+'" fill="'+PC[c]+'" stroke="#111815" stroke-width="2"/>'+(mine?'<circle cx="'+x*S+'" cy="'+y*S+'" r="'+(S*.5)+'" fill="none" stroke="#0fa958" stroke-width="3" class="pc-ring"/>':'')+'</g>')});
 return '<svg class="parchis-board" viewBox="0 0 '+19*S+' '+19*S+'" role="img" aria-label="Tablero de Parchís"><rect width="'+19*S+'" height="'+19*S+'" rx="16" fill="#111815"/>'+homes+cells.join('')+goal+pieces.join('')+'</svg>';
}
const pdie=v=>v?'<span class="pdie">'+Icon('dice-'+v)+'</span>':'';
let parchisAnchor=0,parchisAuto=0;
function parchisInfo(pv){
 if(!pv)return '';const turn=pv.turnTeam;
 const teams='<div class="p-teams">'+pv.order.map(c=>'<span class="p-team'+(c===turn?' turn':'')+(c===pv.myTeam?' mine':'')+'" style="--pc:'+PC[c]+'"><i></i>'+PNAME[c]+' <small>'+pv.teams[c].map(safe).join(', ')+'</small></span>').join('')+'</div>';
 if(pv.phase==='idle')return '<p class="b-wait">'+(canHost()?'Pulse <b>Empezar partida</b>: los jugadores se reparten en equipos de color.':'Esperando que el anfitrión empiece la partida…')+'</p>';
 if(pv.phase==='done')return teams+'<p class="b-hint">'+(state.winner?'Ganó el <b>'+safe(state.winner.name)+'</b>.':'Partida terminada.')+'</p>';
 const me=pv.myTurn,act2=pv.phase==='roll'?(me?'<button class="claim p-roll" id="pRoll">🎲 Tirar dado</button>':''):pv.phase==='bonus'?'<p class="b-hint">'+(me?'¡Premio! Mueva una ficha <b>'+pv.bonus+'</b> casillas (toque la ficha resaltada).':'Moviendo '+pv.bonus+' de premio…')+'</p>':'<p class="b-hint">'+(me?'Sacó '+pv.die+': toque la ficha que quiere mover.':'Sacó '+pv.die+', eligiendo ficha…')+'</p>';
 return teams+'<div class="p-turn" style="--pc:'+PC[turn]+'"><b>Turno: '+PNAME[turn]+'</b> — '+safe(pv.turnName||'')+(me?' <span class="tag">¡usted!</span>':'')+' '+pdie(pv.die)+'<small data-p-timer></small></div>'+act2+'<div class="p-log">'+pv.log.slice(-3).map(safe).join('<br>')+'</div>';
}
function renderParchis(){
 const pv=state.parchis,on=!!pv;document.body.classList.toggle('game-parchis',on);
 ['parchisView','hvParchis'].forEach(k=>{const el=$(k);if(el)el.hidden=!on});if(!on)return;parchisAnchor=Date.now();
 const html=parchisSvg(pv)+'<div class="p-info">'+parchisInfo(pv)+'</div>';
 const pvEl=$('parchisView');if(pvEl)pvEl.innerHTML=html;
 const hv=$('hvParchis');if(hv&&typeof hostMode!=='undefined'&&hostMode)hv.innerHTML=html+(canHost()&&['roll','move','bonus'].includes(pv.phase)?'<button class="secondary full" id="pAuto">Jugar este turno ahora</button>':'');
}
document.addEventListener('click',e=>{
 if(!state.parchis)return;const roll=e.target.closest('#pRoll'),pc=e.target.closest('[data-piece]'),au=e.target.closest('#pAuto');
 if(roll)act({type:'parchisRoll'});else if(pc)act({type:'parchisMove',piece:+pc.dataset.piece});else if(au)act({type:'parchisAuto'});
});
// 45 s per turn; then the host's device plays it so nobody stalls the game.
setInterval(()=>{
 const pv=state.parchis;if(!pv||!['roll','move','bonus'].includes(pv.phase))return;const ms=Math.max(0,pv.turnLeft-(Date.now()-parchisAnchor));
 document.querySelectorAll('[data-p-timer]').forEach(el=>{el.textContent=' ⏱ '+Math.ceil(ms/1000)+' s';el.classList.toggle('hot',ms<=10000)});
 if(canHost()&&ms<=0&&Date.now()-parchisAuto>2500&&!state.paused){parchisAuto=Date.now();act({type:'parchisAuto'})}
},500);
