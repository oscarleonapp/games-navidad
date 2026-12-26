const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'), engine=require('./dist/engine.js');
const crypto=require('node:crypto'),{loadEnv}=require('./scripts/access.cjs');loadEnv();
const root=path.join(__dirname,'dist'),port=Number(process.env.PORT)||8787;let state;
// Family key from .env (GAME_KEY). Compared through SHA-256 digests with timingSafeEqual (no early-exit timing leak).
const GAME_KEY=process.env.GAME_KEY||'',digest=v=>crypto.createHash('sha256').update(String(v||'')).digest();
const keyOk=req=>!GAME_KEY||crypto.timingSafeEqual(digest(req.headers['x-game-key']),digest(GAME_KEY));
// Persist the room so a restart keeps the same host (and the round) instead of handing the room to whoever rejoins first.
const saveFile=process.env.STATE_FILE||path.join(__dirname,'.loteria-sala.json');
try{const s=JSON.parse(fs.readFileSync(saveFile,'utf8'));if(s&&typeof s.host==='string'&&Array.isArray(s.players)&&s.players.some(p=>p.id===s.host)&&Array.isArray(s.drawn)&&Array.isArray(s.remaining)&&engine.patterns[s.mode]){state=engine.migrate(s);console.log('Sala restaurada: ronda '+s.round+', '+s.players.length+' jugadores.')}}catch(e){}
// Sync write + rename: tiny file, and avoids two async writes interleaving on the temp file.
const save=()=>{try{fs.writeFileSync(saveFile+'.tmp',JSON.stringify(state));fs.renameSync(saveFile+'.tmp',saveFile)}catch(e){console.error('No se pudo guardar la sala:',e.message)}};
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
// Player ids are secret tokens: each client only ever receives its own filtered view.
const validId=id=>typeof id==='string'&&id.length>=8&&id.length<=100;
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/api/lan')return send(res,200,{lan:true});
 // access.js is generated per server: {server:true} makes the page ask for the key and check it here.
 if(u.pathname==='/access.js'){res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'});return res.end('const ACCESS='+(GAME_KEY?'{server:true}':'null')+';\n')}
 if(u.pathname==='/api/check')return keyOk(req)?send(res,200,{ok:true}):send(res,401,{error:'Clave incorrecta'});
 if(u.pathname.startsWith('/api/')&&!keyOk(req))return send(res,401,{error:'Clave incorrecta'});
 // TV screen: public spectator view (no player's board, no host-only data). Viewing with an empty id matches nobody.
 if(u.pathname==='/api/tv')return state?send(res,200,engine.view(state,'')):send(res,404,{error:'Sala no iniciada'});
 if(u.pathname==='/api/state'){const id=req.headers['x-player-id'];if(!state)return send(res,404,{error:'Sala no iniciada'});if(!validId(id)||!state.players.some(p=>p.id===id))return send(res,403,{error:'Debe entrar a la sala'});return send(res,200,engine.view(state,id))}
 if(u.pathname==='/api/action'&&req.method==='POST'){
 try{let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>4096)throw Error('Solicitud demasiado grande')}const a=JSON.parse(raw);if(!validId(a.id))throw Error('Identificador inválido');if(!state){if(a.type!=='join')throw Error('Entre a la sala');state=engine.create(a.id,'Anfitrión')}else engine.update(state,a.id,a);save();return send(res,200,engine.view(state,a.id))}catch(e){return send(res,400,{error:e.message})}
 }
 const p=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+path.sep))return send(res,403,{error:'Acceso denegado'});fs.readFile(p,(err,buf)=>{if(err)return send(res,404,{error:'No encontrado'});const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.zip':'application/zip','.webp':'image/webp','.png':'image/png'};res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(buf)})
});
server.listen(port,'0.0.0.0',()=>{console.log('LOTERÍA LATINA · Servidor LAN');console.log('Local: http://localhost:'+port);try{for(const addresses of Object.values(os.networkInterfaces()))for(const a of addresses)if(a.family==='IPv4'&&!a.internal)console.log('Compartir con jugadores: http://'+a.address+':'+port)}catch(e){console.log('Consulte la IP local de su equipo para compartirla.');}console.log('Mantenga esta terminal abierta. Ctrl+C para detener.')});
