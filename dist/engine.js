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
const GAMES={loteria:{size:4,pool:ids,board:()=>shuffle(ids).slice(0,16),word:'¡LOTERÍA!'},bingo:{size:5,pool:Array.from({length:75},(_,i)=>i+1),board:bingoCard,word:'¡BINGO!'},basta:{size:0,pool:'ABCDEFGHIJLMNOPRSTUV'.split(''),board:()=>[],word:'¡BASTA!'}};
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
function away(s,p){if(s.game==='basta')return 99;const d=new Set(s.drawn);d.add(0);return Math.min(...patternsFor(s.game)[s.mode].map(pt=>pt.filter(i=>!d.has(p.board[i])).length))}

// Fill in fields added after a room was saved to disk by an older version.
function migrate(s){
 s.game=GAMES[s.game]?s.game:'loteria';if(!s.basta)resetBasta(s);if(s.prizes)s.prizes.forEach(z=>{if(z.key==='first')z.label=cashLabels.first});
 s.config=s.config||{feeCents:100,currency:'Q',split:{first:90,second:7,third:3}};s.config.feeCents=Math.max(100,Math.round(s.config.feeCents/100)*100);
 s.carry=s.carry||{first:0,second:0,third:0,items:[]};s.itemSeq=s.itemSeq||0;s.history=s.history||[];if(s.potPlayers===undefined)s.potPlayers=s.drawn.length?s.players.length:null;
 s.players.forEach(p=>{p.prizes=p.prizes||0;p.earned=p.earned||0});
 if(!s.prizes)newPrizes(s);if(s.guess&&s.guess.open&&!s.guess.prize)s.guess=null;
 return s;
}
function setGame(s,game){s.game=game;resetBasta(s);s.remaining=shuffle(GAMES[game].pool);s.players.forEach(p=>{p.board=GAMES[game].board();p.marks=[]})}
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
 b.last={letter:b.letter,points,totals,answers};b.phase='idle';b.answers={};b.invalid={};
 if(s.drawn.length>=b.maxLetters||!s.remaining.length)finishBasta(s);
}
// End of a partida: most total points takes 1st place (a tie splits it).
function finishBasta(s){
 const b=s.basta;b.phase='done';const max=Math.max(0,...s.players.map(p=>b.scores[p.id]||0));if(!max)return;
 const top=s.players.filter(p=>(b.scores[p.id]||0)===max);s.winner={id:top[0].id,name:top.map(p=>p.name).join(' y ')};top.forEach(p=>p.wins++);award(s,s.prizes.find(x=>x.key==='first'),top);
}
function create(id,name='Anfitrión',game='loteria'){game=GAMES[game]?game:'loteria';const s={game,host:id,players:[makePlayer(id,name,game)],drawn:[],remaining:shuffle(GAMES[game].pool),round:1,mode:'line',winner:null,revision:0,guess:null};return migrate(s)}

