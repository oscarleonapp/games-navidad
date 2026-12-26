// Cómo se dibuja y se canta cada elemento, según el juego: cartas ilustradas (lotería) o bolas B-I-N-G-O (bingo).
// Lo comparten la pantalla de juego (app.js) y la de TV (tv.js).
const Items=(()=>{
 const L='BINGO',letter=n=>L[Math.floor((n-1)/15)];
 const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function card(c,{interactive=false,mark=false,available=false}={}){
  const tag=interactive?'button':'div';
  return '<'+tag+' class="lot-card illustrated '+(mark?'marked ':'')+(available?'available':'')+'" '+(interactive?'data-card="'+c.id+'" aria-pressed="'+mark+'" aria-label="'+safe(c.name)+(available?' disponible':' aún no cantada')+'"':'')+'><span class="artwork art-'+c.id+'" aria-hidden="true"></span><span class="num">'+String(c.id).padStart(2,'0')+'</span><span class="name">'+safe(c.name)+'</span></'+tag+'>';
 }
 const ball=(n,cls='')=>'<div class="ball ball-'+letter(n)+(cls?' '+cls:'')+'" aria-label="'+letter(n)+' '+n+'"><span><small>'+letter(n)+'</small><b>'+n+'</b></span></div>';
 // Bingo card cell; 0 is the free centre square.
 const cell=(n,{mark=false,available=false}={})=>!n?'<div class="bcell free" aria-label="Casilla libre">★<small>LIBRE</small></div>':'<button class="bcell'+(mark?' marked':'')+(available?' available':'')+'" data-card="'+n+'" aria-pressed="'+mark+'" aria-label="'+letter(n)+' '+n+(available?' disponible':' aún no cantado')+'">'+n+'</button>';
 const tile=(l,cls='')=>'<div class="letter-tile'+(cls?' '+cls:'')+'"><span>'+safe(l)+'</span></div>';
 const die=v=>'<div class="die-tile">'+(typeof Icon==='function'?Icon(v?'dice-'+v:'dices'):v)+'</div>';
 const gtile=n=>'<div class="die-tile">'+(typeof Icon==='function'?Icon(n):'')+'</div>';
 const item=(game,id)=>game==='ultima'?gtile('layers'):game==='b21'?gtile('spade'):game==='parchis'?die(id):game==='basta'?tile(id):game==='bingo'?ball(id):card(DECK[id-1]);
 const boardHtml=(game,board,{marks=[],drawn=[]}={})=>game==='bingo'
  ?[...L].map(l=>'<div class="bhead ball-'+l+'">'+l+'</div>').join('')+board.map(n=>cell(n,{mark:marks.includes(n),available:drawn.includes(n)})).join('')
  :board.map(c=>card(DECK[c-1],{interactive:true,mark:marks.includes(c),available:drawn.includes(c)})).join('');
 const back=game=>game==='ultima'?gtile('layers'):game==='b21'?gtile('spade'):game==='parchis'?die(0):game==='basta'?tile('?','back'):game==='bingo'?'<div class="ball-back"><span><b>BINGO</b><small>OSCARLEON GAMES</small></span></div>':'<div class="card-back"><div class="ornament">✺</div><b>LOTERÍA</b><small>OSCARLEON GAMES</small></div>';
 const caption=(game,id)=>game==='ultima'?'¡Última! · soltar todas las cartas':game==='b21'?'21 · la banca reparte':game==='parchis'?(id?'El dado marcó '+id:'¡Empieza la partida!'):game==='basta'?'Palabras que empiecen con «'+id+'»':game==='bingo'?'Columna '+letter(id)+' · número '+id:DECK[id-1].rhyme;
 const speech=(game,id)=>game==='ultima'||game==='b21'?'':game==='parchis'?(id?'Sacó '+id:''):game==='basta'?'Letra '+id+'. ¡'+id+'!':game==='bingo'?letter(id)+'… '+id+'. ¡'+letter(id)+' '+id+'!':DECK[id-1].rhyme+'… '+DECK[id-1].name+'!';
 // Classic 75-number caller board with the called balls lit.
 const board75=drawn=>{const d=new Set(drawn);return '<div class="b75">'+[...L].map((l,c)=>'<div class="b75-row"><b class="ball-'+l+'">'+l+'</b>'+Array.from({length:15},(_,i)=>c*15+i+1).map(n=>'<span'+(d.has(n)?' class="on"':'')+'>'+n+'</span>').join('')+'</div>').join('')+'</div>'};
 return {tile,letter,card,ball,item,boardHtml,back,caption,speech,board75,safe};
})();
