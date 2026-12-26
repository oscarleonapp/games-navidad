(function(g){
const deck=g.DECK||require('./deck.js');
const ids=deck.map(c=>c.id);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// Unbiased random int in [1,max] from a CSPRNG: the draw decides cash prizes, so Math.random is not good enough.
const webcrypto=g.crypto&&g.crypto.getRandomValues?g.crypto:require('node:crypto').webcrypto;
const randInt=max=>{const lim=Math.floor(0x100000000/max)*max,b=new Uint32Array(1);do webcrypto.getRandomValues(b);while(b[0]>=lim);return b[0]%max+1};
const guessRanges=[10,20,50,100];
// Winning patterns for an n×n board (cells numbered row by row).
function makePatterns(n){const R=[...Array(n).keys()],rows=R.map(i=>R.map(j=>i*n+j)),cols=R.map(i=>R.map(j=>j*n+i)),diag=[R.map(i=>i*n+i),R.map(i=>i*n+n-1-i)];
 return {line:[...rows,...cols,...diag],horizontal:rows,vertical:cols,diagonal:diag,corners:[[0,n-1,n*n-n,n*n-1]],full:[R.flatMap(i=>R.map(j=>i*n+j))]}}
// Two games share everything (rooms, prizes, raffles, first-press claim); only the pool and the board differ.
// Bingo: 75 balls, 5×5 card with column B 1-15, I 16-30, N 31-45, G 46-60, O 61-75 and a free centre (0).
const bingoCard=()=>{const b=Array(25);for(let c=0;c<5;c++){const nums=shuffle(Array.from({length:15},(_,i)=>c*15+i+1)).slice(0,5).sort((x,y)=>x-y);for(let r=0;r<5;r++)b[r*5+c]=nums[r]}b[12]=0;return b};
const GAMES={loteria:{size:4,pool:ids,board:()=>shuffle(ids).slice(0,16),word:'¡LOTERÍA!'},bingo:{size:5,pool:Array.from({length:75},(_,i)=>i+1),board:bingoCard,word:'¡BINGO!'},basta:{size:0,pool:'ABCDEFGHIJLMNOPRSTUV'.split(''),board:()=>[],word:'¡BASTA!'},parchis:{size:0,pool:[],board:()=>[],word:'¡PARCHÍS!'},ultima:{size:0,pool:[],board:()=>[],word:'¡ÚLTIMA!'},b21:{size:0,pool:[],board:()=>[],word:'¡21!'}};
const patternSets={loteria:makePatterns(4),bingo:makePatterns(5)};
const patternsFor=game=>patternSets[game]||patternSets.loteria;
const patterns=patternSets.loteria;
const modes={line:'Cualquier línea',horizontal:'Línea horizontal',vertical:'Línea vertical',diagonal:'Diagonal',corners:'Cuatro esquinas',full:'Cartón lleno'};
const cashKeys=['first','second','third'],cashLabels={first:'1er lugar',second:'2do lugar',third:'3er lugar'};
const makePlayer=(id,name,game='loteria')=>({id,name:name.slice(0,25)||'Jugador',board:GAMES[game].board(),marks:[],wins:0,prizes:0,earned:0});

// ---- Prize pool. Stored in cents, but every amount is a whole quetzal (multiple of 100): nobody has coins for change.
const potPlayers=s=>s.potPlayers??s.players.length;
const potCents=s=>s.config.feeCents*potPlayers(s);
// 2nd and 3rd are rounded to the nearest quetzal, with a Q1 floor once the pot reaches Q3 (otherwise 3% of a
// small pot is always Q0). Whatever is left goes to 1st, so the three always add up to the whole pot.
function shares(s){
 const pot=Math.round(potCents(s)/100),sp=s.config.split;let second=Math.round(pot*sp.second/100),third=Math.round(pot*sp.third/100);
 if(pot>=3){if(sp.second>0)second=Math.max(1,second);if(sp.third>0)third=Math.max(1,third)}
 return {first:(pot-second-third)*100,second:second*100,third:third*100}}
const amountOf=(s,pz)=>pz.kind!=='cash'?null:pz.amount!=null?pz.amount:shares(s)[pz.key]+pz.carry;
// Build this round's prize list, folding in whatever was not won last round (the "acumulado").
function newPrizes(s){
 const c=s.carry;s.prizes=cashKeys.map(k=>({key:k,kind:'cash',label:cashLabels[k],carry:c[k]||0,amount:null,winners:null}));
 for(const label of c.items)s.prizes.push({key:'i'+(++s.itemSeq),kind:'item',label,carry:1,amount:null,winners:null});
 s.carry={first:0,second:0,third:0,items:[]};
}
// winners arrive in the order they sent their number. Ties split whole quetzales; the leftover rolls over to the
// same place next round. If the prize can't give Q1 to each, the first to answer takes it.
function award(s,pz,winners){
 if(pz.kind==='cash'){const total=amountOf(s,pz);let each=Math.floor(total/100/winners.length)*100;if(!each){winners=winners.slice(0,1);each=total}
  const rest=total-each*winners.length;if(rest)s.carry[pz.key]+=rest;pz.amount=each*winners.length;pz.each=each;winners.forEach(w=>w.earned=(w.earned||0)+each)}
 pz.winners=winners.map(w=>({id:w.id,name:w.name}));
 if(pz.key!=='first')winners.forEach(w=>w.prizes=(w.prizes||0)+1);
 s.history.push({round:s.round,label:pz.label,kind:pz.kind,amount:pz.amount,winners:winners.map(w=>w.name)});if(s.history.length>60)s.history.shift();
}
// Cards/balls still missing (not yet drawn) for this player's closest winning pattern. The bingo free cell (0) always counts.
function away(s,p){if(['basta','parchis','ultima','b21'].includes(s.game))return 99;const d=new Set(s.drawn);d.add(0);return Math.min(...patternsFor(s.game)[s.mode].map(pt=>pt.filter(i=>!d.has(p.board[i])).length))}

// Fill in fields added after a room was saved to disk by an older version.
function migrate(s){
 s.game=GAMES[s.game]?s.game:'loteria';if(!s.basta)resetBasta(s);if(!s.parchis)resetParchis(s);if(!s.drink)resetDrink(s);if(!s.ultima)resetUltima(s);if(!s.b21)resetB21(s);if(s.prizes)s.prizes.forEach(z=>{if(z.key==='first')z.label=cashLabels.first});
 s.config=s.config||{feeCents:100,currency:'Q',split:{first:90,second:7,third:3}};s.config.feeCents=Math.max(100,Math.round(s.config.feeCents/100)*100);
 s.carry=s.carry||{first:0,second:0,third:0,items:[]};s.itemSeq=s.itemSeq||0;s.history=s.history||[];if(s.potPlayers===undefined)s.potPlayers=s.drawn.length?s.players.length:null;
 s.players.forEach(p=>{p.prizes=p.prizes||0;p.earned=p.earned||0});
 if(!s.prizes)newPrizes(s);if(s.guess&&s.guess.open&&!s.guess.prize)s.guess=null;
 return s;
}
function setGame(s,game){s.game=game;resetBasta(s);resetParchis(s);resetUltima(s);resetB21(s);s.remaining=shuffle(GAMES[game].pool);s.players.forEach(p=>{p.board=GAMES[game].board();p.marks=[]})}
// Game vote: most votes wins; a tie is broken at random (CSPRNG) among the tied games.
function closeVote(s){
 const v=s.vote,counts=Object.fromEntries(Object.keys(GAMES).map(g=>[g,0]));Object.values(v.votes).forEach(g=>counts[g]++);
 // Nobody voted before time ran out: keep the current game.
 if(!Object.keys(v.votes).length){v.open=false;v.result={game:s.game,counts,tie:false,none:true};return}
 const max=Math.max(...Object.values(counts)),top=Object.keys(counts).filter(g=>counts[g]===max),game=top[randInt(top.length)-1];
 v.open=false;v.result={game,counts,tie:top.length>1};if(game!==s.game)setGame(s,game);
}
// ---- BASTA: el anfitrión saca una letra; cada jugador llena las categorías; el primero que termina presiona
// ¡BASTA! y los demás tienen 5 s. Luego todos votan respuestas inválidas y se puntúa: 100 única, 50 repetida, 0.
const BASTA_CATS=['Nombre','Apellido','Ciudad o país','Animal','Fruta o comida','Color','Cosa'];
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
function resetBasta(s){const old=s.basta||{};s.basta={cats:old.cats||[...BASTA_CATS],maxLetters:old.maxLetters||5,seconds:old.seconds||120,phase:'idle',letter:null,answers:{},stopper:null,stopAt:0,endsAt:0,invalid:{},scores:{},last:null}}
const filled=(s,ans)=>{const b=s.basta,L=norm(b.letter);return b.cats.every((c,ci)=>{const t=norm(ans&&ans[ci]);return t&&t[0]===L})};
function bastaReview(s){s.basta.phase='review';s.basta.invalid={}}
function bastaScore(s){
 const b=s.basta,L=norm(b.letter),n=s.players.length,points={},totals={},answers={};
 b.cats.forEach((c,ci)=>{
  // An answer is rejected when more than half of the players marked it invalid.
  const ok=s.players.map(p=>{const t=norm((b.answers[p.id]||{})[ci]);return {p,t,valid:!!t&&t[0]===L&&(b.invalid[p.id+'|'+ci]||[]).length*2<=n}});
  const count={};ok.forEach(x=>{if(x.valid)count[x.t]=(count[x.t]||0)+1});
  ok.forEach(x=>{const pts=x.valid?(count[x.t]>1?50:100):0;(points[x.p.id]=points[x.p.id]||{})[ci]=pts;totals[x.p.id]=(totals[x.p.id]||0)+pts})});
 s.players.forEach(p=>{answers[p.id]={...(b.answers[p.id]||{})};b.scores[p.id]=(b.scores[p.id]||0)+(totals[p.id]||0)});
 b.last={letter:b.letter,points,totals,answers};
 {const r=drinkRule(s),ids=s.players.map(p=>p.id),tot=id=>totals[id]||0;if(r==='hit')drinkEvent(s,ids.filter(id=>b.cats.some((c,ci)=>!norm((b.answers[id]||{})[ci]))),'Dejó categorías vacías');else if(r==='miss'&&ids.length){const m=Math.min(...ids.map(tot));drinkEvent(s,ids.filter(id=>tot(id)===m),'Menos puntos en la letra «'+b.letter+'»')}else if(r==='winner'&&ids.length){const mx=Math.max(...ids.map(tot)),mn=Math.min(...ids.map(tot));drinkEvent(s,ids.filter(id=>tot(id)===mx||tot(id)===mn),'Brindis: el mejor y el peor de la letra')}}b.phase='idle';b.answers={};b.invalid={};
 if(s.drawn.length>=b.maxLetters||!s.remaining.length)finishBasta(s);
}
// End of a partida: most total points takes 1st place (a tie splits it).
function finishBasta(s){
 const b=s.basta;b.phase='done';const max=Math.max(0,...s.players.map(p=>b.scores[p.id]||0));if(!max)return;
 const top=s.players.filter(p=>(b.scores[p.id]||0)===max);s.winner={id:top[0].id,name:top.map(p=>p.name).join(' y ')};top.forEach(p=>p.wins++);award(s,s.prizes.find(x=>x.key==='first'),top);
}
// ---- MODO BEBEDOR. Opt-in per player. Before each round the room votes who drinks:
//  hit = to whom it happens (card on your board / empty answers / your piece gets eaten)
//  miss = those it doesn't happen to (no hits in the last 5 cards / lowest score / rolling a 1)
//  winner = the winner and the last place drink at the end of the round.
const DRINK_RULES={hit:'Toma al que le sale',miss:'Toman a los que no les sale',winner:'Toman el ganador y el último'};
function resetDrink(s){const o=s.drink||{};s.drink={on:!!o.on,opt:o.opt||{},count:o.count||{},rule:o.rule||null,ruleRound:o.ruleRound||0,seq:o.seq||0,events:o.events||[],vote:null,voteSeq:o.voteSeq||0}}
const drinkRule=s=>s.drink&&s.drink.on&&s.drink.ruleRound===s.round?s.drink.rule:null;
function drinkEvent(s,ids,reason){
 const d=s.drink;if(!d||!d.on)return;ids=[...new Set(ids)].filter(id=>d.opt[id]&&s.players.some(p=>p.id===id));if(!ids.length)return;
 d.seq++;d.events.push({seq:d.seq,ids,names:ids.map(id=>s.players.find(p=>p.id===id).name),reason});if(d.events.length>20)d.events.shift();ids.forEach(id=>d.count[id]=(d.count[id]||0)+1);
}
function closeDrinkVote(s){
 const d=s.drink,v=d.vote,counts=Object.fromEntries(Object.keys(DRINK_RULES).map(r=>[r,0]));Object.values(v.votes).forEach(r=>counts[r]++);
 const max=Math.max(...Object.values(counts)),top=Object.keys(counts).filter(r=>counts[r]===max),rule=top[randInt(top.length)-1];
 v.open=false;v.result={rule,counts,none:!Object.keys(v.votes).length};d.rule=rule;d.ruleRound=s.round;
}
// After a lotería/bingo card is drawn.
function drinkOnDraw(s,c){
 const r=drinkRule(s);if(!r)return;const label=s.game==='bingo'?'el '+c:'«'+(deck[c-1]||{}).name+'»';
 if(r==='hit')drinkEvent(s,s.players.filter(p=>p.board.includes(c)).map(p=>p.id),'Le salió '+label);
 else if(r==='miss'&&s.drawn.length%5===0){const last=new Set(s.drawn.slice(-5));drinkEvent(s,s.players.filter(p=>!p.board.some(x=>last.has(x))).map(p=>p.id),'No le salió nada en las últimas 5')}
}
function drinkOnWin(s,winners,last,what){if(drinkRule(s)==='winner')drinkEvent(s,[...winners,...last],'Brindis: '+what)}

// ---- PARCHÍS por equipos de color (reglas clásicas simplificadas, sin barreras).
// Ring of 68 squares. Each colour leaves home with a 5 onto its start square, goes 63 squares around to its own
// arm's tip (progress 63), then 7 corridor squares (64-70) and the goal at 71, which needs an exact roll.
// Eating a piece sends it home and gives +20; reaching the goal gives +10; a 6 rolls again; three 6s send the
// last moved piece home. Safe squares can't be eaten on.
const PCOLORS=['amarillo','azul','rojo','verde'],PTIP={amarillo:67,azul:16,rojo:33,verde:50};
const PSTART=Object.fromEntries(PCOLORS.map(c=>[c,(PTIP[c]+5)%68])),PSAFE=new Set(PCOLORS.flatMap(c=>[PTIP[c],PSTART[c],(PSTART[c]+7)%68]));
const PRING=63,PGOAL=71,pAbs=(c,p)=>p>=0&&p<=PRING?(PSTART[c]+p)%68:null;
function resetParchis(s){s.parchis={phase:'idle',teams:{},order:[],turn:0,member:{},pieces:{},die:null,sixes:0,lastMoved:null,bonus:0,log:[],turnAt:0}}
const pTeam=s=>{const P=s.parchis;return P.order[P.turn]};
const pMember=s=>{const P=s.parchis,c=pTeam(s),m=P.teams[c]||[];return m.length?m[P.member[c]%m.length]:null};
const pTeamOf=(s,id)=>Object.keys(s.parchis.teams).find(c=>s.parchis.teams[c].includes(id));
function pMoves(s,c,steps,bonus){return s.parchis.pieces[c].map((p,i)=>({i,p,n:p<0?(!bonus&&steps===5?0:null):p+steps})).filter(m=>m.n!=null&&m.p<PGOAL&&m.n<=PGOAL)}
function pLog(s,t){const L=s.parchis.log;L.push(t);if(L.length>8)L.shift()}
function pNext(s){const P=s.parchis,c=pTeam(s);P.member[c]=(P.member[c]||0)+1;P.turn=(P.turn+1)%P.order.length;P.die=null;P.sixes=0;P.bonus=0;P.phase='roll';P.turnAt=Date.now()}
function pAfter(s){const P=s.parchis;if(P.phase==='done')return;if(P.die===6){P.phase='roll';P.turnAt=Date.now()}else pNext(s)}
function pFinish(s,c){
 const P=s.parchis;P.phase='done';const ids=P.teams[c],won=s.players.filter(p=>ids.includes(p.id));
 const prog=x=>P.pieces[x].reduce((a,p)=>a+Math.max(p,0),0),lastTeam=P.order.filter(x=>x!==c).sort((a,b)=>prog(a)-prog(b))[0];
 drinkOnWin(s,ids,lastTeam?P.teams[lastTeam]:[],'ganó el equipo '+c);
 if(won.length){s.winner={id:won[0].id,name:'Equipo '+c+' ('+won.map(p=>p.name).join(', ')+')'};won.forEach(p=>p.wins++);award(s,s.prizes.find(x=>x.key==='first'),won)}
}
function pApply(s,i,steps,bonus){
 const P=s.parchis,c=pTeam(s),m=pMoves(s,c,steps,bonus).find(x=>x.i===i);if(!m)throw Error('Esa ficha no se puede mover '+steps);
 P.pieces[c][i]=m.n;P.lastMoved={c,i};let extra=0;
 const abs=pAbs(c,m.n);
 if(abs!=null&&!PSAFE.has(abs))for(const o of P.order)if(o!==c){const j=P.pieces[o].findIndex((q,k)=>pAbs(o,q)===abs);if(j>=0){P.pieces[o][j]=-1;extra=20;pLog(s,'El equipo '+c+' se comió una ficha '+o+' (+20)');if(drinkRule(s)==='hit')drinkEvent(s,P.teams[o],'Le comieron una ficha');break}}
 if(m.n===PGOAL){extra=Math.max(extra,10);pLog(s,'Una ficha '+c+' llegó a la meta (+10)')}
 if(P.pieces[c].every(q=>q===PGOAL))return pFinish(s,c);
 if(extra&&pMoves(s,c,extra,true).length){P.bonus=extra;P.phase='bonus';P.turnAt=Date.now();return}
 P.bonus=0;pAfter(s);
}
function pRoll(s,who){
 const P=s.parchis,c=pTeam(s),d=randInt(6);P.die=d;s.drawn.push(d);P.sixes=d===6?P.sixes+1:0;
 if(d===1&&drinkRule(s)==='miss')drinkEvent(s,[who],'Sacó 1 en el dado');
 if(P.sixes===3){const L=P.lastMoved;if(L&&L.c===c&&P.pieces[c][L.i]>=0&&P.pieces[c][L.i]<=PRING){P.pieces[c][L.i]=-1;pLog(s,'Tres 6 seguidos: una ficha '+c+' vuelve a casa')}P.die=null;return pNext(s)}
 const mv=pMoves(s,c,d,false);
 if(!mv.length){pLog(s,'Equipo '+c+' sacó '+d+' y no puede mover');return pAfter(s)}
 P.phase='move';P.turnAt=Date.now();
 if(mv.length===1||new Set(mv.map(m=>m.p)).size===1)pApply(s,mv[0].i,d,false);
}
// Host's device plays a turn when the team takes too long (keeps the game moving).
function pAuto(s){const P=s.parchis,c=pTeam(s);if(P.phase==='roll')return pRoll(s,pMember(s));const steps=P.phase==='bonus'?P.bonus:P.die,mv=pMoves(s,c,steps,P.phase==='bonus').sort((a,b)=>b.p-a.p);if(!mv.length){P.bonus=0;return pAfter(s)}pApply(s,mv[0].i,steps,P.phase==='bonus')}

// ---- ¡ÚLTIMA! Juego de cartas propio con mecánica tradicional de "soltar cartas" (estilo Ocho Loco):
// 4 colores, números 0-9, especiales Salta/Reversa/+2 y comodines (cambia color / +4). Se juega color o número
// iguales; quien queda con 1 carta debe decir «¡Última!» o cualquiera puede atraparlo (+2 cartas).
const UCOL=['rojo','azul','verde','amarillo'];
function ultimaDeck(decks){const d=[];let n=0;for(let k=0;k<decks;k++){for(const c of UCOL){d.push({id:++n,c,v:'0'});for(let x=1;x<=9;x++)for(let t=0;t<2;t++)d.push({id:++n,c,v:String(x)});for(const v of ['salta','reversa','+2'])for(let t=0;t<2;t++)d.push({id:++n,c,v})}for(let t=0;t<4;t++){d.push({id:++n,c:'negro',v:'comodin'});d.push({id:++n,c:'negro',v:'+4'})}}return shuffle(d)}
function resetUltima(s){s.ultima={phase:'idle',hands:{},pile:[],deck:[],order:[],turn:0,dir:1,color:null,drew:null,pending:{},log:[],turnAt:0}}
const uTop=U=>U.pile[U.pile.length-1],uCur=s=>s.ultima.order[s.ultima.turn];
const uCan=(U,card)=>card.c==='negro'||card.c===U.color||card.v===uTop(U).v;
const uName=(s,id)=>(s.players.find(p=>p.id===id)||{}).name||'?';
function uLog(s,t){const L=s.ultima.log;L.push(t);if(L.length>8)L.shift()}
function uDraw(s,pid,n){const U=s.ultima;for(let i=0;i<n;i++){if(!U.deck.length&&U.pile.length>1){const top=U.pile.pop();U.deck=shuffle(U.pile.map(c=>c.c==='negro'?{...c}:c));U.pile=[top]}if(!U.deck.length)break;U.hands[pid].push(U.deck.pop())}}
function uStep(s,k){const U=s.ultima,n=U.order.length;U.turn=((U.turn+U.dir*k)%n+n)%n;U.drew=null;U.turnAt=Date.now()}
function uStart(s){
 const U=s.ultima,ids=shuffle(s.players.map(p=>p.id));U.deck=ultimaDeck(ids.length>10?2:1);U.order=ids;U.hands=Object.fromEntries(ids.map(id=>[id,[]]));
 ids.forEach(id=>uDraw(s,id,7));let top=U.deck.pop();while(top.c==='negro'){U.deck.unshift(top);top=U.deck.pop()}
 Object.assign(U,{pile:[top],color:top.c,turn:0,dir:1,drew:null,pending:{},phase:'play',turnAt:Date.now(),log:['Empieza '+uName(s,ids[0])]});
}
function uFinish(s,pid){
 const U=s.ultima;U.phase='done';const p=s.players.find(x=>x.id===pid);if(!p)return;
 const most=U.order.filter(x=>x!==pid).sort((a,b)=>U.hands[b].length-U.hands[a].length)[0];drinkOnWin(s,[pid],most?[most]:[],p.name+' se quedó sin cartas');
 s.winner={id:p.id,name:p.name};p.wins++;award(s,s.prizes.find(x=>x.key==='first'),[p]);
}
function uPlay(s,pid,cardId,color){
 const U=s.ultima,h=U.hands[pid],i=h.findIndex(c=>c.id===cardId);if(i<0)throw Error('Esa carta no está en su mano');const card=h[i];
 if(U.drew&&card.id!==U.drew)throw Error('Después de robar solo puede jugar la carta que robó');
 if(!uCan(U,card))throw Error('Debe jugar el mismo color o el mismo número');if(card.c==='negro'&&!UCOL.includes(color))throw Error('Elija un color');
 h.splice(i,1);U.pile.push(card);U.color=card.c==='negro'?color:card.c;U.pending={};
 uLog(s,uName(s,pid)+' jugó '+(card.c==='negro'?card.v+' → '+color:card.v+' '+card.c));
 if(!h.length)return uFinish(s,pid);if(h.length===1)U.pending[pid]=true;
 const n=U.order.length,next=()=>U.order[((U.turn+U.dir)%n+n)%n];
 if(card.v==='reversa'){if(n===2)return uStep(s,2);U.dir*=-1;return uStep(s,1)}
 if(card.v==='salta')return uStep(s,2);
 if(card.v==='+2'||card.v==='+4'){const v=next(),k=card.v==='+2'?2:4;uDraw(s,v,k);uLog(s,uName(s,v)+' roba '+k);if(drinkRule(s)==='hit')drinkEvent(s,[v],'Le tocó robar '+k);return uStep(s,2)}
 uStep(s,1);
}
function uAuto(s){
 const U=s.ultima,pid=uCur(s),h=U.hands[pid],best=c=>{const cnt={};h.forEach(x=>{if(x.c!=='negro')cnt[x.c]=(cnt[x.c]||0)+1});return Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||UCOL[0]};
 const play=U.drew?h.filter(c=>c.id===U.drew&&uCan(U,c)):h.filter(c=>uCan(U,c)).sort((a,b)=>(a.c==='negro')-(b.c==='negro'));
 if(play.length){delete U.pending[pid];return uPlay(s,pid,play[0].id,best())}
 if(U.drew)return uStep(s,1);
 uDraw(s,pid,1);const got=h[h.length-1];U.drew=got.id;if(uCan(U,got)){delete U.pending[pid];return uPlay(s,pid,got.id,best())}uStep(s,1);
}

// ---- 21 (Blackjack) con fichas: cada jugador compra fichas (Q1 = 1 ficha); la laptop es la banca automática.
// Apuestas enteras entre min y max; la banca pide hasta 17; blackjack paga 3:2 (redondeado hacia abajo).
const B21_RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'],B21_SUITS=['♠','♥','♦','♣'];
const b21Shoe=()=>{const d=[];for(let k=0;k<4;k++)for(const su of B21_SUITS)for(const r of B21_RANKS)d.push(r+su);return shuffle(d)};
const bVal=cards=>{let t=0,a=0;for(const c of cards){const r=c.slice(0,-1);if(r==='A'){a++;t+=11}else t+=['J','Q','K'].includes(r)?10:+r}while(t>21&&a){t-=10;a--}return t};
const bBJ=cards=>cards.length===2&&bVal(cards)===21;
function resetB21(s){const o=s.b21||{};s.b21={phase:'bet',chips:o.chips||{},bought:o.bought||{},min:o.min||1,max:o.max||5,shoe:o.shoe&&o.shoe.length>60?o.shoe:b21Shoe(),bets:{},hands:{},done:{},dealer:[],order:[],turn:0,results:null,turnAt:0,hand:o.hand||0,log:[]}}
const bCur=s=>s.b21.order[s.b21.turn];
function bCard(s){const B=s.b21;if(B.shoe.length<20)B.shoe=b21Shoe();return B.shoe.pop()}
function bNext(s){const B=s.b21;B.turn++;while(B.turn<B.order.length&&B.done[B.order[B.turn]])B.turn++;B.turnAt=Date.now();if(B.turn>=B.order.length)bDealer(s)}
function bDealer(s){
 const B=s.b21;B.phase='settle';const live=B.order.some(id=>bVal(B.hands[id])<=21&&!bBJ(B.hands[id]));
 if(live)while(bVal(B.dealer)<17)B.dealer.push(bCard(s));
 const d=bVal(B.dealer),dbj=bBJ(B.dealer);B.results={};
 for(const id of B.order){const h=B.hands[id],p=bVal(h),bet=B.bets[id],bj=bBJ(h);let res,delta;
  if(p>21){res='Se pasó';delta=-bet}else if(bj&&!dbj){res='¡Blackjack!';delta=Math.floor(bet*1.5)}else if(dbj&&!bj){res='Blackjack de la banca';delta=-bet}
  else if(d>21||p>d){res='Gana';delta=bet}else if(p===d){res='Empate';delta=0}else{res='Pierde';delta=-bet}
  B.chips[id]+=bet+delta;B.results[id]={res,delta}}
 const ids=B.order,r=drinkRule(s);
 if(r==='hit')drinkEvent(s,ids.filter(id=>bVal(B.hands[id])>21),'Se pasó de 21');
 else if(r==='miss')drinkEvent(s,ids.filter(id=>B.results[id].delta<0),'Perdió contra la banca');
 else if(r==='winner'&&ids.length){const mx=Math.max(...ids.map(id=>B.results[id].delta)),mn=Math.min(...ids.map(id=>B.results[id].delta));drinkEvent(s,ids.filter(id=>B.results[id].delta===mx||B.results[id].delta===mn),'Brindis: el que más ganó y el que más perdió')}
}
function bDeal(s){
 // Last hand's bet repeats by default, but only if the player still has the chips for it.
 const B=s.b21;for(const k in B.bets)if(B.bets[k]>(B.chips[k]||0)||!s.players.some(p=>p.id===k))delete B.bets[k];const ids=s.players.map(p=>p.id).filter(id=>B.bets[id]);if(!ids.length)throw Error('Nadie ha apostado todavía');
 ids.forEach(id=>{B.chips[id]-=B.bets[id]});B.order=shuffle(ids);B.hands=Object.fromEntries(ids.map(id=>[id,[bCard(s),bCard(s)]]));B.dealer=[bCard(s),bCard(s)];
 B.done=Object.fromEntries(ids.map(id=>[id,bBJ(B.hands[id])]));B.phase='play';B.turn=-1;B.hand++;B.results=null;bNext(s);
}

function create(id,name='Anfitrión',game='loteria'){game=GAMES[game]?game:'loteria';const s={game,host:id,players:[makePlayer(id,name,game)],drawn:[],remaining:shuffle(GAMES[game].pool),round:1,mode:'line',winner:null,revision:0,guess:null};return migrate(s)}

function update(s,id,a){
let p=s.players.find(p=>p.id===id),host=s.host===id;
// Finished games accept nothing but joining/renaming or the host undoing it; a pause freezes the game itself.
if(s.finished&&!['join','name','unfinish'].includes(a.type))throw Error('El juego terminó');
if(s.paused&&['draw','claim','guess','vote','guessStart','guessReveal','voteStart','voteClose','basta','bastaAnswer','bastaVote','bastaClose','bastaScore','bastaEnd','parchisRoll','parchisMove','parchisAuto','drinkVote','drinkVoteStart','drinkVoteClose','ultimaPlay','ultimaDraw','ultimaPass','ultimaCatch','ultimaAuto','b21Bet','b21Hit','b21Stand','b21Double','b21Auto','b21Next'].includes(a.type))throw Error('El juego está en pausa');
if(a.type==='join'){if(!p){if(s.players.length>=30)throw Error('Sala llena');s.players.push(makePlayer(id,String(a.name||'Jugador'),s.game))}}
else if(!p&&!host)throw Error('Debe entrar a la sala');
else if(!p&&['name','mark','claim','guess','vote','reshuffle','basta','bastaAnswer','bastaVote','parchisRoll','parchisMove','drinkOpt','drinkVote','ultimaPlay','ultimaDraw','ultimaPass','ultimaSay','ultimaCatch','b21Buy','b21Bet','b21Hit','b21Stand','b21Double'].includes(a.type))throw Error('El anfitrión no está jugando en esta ronda');
else if(a.type==='name')p.name=String(a.name||'Jugador').trim().slice(0,25)||'Jugador';
else if(a.type==='mark'){if(!p.board.includes(a.card)||!s.drawn.includes(a.card))throw Error('Esa carta todavía no ha salido');p.marks=p.marks.includes(a.card)?p.marks.filter(x=>x!==a.card):[...p.marks,a.card]}
else if(a.type==='bastaAnswer'||a.type==='basta'){
 const b=s.basta;if(s.game!=='basta')throw Error('No se está jugando Basta');
 const late=b.phase==='stopping'&&Date.now()<=b.stopAt+1500;if(b.phase!=='writing'&&!late)throw Error('Se acabó el tiempo para escribir');
 const ans={};b.cats.forEach((c,ci)=>{ans[ci]=String((a.answers||{})[ci]||'').slice(0,40)});b.answers[p.id]=ans;
 if(a.type==='basta'){if(b.phase!=='writing')throw Error((b.stopper&&b.stopper.name)+' ya dijo ¡BASTA!');if(!filled(s,ans))throw Error('Llene todas las categorías con palabras que empiecen con '+b.letter);b.phase='stopping';b.stopper={id:p.id,name:p.name};b.stopAt=Date.now()+5000}}
else if(a.type==='bastaVote'){
 const b=s.basta;if(b.phase!=='review')throw Error('No es momento de revisar');const t=s.players[Number(a.ref)],ci=Number(a.cat);
 if(!t||!(ci in b.cats))throw Error('Respuesta no encontrada');if(t.id===p.id)throw Error('No puede votar su propia respuesta');
 const k=t.id+'|'+ci,v=b.invalid[k]=b.invalid[k]||[];const i=v.indexOf(p.id);i<0?v.push(p.id):v.splice(i,1)}
else if(a.type==='drinkOpt'){s.drink.opt[p.id]=!!a.on}
else if(a.type==='drinkVote'){const v=s.drink.vote;if(!v||!v.open)throw Error('No hay una votación de tragos abierta');if(!DRINK_RULES[a.rule])throw Error('Regla desconocida');v.votes[p.id]=a.rule;if(s.players.every(x=>v.votes[x.id]))closeDrinkVote(s)}
else if(a.type==='parchisRoll'||a.type==='parchisMove'){
 const P=s.parchis;if(s.game!=='parchis'||!['roll','move','bonus'].includes(P.phase))throw Error('No hay una partida de Parchís en curso');
 if(pMember(s)!==p.id)throw Error('No es su turno');
 if(a.type==='parchisRoll'){if(P.phase!=='roll')throw Error('Primero mueva una ficha');pRoll(s,p.id)}
 else{if(P.phase==='roll')throw Error('Primero tire el dado');pApply(s,Number(a.piece),P.phase==='bonus'?P.bonus:P.die,P.phase==='bonus')}}
else if(a.type.startsWith('ultima')&&a.type!=='ultimaAuto'){
 const U=s.ultima;if(s.game!=='ultima'||U.phase!=='play')throw Error('No hay una partida de ¡Última! en curso');
 if(a.type==='ultimaSay'){if(!U.pending[p.id])throw Error('Todavía no le queda una carta');delete U.pending[p.id];uLog(s,p.name+' dijo ¡Última!')}
 else if(a.type==='ultimaCatch'){const t=s.players[Number(a.ref)];if(!t||t.id===p.id||!U.pending[t.id])throw Error('Ya no se le puede atrapar');delete U.pending[t.id];uDraw(s,t.id,2);uLog(s,p.name+' atrapó a '+t.name+' sin decir ¡Última! (+2)');if(drinkRule(s)==='miss')drinkEvent(s,[t.id],'Lo atraparon sin decir ¡Última!')}
 else{if(uCur(s)!==p.id)throw Error('No es su turno');
  if(a.type==='ultimaPlay')uPlay(s,p.id,Number(a.card),a.color);
  else if(a.type==='ultimaDraw'){if(U.drew)throw Error('Ya robó una carta: juéguela o pase');U.pending={};uDraw(s,p.id,1);const got=U.hands[p.id].at(-1);U.drew=got.id;uLog(s,p.name+' robó una carta');if(!uCan(U,got))uStep(s,1)}
  else if(a.type==='ultimaPass'){if(!U.drew)throw Error('Primero robe una carta');uStep(s,1)}}}
else if(a.type==='b21Buy'){const n=Number(a.amount);if(!Number.isInteger(n)||n<1||n>100)throw Error('Compre entre Q1 y Q100 en fichas');const B=s.b21;B.chips[p.id]=(B.chips[p.id]||0)+n;B.bought[p.id]=(B.bought[p.id]||0)+n}
else if(a.type==='b21Bet'){const B=s.b21,n=Number(a.amount);if(s.game!=='b21'||B.phase!=='bet')throw Error('Ahora no se puede apostar');if(!Number.isInteger(n)||n<0||(n&&(n<B.min||n>B.max)))throw Error('Apueste entre Q'+B.min+' y Q'+B.max);if(n>(B.chips[p.id]||0))throw Error('No tiene fichas suficientes: compre más');if(n)B.bets[p.id]=n;else delete B.bets[p.id]}
else if(a.type==='b21Hit'||a.type==='b21Stand'||a.type==='b21Double'){
 const B=s.b21;if(s.game!=='b21'||B.phase!=='play')throw Error('No es momento de jugar');if(bCur(s)!==p.id)throw Error('No es su turno');const h=B.hands[p.id];
 if(a.type==='b21Stand'){B.done[p.id]=true;return bNext(s),s.revision++,s}
 if(a.type==='b21Double'){if(h.length!==2)throw Error('Solo se dobla con las dos primeras cartas');if((B.chips[p.id]||0)<B.bets[p.id])throw Error('No tiene fichas para doblar');B.chips[p.id]-=B.bets[p.id];B.bets[p.id]*=2;h.push(bCard(s));B.done[p.id]=true;bNext(s)}
 else{h.push(bCard(s));if(bVal(h)>=21){B.done[p.id]=true;bNext(s)}}}
else if(a.type==='claim'){if(['ultima','b21'].includes(s.game))throw Error('En este juego no se canta');if(s.game==='parchis')throw Error('En Parchís gana el primer equipo con las 4 fichas en la meta');if(s.game==='basta')throw Error('En Basta se presiona ¡BASTA! al llenar todas las categorías');if(s.winner)throw Error(s.winner.name+' presionó '+GAMES[s.game].word+' primero');if(away(s,p)>0)throw Error('Aún no ha completado el patrón');s.winner={id:p.id,name:p.name};p.wins++;award(s,s.prizes.find(x=>x.key==='first'),[p]);{const far=s.players.filter(x=>x!==p).sort((a,b)=>away(s,b)-away(s,a))[0];drinkOnWin(s,[p.id],far?[far.id]:[],p.name+' cantó '+GAMES[s.game].word)}}
else if(a.type==='guess'){const q=s.guess,n=Number(a.number);if(!q||!q.open)throw Error('No hay una rifa abierta');if(q.answers[p.id]!=null)throw Error('Ya envió su número');if(!Number.isInteger(n)||n<1||n>q.max)throw Error('Escriba un número entero del 1 al '+q.max);q.answers[p.id]=n}
else if(a.type==='vote'){const v=s.vote;if(!v||!v.open)throw Error('No hay una votación abierta');if(!GAMES[a.game])throw Error('Juego desconocido');v.votes[p.id]=a.game;if(s.players.every(x=>v.votes[x.id]))closeVote(s)}
else if(a.type==='reshuffle'){if(s.drawn.length)throw Error('La ronda ya comenzó');p.board=GAMES[s.game].board();p.marks=[]}
else if(!host)throw Error('Solo el anfitrión puede hacerlo');
else if(a.type==='draw'&&s.drink&&s.drink.on&&s.drink.ruleRound!==s.round&&!s.drawn.length)throw Error('Primero voten la regla de tragos (Modo Bebedor)');
else if(a.type==='draw'&&s.game==='ultima'){if(s.drawn.length||s.ultima.phase!=='idle')throw Error('La partida ya empezó');if(s.vote&&s.vote.open)throw Error('Cierre la votación antes de empezar');if(s.players.length<2)throw Error('¡Última! necesita al menos 2 jugadores');s.potPlayers=s.players.length;uStart(s);s.drawn.push(0)}
else if(a.type==='ultimaAuto'){if(s.game!=='ultima'||s.ultima.phase!=='play')throw Error('No hay turno que jugar');uAuto(s)}
else if(a.type==='draw'&&s.game==='b21'){if(s.b21.phase!=='bet')throw Error('Termine la mano actual primero');bDeal(s);s.drawn.push(s.b21.hand)}
else if(a.type==='b21Auto'){const B=s.b21;if(s.game!=='b21'||B.phase!=='play')throw Error('No hay turno que jugar');B.done[bCur(s)]=true;bNext(s)}
else if(a.type==='b21Next'){const B=s.b21;if(B.phase!=='settle')throw Error('La mano no ha terminado');Object.assign(B,{phase:'bet',hands:{},dealer:[],order:[],done:{},results:null,turn:0})}
else if(a.type==='b21Config'){const B=s.b21,mn=Number(a.min),mx=Number(a.max);if(B.phase!=='bet')throw Error('Cambie los límites entre manos');if(!Number.isInteger(mn)||!Number.isInteger(mx)||mn<1||mx<mn||mx>100)throw Error('Límites inválidos');B.min=mn;B.max=mx;for(const k in B.bets)if(B.bets[k]<mn||B.bets[k]>mx)delete B.bets[k]}
else if(a.type==='draw'&&s.game==='parchis'){
 if(s.drawn.length||s.parchis.phase!=='idle')throw Error('La partida ya empezó');if(s.vote&&s.vote.open)throw Error('Cierre la votación antes de empezar');if(s.players.length<2)throw Error('Parchís necesita al menos 2 jugadores');
 s.potPlayers=s.players.length;const ids=shuffle(s.players.map(x=>x.id)),n=Math.min(4,ids.length),order=n===2?['amarillo','rojo']:PCOLORS.slice(0,n),teams=Object.fromEntries(order.map(c=>[c,[]]));ids.forEach((id,i)=>teams[order[i%n]].push(id));
 Object.assign(s.parchis,{phase:'roll',teams,order,turn:0,member:Object.fromEntries(order.map(c=>[c,0])),pieces:Object.fromEntries(order.map(c=>[c,[-1,-1,-1,-1]])),die:null,sixes:0,bonus:0,lastMoved:null,log:['Empieza el equipo '+order[0]],turnAt:Date.now()});s.drawn.push(0)}
else if(a.type==='parchisAuto'){if(s.game!=='parchis'||!['roll','move','bonus'].includes(s.parchis.phase))throw Error('No hay turno que jugar');pAuto(s)}
else if(a.type==='drinkMode'){s.drink.on=!!a.on;if(!a.on)s.drink.vote=null}
else if(a.type==='drinkRule'){if(!DRINK_RULES[a.rule])throw Error('Regla desconocida');s.drink.rule=a.rule;s.drink.ruleRound=s.round;s.drink.vote=null}
else if(a.type==='drinkVoteStart'){const d=s.drink;if(!d.on)throw Error('Active el Modo Bebedor primero');if(d.vote&&d.vote.open)throw Error('Ya hay una votación de tragos abierta');if(!s.players.length)throw Error('Todavía no hay jugadores');d.voteSeq++;d.vote={seq:d.voteSeq,open:true,votes:{},result:null,endsAt:Date.now()+30000}}
else if(a.type==='drinkVoteClose'){const v=s.drink.vote;if(!v||!v.open)throw Error('No hay una votación de tragos abierta');if(Object.keys(v.votes).length<s.players.length&&Date.now()<v.endsAt)throw Error('Todavía hay tiempo para votar');closeDrinkVote(s)}
else if(a.type==='draw'&&s.game==='basta'){
 const b=s.basta;if(s.winner||b.phase==='done')throw Error('La partida terminó');if(b.phase!=='idle')throw Error('Termine la letra actual primero');if(s.vote&&s.vote.open)throw Error('Cierre la votación antes de empezar');
 if(!s.remaining.length||s.drawn.length>=b.maxLetters)throw Error('Ya se jugaron todas las letras');if(!s.drawn.length)s.potPlayers=s.players.length;
 const L=s.remaining.pop();s.drawn.push(L);Object.assign(b,{phase:'writing',letter:L,answers:{},stopper:null,stopAt:0,endsAt:Date.now()+b.seconds*1000,invalid:{}})}
else if(a.type==='bastaClose'){
 const b=s.basta,now=Date.now();if(b.phase==='writing'&&(now>=b.endsAt||a.force))bastaReview(s);else if(b.phase==='stopping'&&now>=b.stopAt)bastaReview(s);else throw Error('Todavía hay tiempo para escribir')}
else if(a.type==='bastaScore'){if(s.basta.phase!=='review')throw Error('No hay respuestas para puntuar');bastaScore(s)}
else if(a.type==='bastaEnd'){if(s.game!=='basta'||s.basta.phase!=='idle'||!s.drawn.length)throw Error('Termine la letra actual primero');finishBasta(s)}
else if(a.type==='bastaConfig'){
 if(s.drawn.length)throw Error('Configure Basta antes de empezar la partida');
 const cats=(Array.isArray(a.cats)?a.cats:[]).map(c=>String(c).trim().slice(0,24)).filter(Boolean).slice(0,12);if(cats.length<3)throw Error('Ponga al menos 3 categorías');
 const ml=Number(a.maxLetters),sec=Number(a.seconds);if(![3,5,7,10].includes(ml)||![60,90,120,180].includes(sec))throw Error('Configuración inválida');
 Object.assign(s.basta,{cats,maxLetters:ml,seconds:sec})}
else if(a.type==='draw'){if(s.winner||!s.remaining.length)throw Error('La ronda terminó');if(s.vote&&s.vote.open)throw Error('Cierre la votación antes de sacar');if(!s.drawn.length)s.potPlayers=s.players.length;s.drawn.push(s.remaining.pop());drinkOnDraw(s,s.drawn.at(-1))}
else if(a.type==='game'){if(s.drawn.length)throw Error('Cambie el juego antes de empezar la ronda');if(!GAMES[a.game])throw Error('Juego desconocido');setGame(s,a.game)}
else if(a.type==='pause'){if(s.paused)throw Error('Ya está en pausa');s.paused={since:Date.now(),msg:String(a.msg||'').trim().slice(0,80)};s.vote=null}
else if(a.type==='resume'){if(!s.paused)throw Error('El juego no está en pausa');const d=Date.now()-s.paused.since,b=s.basta;if(b&&b.phase==='writing')b.endsAt+=d;if(b&&b.phase==='stopping')b.stopAt+=d;s.paused=null}
else if(a.type==='finish'){
 // Whatever wasn't won is saved for the next night. This round's pot only counts if it was collected (first card drawn).
 const started=s.potPlayers!=null,carry={first:0,second:0,third:0,items:[]};
 for(const pz of s.prizes)if(!pz.winners){if(pz.kind==='cash')carry[pz.key]+=started?amountOf(s,pz):pz.carry;else carry.items.push(pz.label)}
 s.guess=s.guess&&s.guess.open?null:s.guess;s.vote=null;s.paused=null;s.finished={at:Date.now(),carry}}
else if(a.type==='unfinish'){if(!s.finished)throw Error('El juego no ha terminado');s.finished=null}
else if(a.type==='carryIn'){
 // Leftover from a previous night, added to this round's prizes before it starts.
 if(s.drawn.length)throw Error('El acumulado se agrega antes de empezar la ronda');const c=a.carry||{};
 for(const k of cashKeys){const v=Number(c[k]||0);if(!Number.isInteger(v)||v<0||v%100||v>10000000)throw Error('Acumulado inválido');s.prizes.find(x=>x.key===k).carry+=v}
 for(const label of (Array.isArray(c.items)?c.items:[]).slice(0,20))s.prizes.push({key:'i'+(++s.itemSeq),kind:'item',label:String(label).slice(0,40),carry:1,amount:null,winners:null})}
else if(a.type==='voteStart'){if(s.drawn.length)throw Error('La votación se hace antes de sacar la primera carta');if(s.vote&&s.vote.open)throw Error('Ya hay una votación abierta');if(!s.players.length)throw Error('Todavía no hay jugadores');const secs=Math.min(300,Math.max(15,Number(a.seconds)||60));s.voteSeq=(s.voteSeq||0)+1;s.vote={seq:s.voteSeq,open:true,votes:{},result:null,endsAt:Date.now()+secs*1000}}
else if(a.type==='voteClose'){if(!s.vote||!s.vote.open)throw Error('No hay una votación abierta');if(!Object.keys(s.vote.votes).length&&Date.now()<(s.vote.endsAt||0))throw Error('Nadie ha votado todavía');closeVote(s)}
else if(a.type==='voteCancel'){if(!s.vote||!s.vote.open)throw Error('No hay una votación abierta');s.vote=null}
else if(a.type==='hostPlays'){if(s.drawn.length)throw Error('Cámbielo antes de empezar la ronda');if(a.on&&!p){if(s.players.length>=30)throw Error('Sala llena');s.players.unshift(makePlayer(id,'Anfitrión',s.game))}else if(!a.on&&p){s.players=s.players.filter(x=>x!==p);if(s.guess&&s.guess.open)delete s.guess.answers[id]}}
else if(a.type==='mode'){if(s.drawn.length||!patterns[a.mode])throw Error('Cambie la modalidad antes de empezar');s.mode=a.mode}
else if(a.type==='reset'){
 // Unwon prizes roll over: cash adds to the same place next round, items are raffled again.
 for(const pz of s.prizes)if(!pz.winners){if(pz.kind==='cash')s.carry[pz.key]+=amountOf(s,pz);else s.carry.items.push(pz.label)}
 s.vote=null;if(s.basta)resetBasta(s);resetParchis(s);resetUltima(s);resetB21(s);if(s.drink)s.drink.vote=null;s.round++;s.drawn=[];s.remaining=shuffle(GAMES[s.game].pool);s.winner=null;s.guess=null;s.potPlayers=null;s.players.forEach(p=>{p.board=GAMES[s.game].board();p.marks=[]});newPrizes(s)}
else if(a.type==='config'){
 if(s.potPlayers!=null)throw Error('La bolsa ya está cerrada: cambie la cuota antes de sacar la primera carta');
 const fee=Number(a.fee)*100,sp={first:Number(a.first),second:Number(a.second),third:Number(a.third)};
 if(!Number.isInteger(Number(a.fee))||fee<100||fee>1000000)throw Error('La cuota debe ser un número entero de quetzales (Q1 o más)');
 if(!Object.values(sp).every(v=>Number.isInteger(v)&&v>=0&&v<=100)||sp.first+sp.second+sp.third!==100)throw Error('Los porcentajes deben ser enteros y sumar 100');
 s.config.feeCents=fee;s.config.split=sp}
else if(a.type==='itemAdd'){const label=String(a.label||'').trim().slice(0,40);if(!label)throw Error('Escriba el premio');if(s.prizes.filter(x=>x.kind==='item').length>=20)throw Error('Máximo 20 premios extra');s.prizes.push({key:'i'+(++s.itemSeq),kind:'item',label,carry:0,amount:null,winners:null})}
else if(a.type==='itemRemove'){const i=s.prizes.findIndex(x=>x.key===a.key&&x.kind==='item'&&!x.winners);if(i<0)throw Error('Ese premio no se puede quitar');if(s.guess&&s.guess.open&&s.guess.prize===a.key)throw Error('Ese premio se está rifando');s.prizes.splice(i,1)}
else if(a.type==='guessStart'){
 if(s.guess&&s.guess.open)throw Error('Ya hay una rifa abierta');const max=Number(a.max);if(!guessRanges.includes(max))throw Error('Rango inválido');
 const pz=s.prizes.find(x=>x.key===a.prize);if(!pz||pz.key==='first'||pz.winners)throw Error('Elija un premio pendiente para rifar');if(pz.kind==='cash'&&!amountOf(s,pz))throw Error('Ese premio todavía es Q0: se activa con 3 jugadores o más');
 s.guessSeq=(s.guessSeq||0)+1;s.guess={seq:s.guessSeq,max,open:true,answers:{},result:null,prize:pz.key}}
else if(a.type==='guessReveal'){
 const q=s.guess;if(!q||!q.open)throw Error('No hay una rifa abierta');if(!Object.keys(q.answers).length)throw Error('Nadie ha enviado su número todavía');
 // The number is drawn only at reveal time, so nobody (not even the host) can know it while answers are open.
 const number=randInt(q.max),winners=Object.keys(q.answers).filter(k=>q.answers[k]===number).map(k=>s.players.find(x=>x.id===k)).filter(Boolean),pz=s.prizes.find(x=>x.key===q.prize);
 const before=amountOf(s,pz);if(winners.length)award(s,pz,winners);const paid=pz.winners?pz.winners.map(w=>w.id):[];
 q.open=false;q.result={number,label:pz.label,kind:pz.kind,amount:winners.length?pz.amount:before,each:pz.each||null,rolled:winners.length&&pz.kind==='cash'?before-pz.amount:0,winners:winners.filter(x=>paid.includes(x.id)).map(x=>({id:x.id,name:x.name})),answers:s.players.filter(x=>q.answers[x.id]!=null).map(x=>({name:x.name,number:q.answers[x.id]}))}}
else if(a.type==='guessCancel'){if(!s.guess||!s.guess.open)throw Error('No hay una rifa abierta');s.guess=null}
else throw Error('Acción desconocida');
s.revision++;return s;
}

// What one player may see: own board/marks, others only public info. No secret ids, no remaining order.
// Only the host sees how close each player is to winning (used to time the raffles).
function view(s,id){
const me=s.players.find(p=>p.id===id),isHost=s.host===id,q=s.guess;
const prizes=s.prizes.map(pz=>({key:pz.key,label:pz.label,kind:pz.kind,amount:amountOf(s,pz),carried:pz.carry>0,awarded:!!pz.winners,winners:(pz.winners||[]).map(w=>({name:w.name,isMe:w.id===id}))}));
let alert=null;
if(isHost&&s.drawn.length&&!s.winner&&s.game!=='basta'){const pending=s.prizes.filter(x=>x.key!=='first'&&!x.winners&&(x.kind!=='cash'||amountOf(s,x)>0)).length,close=s.players.map(p=>({name:p.name,away:away(s,p)})).sort((a,b)=>a.away-b.away)[0];if(pending&&close)alert={...close,pending}}
const fin=s.finished&&{carry:s.finished.carry,rounds:s.round,history:[...s.history],players:[...s.players].sort((a,b)=>b.earned-a.earned||b.wins-a.wins||b.prizes-a.prizes).map(p=>({name:p.name,wins:p.wins,prizes:p.prizes,earned:p.earned,isMe:p.id===id}))};
const b=s.basta,now=Date.now(),bv=s.game==='basta'&&b&&{cats:[...b.cats],maxLetters:b.maxLetters,seconds:b.seconds,phase:b.phase,letter:b.letter,lettersUsed:s.drawn.length,
 timeLeft:b.phase==='writing'?Math.max(0,b.endsAt-now):0,stopLeft:b.phase==='stopping'?Math.max(0,b.stopAt-now):0,stopper:b.stopper&&b.stopper.name,
 myAnswers:me?{...(b.answers[id]||{})}:null,answered:Object.keys(b.answers).length,
 // During writing nobody sees others' answers; in review everyone sees all of them to vote.
 review:b.phase==='review'?b.cats.map((c,ci)=>s.players.map((p,pi)=>{const v=b.invalid[p.id+'|'+ci]||[];return {ref:pi,name:p.name,text:(b.answers[p.id]||{})[ci]||'',votes:v.length,mine:v.includes(id),isMe:p.id===id}})):null,
 scores:s.players.map(p=>({name:p.name,score:b.scores[p.id]||0,last:b.last?(b.last.totals[p.id]||0):null,isMe:p.id===id})).sort((x,y)=>y.score-x.score),
 last:b.last&&{letter:b.last.letter,rows:s.players.map(p=>({name:p.name,isMe:p.id===id,total:b.last.totals[p.id]||0,cells:b.cats.map((c,ci)=>({text:(b.last.answers[p.id]||{})[ci]||'',pts:(b.last.points[p.id]||{})[ci]||0}))}))}};
const P=s.parchis,pv=s.game==='parchis'&&P&&{phase:P.phase,order:[...P.order],turnTeam:P.phase!=='idle'&&P.phase!=='done'?pTeam(s):null,turnName:(s.players.find(x=>x.id===pMember(s))||{}).name||null,myTurn:pMember(s)===id&&['roll','move','bonus'].includes(P.phase),myTeam:pTeamOf(s,id)||null,
 die:P.die,bonus:P.bonus,pieces:JSON.parse(JSON.stringify(P.pieces)),log:[...P.log],turnLeft:Math.max(0,45000-(now-P.turnAt)),
 movable:pMember(s)===id&&(P.phase==='move'||P.phase==='bonus')?pMoves(s,pTeam(s),P.phase==='bonus'?P.bonus:P.die,P.phase==='bonus').map(m=>m.i):[],
 teams:Object.fromEntries(Object.entries(P.teams).map(([c,ids])=>[c,ids.map(x=>(s.players.find(p=>p.id===x)||{}).name).filter(Boolean)]))};
const D=s.drink,dv=D&&{on:D.on,rule:drinkRule(s),ruleName:drinkRule(s)?DRINK_RULES[drinkRule(s)]:null,needsRule:D.on&&D.ruleRound!==s.round,myOpt:!!D.opt[id],opted:s.players.filter(p=>D.opt[p.id]).length,myCount:D.count[id]||0,
 vote:D.vote&&{seq:D.vote.seq,open:D.vote.open,left:D.vote.open?Math.max(0,D.vote.endsAt-now):0,voted:Object.keys(D.vote.votes).length,total:s.players.length,myVote:D.vote.votes[id]||null,counts:Object.fromEntries(Object.keys(DRINK_RULES).map(r=>[r,Object.values(D.vote.votes).filter(x=>x===r).length])),result:D.vote.result},
 events:D.events.slice(-5).map(ev=>({seq:ev.seq,names:ev.names,reason:ev.reason,me:ev.ids.includes(id)}))};
const U=s.ultima,uv=s.game==='ultima'&&U&&{phase:U.phase,top:U.pile.length?uTop(U):null,color:U.color,dir:U.dir,deck:U.deck.length,log:[...U.log],
 myHand:me&&U.hands[id]?[...U.hands[id]].sort((a,b)=>(UCOL.indexOf(a.c)-UCOL.indexOf(b.c))||String(a.v).localeCompare(String(b.v))):null,
 myTurn:U.phase==='play'&&uCur(s)===id,turnName:U.phase==='play'?uName(s,uCur(s)):null,drew:uCur(s)===id?U.drew:null,turnLeft:Math.max(0,45000-(now-U.turnAt)),
 playable:U.phase==='play'&&uCur(s)===id?(U.hands[id]||[]).filter(c=>uCan(U,c)&&(!U.drew||c.id===U.drew)).map(c=>c.id):[],
 seats:U.order.map(pid=>{const pi=s.players.findIndex(x=>x.id===pid);return {ref:pi,name:uName(s,pid),count:(U.hands[pid]||[]).length,turn:U.phase==='play'&&uCur(s)===pid,pending:!!U.pending[pid],me:pid===id}})};
const B=s.b21,hid=B&&B.phase==='play',b2=s.game==='b21'&&B&&{phase:B.phase,min:B.min,max:B.max,hand:B.hand,myChips:B.chips[id]||0,myBought:B.bought[id]||0,myBet:B.bets[id]||0,
 dealer:hid?[B.dealer[0],'?']:[...B.dealer],dealerTotal:hid?null:(B.dealer.length?bVal(B.dealer):null),myTurn:B.phase==='play'&&bCur(s)===id,turnName:B.phase==='play'?(s.players.find(x=>x.id===bCur(s))||{}).name:null,
 canDouble:B.phase==='play'&&bCur(s)===id&&(B.hands[id]||[]).length===2&&(B.chips[id]||0)>=(B.bets[id]||0),turnLeft:Math.max(0,30000-(now-B.turnAt)),
 seats:s.players.map(p=>({name:p.name,me:p.id===id,chips:B.chips[p.id]||0,bought:B.bought[p.id]||0,bet:B.bets[p.id]||0,cards:B.hands[p.id]||null,total:B.hands[p.id]?bVal(B.hands[p.id]):null,turn:B.phase==='play'&&bCur(s)===p.id,res:B.results&&B.results[p.id]||null}))};
return {ultima:uv||null,b21:b2||null,parchis:pv||null,drink:dv||null,basta:bv||null,finished:fin,paused:s.paused&&{msg:s.paused.msg,elapsed:Date.now()-s.paused.since},hostPlays:s.players.some(p=>p.id===s.host),game:s.game,total:GAMES[s.game].pool.length,word:GAMES[s.game].word,round:s.round,mode:s.mode,drawn:[...s.drawn],remainingCount:s.remaining.length,revision:s.revision,isHost,
winner:s.winner&&{name:s.winner.name,isMe:s.winner.id===id,amount:s.prizes.find(x=>x.key==='first').amount},
me:me?{name:me.name,board:[...me.board],marks:[...me.marks],wins:me.wins,prizes:me.prizes,earned:me.earned}:null,
config:{fee:s.config.feeCents,currency:s.config.currency,split:{...s.config.split}},
pot:{cents:potCents(s),players:potPlayers(s),locked:s.potPlayers!=null},
vote:s.vote&&(v=>({seq:v.seq,open:v.open,counts:Object.fromEntries(Object.keys(GAMES).map(g=>[g,Object.values(v.votes).filter(x=>x===g).length])),voted:Object.keys(v.votes).length,total:s.players.length,myVote:v.votes[id]??null,left:v.open?Math.max(0,(v.endsAt||0)-Date.now()):0,result:v.result}))(s.vote),
prizes,alert,history:s.history.slice(-12).reverse(),
guess:q&&{seq:q.seq,max:q.max,open:q.open,answered:Object.keys(q.answers).length,total:s.players.length,myNumber:q.answers[id]??null,prize:q.result?q.result.label:(s.prizes.find(x=>x.key===q.prize)||{}).label,
 result:q.result&&{number:q.result.number,label:q.result.label,kind:q.result.kind,amount:q.result.amount,each:q.result.each,rolled:q.result.rolled,answers:q.result.answers,winners:q.result.winners.map(w=>({name:w.name,isMe:w.id===id}))}},
players:s.players.map(p=>({drinks:s.drink?s.drink.count[p.id]||0:0,drinking:!!(s.drink&&s.drink.opt[p.id]),name:p.name,wins:p.wins,prizes:p.prizes,earned:p.earned,marked:p.marks.length,isHost:p.id===s.host,isMe:p.id===id,away:isHost&&s.drawn.length&&s.game!=='basta'?away(s,p):null}))};
}
g.Lottery={create,update,view,migrate,modes,patterns,patternsFor,games:{loteria:'Lotería',bingo:'Bingo',basta:'Basta',parchis:'Parchís',ultima:'¡Última!',b21:'21'},drinkRules:DRINK_RULES,parchisGeo:{PTIP,PSTART,PSAFE:[...PSAFE],PRING,PGOAL},guessRanges};if(typeof module!=='undefined')module.exports=g.Lottery;
})(globalThis);
