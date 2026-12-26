// Regenerates dist/loteria-lan.zip (README, server.cjs, dist/) using only Node built-ins.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const out=path.join(__dirname,'dist','loteria-lan.zip');
const files=['README.md','server.cjs','.env.example','scripts/access.cjs'];
(function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())walk(p);else if(p!==out)files.push(path.relative(__dirname,p))}})(path.join(__dirname,'dist'));
const crcT=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(const x of b)c=crcT[(c^x)&255]^(c>>>8);return(~c)>>>0};
const parts=[],central=[];let off=0;
for(const f of files){const name=Buffer.from('loteria-latina/'+f.split(path.sep).join('/')),data=fs.readFileSync(path.join(__dirname,f)),z=zlib.deflateRawSync(data),c=crc(data);
 const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x0800,6);h.writeUInt16LE(8,8);h.writeUInt32LE(c,14);h.writeUInt32LE(z.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(name.length,26);
 const e=Buffer.alloc(46);e.writeUInt32LE(0x02014b50,0);e.writeUInt16LE(20,4);e.writeUInt16LE(20,6);e.writeUInt16LE(0x0800,8);e.writeUInt16LE(8,10);e.writeUInt32LE(c,16);e.writeUInt32LE(z.length,20);e.writeUInt32LE(data.length,24);e.writeUInt16LE(name.length,28);e.writeUInt32LE(off,42);
 parts.push(h,name,z);central.push(e,name);off+=30+name.length+z.length}
const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(off,16);
fs.writeFileSync(out,Buffer.concat([...parts,cd,end]));console.log('Creado',out,files.length,'archivos');
