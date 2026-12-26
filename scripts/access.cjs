// Clave de acceso. La clave real vive solo en .env (local) o en el secreto GAME_KEY de GitHub Actions; lo que se
// publica en dist/access.js es una huella PBKDF2 con sal, que sirve para la pantalla de "Escriba la clave".
// La protección real está en la sala: el anfitrión exige a cada dispositivo un HMAC del desafío con la clave.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
function loadEnv(){try{for(const l of fs.readFileSync(path.join(root,'.env'),'utf8').split(/\r?\n/)){const m=l.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2')}}catch(e){}}
function accessJs(key){
 if(!key)return 'const ACCESS=null; // Sin GAME_KEY: el juego no pide clave.\n';
 const salt=crypto.randomBytes(16).toString('hex'),iter=210000,hash=crypto.pbkdf2Sync(key,Buffer.from(salt,'hex'),iter,32,'sha256').toString('hex');
 return 'const ACCESS='+JSON.stringify({salt,iter,hash})+';\n';
}
module.exports={loadEnv,accessJs};
if(require.main===module){
 loadEnv();const key=process.env.GAME_KEY||'';
 if(key&&key.length<10)console.warn('Aviso: GAME_KEY tiene menos de 10 caracteres; use una clave más larga.');
 fs.writeFileSync(path.join(root,'dist','access.js'),accessJs(key));
 console.log(key?'Clave de acceso configurada en dist/access.js (solo la huella, no la clave).':'Sin GAME_KEY: el juego queda abierto, sin clave.');
}
