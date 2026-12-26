(function(g){
const deck=g.DECK||require('./deck.js');
const ids=deck.map(c=>c.id);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const patterns={line:[...Array.from({length:4},(_,i)=>[0,1,2,3].map(j=>i*4+j)),...Array.from({length:4},(_,i)=>[0,1,2,3].map(j=>j*4+i)),[0,5,10,15],[3,6,9,12]],horizontal:Array.from({length:4},(_,i)=>[0,1,2,3].map(j=>i*4+j)),vertical:Array.from({length:4},(_,i)=>[0,1,2,3].map(j=>j*4+i)),diagonal:[[0,5,10,15],[3,6,9,12]],corners:[[0,3,12,15]],full:[Array.from({length:16},(_,i)=>i)]};
const modes={line:'Cualquier línea',horizontal:'Línea horizontal',vertical:'Línea vertical',diagonal:'Diagonal',corners:'Cuatro esquinas',full:'Cartón lleno'};
const makePlayer=(id,name)=>({id,name:name.slice(0,25)||'Jugador',board:shuffle(ids).slice(0,16),marks:[],wins:0});
function create(id,name='Anfitrión'){return {host:id,players:[makePlayer(id,name)],drawn:[],remaining:shuffle(ids),round:1,mode:'line',winner:null,revision:0}}
function update(s,id,a){
let p=s.players.find(p=>p.id===id),host=s.host===id;
if(a.type==='join'){if(!p){if(s.players.length>=30)throw Error('Sala llena');s.players.push(makePlayer(id,String(a.name||'Jugador')))}}
else if(!p)throw Error('Debe entrar a la sala');
else if(a.type==='name')p.name=String(a.name||'Jugador').trim().slice(0,25)||'Jugador';
else if(a.type==='mark'){if(!p.board.includes(a.card)||!s.drawn.includes(a.card))throw Error('Esa carta todavía no ha salido');p.marks=p.marks.includes(a.card)?p.marks.filter(x=>x!==a.card):[...p.marks,a.card]}
else if(a.type==='claim'){if(s.winner)throw Error('La ronda terminó');if(!patterns[s.mode].some(pattern=>pattern.every(i=>p.marks.includes(p.board[i])&&s.drawn.includes(p.board[i]))))throw Error('Aún no ha completado el patrón');s.winner={id:p.id,name:p.name};p.wins++}
else if(a.type==='reshuffle'){if(s.drawn.length)throw Error('La ronda ya comenzó');p.board=shuffle(ids).slice(0,16);p.marks=[]}
else if(!host)throw Error('Solo el anfitrión puede hacerlo');
else if(a.type==='draw'){if(s.winner||!s.remaining.length)throw Error('La ronda terminó');s.drawn.push(s.remaining.pop())}
else if(a.type==='mode'){if(s.drawn.length||!patterns[a.mode])throw Error('Cambie la modalidad antes de empezar');s.mode=a.mode}
else if(a.type==='reset'){s.round++;s.drawn=[];s.remaining=shuffle(ids);s.winner=null;s.players.forEach(p=>{p.board=shuffle(ids).slice(0,16);p.marks=[]})}
else throw Error('Acción desconocida');
s.revision++;return s;
}
// What one player may see: own board/marks, others only name, wins and mark count. No secret ids, no remaining order.
function view(s,id){
const me=s.players.find(p=>p.id===id);
return {round:s.round,mode:s.mode,drawn:[...s.drawn],remainingCount:s.remaining.length,revision:s.revision,isHost:s.host===id,
winner:s.winner&&{name:s.winner.name,isMe:s.winner.id===id},
me:me?{name:me.name,board:[...me.board],marks:[...me.marks],wins:me.wins}:null,
players:s.players.map(p=>({name:p.name,wins:p.wins,marked:p.marks.length,isHost:p.id===s.host,isMe:p.id===id}))};
}
g.Lottery={create,update,view,modes,patterns};if(typeof module!=='undefined')module.exports=g.Lottery;
})(globalThis);