function update(s,id,a){
let p=s.players.find(p=>p.id===id),host=s.host===id;
// Finished games accept nothing but joining/renaming or the host undoing it; a pause freezes the game itself.
if(s.finished&&!['join','name','unfinish'].includes(a.type))throw Error('El juego terminó');
if(s.paused&&['draw','claim','guess','vote','guessStart','guessReveal','voteStart','voteClose','basta','bastaAnswer','bastaVote','bastaClose','bastaScore','bastaEnd'].includes(a.type))throw Error('El juego está en pausa');
if(a.type==='join'){if(!p){if(s.players.length>=30)throw Error('Sala llena');s.players.push(makePlayer(id,String(a.name||'Jugador'),s.game))}}
else if(!p&&!host)throw Error('Debe entrar a la sala');
else if(!p&&['name','mark','claim','guess','vote','reshuffle','basta','bastaAnswer','bastaVote'].includes(a.type))throw Error('El anfitrión no está jugando en esta ronda');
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
else if(a.type==='claim'){if(s.game==='basta')throw Error('En Basta se presiona ¡BASTA! al llenar todas las categorías');if(s.winner)throw Error(s.winner.name+' presionó '+GAMES[s.game].word+' primero');if(away(s,p)>0)throw Error('Aún no ha completado el patrón');s.winner={id:p.id,name:p.name};p.wins++;award(s,s.prizes.find(x=>x.key==='first'),[p])}
else if(a.type==='guess'){const q=s.guess,n=Number(a.number);if(!q||!q.open)throw Error('No hay una rifa abierta');if(q.answers[p.id]!=null)throw Error('Ya envió su número');if(!Number.isInteger(n)||n<1||n>q.max)throw Error('Escriba un número entero del 1 al '+q.max);q.answers[p.id]=n}
else if(a.type==='vote'){const v=s.vote;if(!v||!v.open)throw Error('No hay una votación abierta');if(!GAMES[a.game])throw Error('Juego desconocido');v.votes[p.id]=a.game;if(s.players.every(x=>v.votes[x.id]))closeVote(s)}
else if(a.type==='reshuffle'){if(s.drawn.length)throw Error('La ronda ya comenzó');p.board=GAMES[s.game].board();p.marks=[]}
else if(!host)throw Error('Solo el anfitrión puede hacerlo');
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
else if(a.type==='draw'){if(s.winner||!s.remaining.length)throw Error('La ronda terminó');if(s.vote&&s.vote.open)throw Error('Cierre la votación antes de sacar');if(!s.drawn.length)s.potPlayers=s.players.length;s.drawn.push(s.remaining.pop())}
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
 s.vote=null;if(s.basta)resetBasta(s);s.round++;s.drawn=[];s.remaining=shuffle(GAMES[s.game].pool);s.winner=null;s.guess=null;s.potPlayers=null;s.players.forEach(p=>{p.board=GAMES[s.game].board();p.marks=[]});newPrizes(s)}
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
return {basta:bv||null,finished:fin,paused:s.paused&&{msg:s.paused.msg,elapsed:Date.now()-s.paused.since},hostPlays:s.players.some(p=>p.id===s.host),game:s.game,total:GAMES[s.game].pool.length,word:GAMES[s.game].word,round:s.round,mode:s.mode,drawn:[...s.drawn],remainingCount:s.remaining.length,revision:s.revision,isHost,
winner:s.winner&&{name:s.winner.name,isMe:s.winner.id===id,amount:s.prizes.find(x=>x.key==='first').amount},
me:me?{name:me.name,board:[...me.board],marks:[...me.marks],wins:me.wins,prizes:me.prizes,earned:me.earned}:null,
config:{fee:s.config.feeCents,currency:s.config.currency,split:{...s.config.split}},
pot:{cents:potCents(s),players:potPlayers(s),locked:s.potPlayers!=null},
vote:s.vote&&(v=>({seq:v.seq,open:v.open,counts:Object.fromEntries(Object.keys(GAMES).map(g=>[g,Object.values(v.votes).filter(x=>x===g).length])),voted:Object.keys(v.votes).length,total:s.players.length,myVote:v.votes[id]??null,left:v.open?Math.max(0,(v.endsAt||0)-Date.now()):0,result:v.result}))(s.vote),
prizes,alert,history:s.history.slice(-12).reverse(),
guess:q&&{seq:q.seq,max:q.max,open:q.open,answered:Object.keys(q.answers).length,total:s.players.length,myNumber:q.answers[id]??null,prize:q.result?q.result.label:(s.prizes.find(x=>x.key===q.prize)||{}).label,
 result:q.result&&{number:q.result.number,label:q.result.label,kind:q.result.kind,amount:q.result.amount,each:q.result.each,rolled:q.result.rolled,answers:q.result.answers,winners:q.result.winners.map(w=>({name:w.name,isMe:w.id===id}))}},
players:s.players.map(p=>({name:p.name,wins:p.wins,prizes:p.prizes,earned:p.earned,marked:p.marks.length,isHost:p.id===s.host,isMe:p.id===id,away:isHost&&s.drawn.length&&s.game!=='basta'?away(s,p):null}))};
}
g.Lottery={create,update,view,migrate,modes,patterns,patternsFor,games:{loteria:'Lotería',bingo:'Bingo',basta:'Basta'},guessRanges};if(typeof module!=='undefined')module.exports=g.Lottery;
})(globalThis);
