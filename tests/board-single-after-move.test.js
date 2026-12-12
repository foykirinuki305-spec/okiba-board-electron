'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
let main;
if(process.argv[2]){
 const b=fs.readFileSync(process.argv[2]),h=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12))).files['main.js'];
 const off=8+b.readUInt32LE(4)+Number(h.offset);main=b.toString('utf8',off,off+h.size);
}else main=fs.readFileSync(path.join(__dirname,'..','main.js'),'utf8');
assert.match(main,/for \(const n of names\) if \(canonicalMovedBoardId\(n\) === n\)/);
assert.match(main,/name = canonicalMovedBoardId\(name\)/);
assert.match(main,/if \(!result.ok\)[^\n]+\n    rememberMovedBoard\(sourceId,target.id\)/);
let aliases=[],files=[],notes=[],identity='5:10',missing=false;
const old='source',dest='ext:target';
const c=vm.createContext({
 path:path.win32,BASE:'C:\\Boards',
 externalBoards:{isExternal:id=>id.startsWith('ext:'),resolve:(base,id)=>({folder:path.win32.join(base,id),missing:id===dest&&missing}),validateDirectory:()=>({identity})},
 bf:{loadBoard:()=>({links:[],notes,positions:{}}),scanFolder:()=>files},
 fs:{readFileSync:()=>JSON.stringify({version:1,aliases})},
 require:()=>({atomic:(file,raw)=>{assert.equal(file,'C:\\Boards\\.auto-d-move-aliases.json');aliases=JSON.parse(raw).aliases;}})
});
vm.runInContext(main.slice(main.indexOf('  const autoBoardAliasesPath'),main.indexOf('async function boardsState()')),c);
assert.equal(c.canonicalMovedBoardId(old),old);
c.rememberMovedBoard(old,dest);
assert.equal(c.canonicalMovedBoardId(old),dest);
files=[{}];assert.equal(c.canonicalMovedBoardId(old),old);files=[];
notes=[{}];assert.equal(c.canonicalMovedBoardId(old),old);notes=[];
missing=true;assert.equal(c.canonicalMovedBoardId(old),old);missing=false;
identity='5:11';assert.equal(c.canonicalMovedBoardId(old),old);
assert.equal(c.canonicalMovedBoardId(dest),dest);
console.log('Completed alias only hides the original empty board and resolves old shortcuts; changed or offline boards stay visible.');

