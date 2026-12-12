'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const archive=process.argv[2];
let src;
if(archive){
 const b=fs.readFileSync(archive),h=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12))).files['main.js'];
 const offset=8+b.readUInt32LE(4)+Number(h.offset);
 src=b.toString('utf8',offset,offset+h.size);
} else src=fs.readFileSync(path.join(__dirname,'..','main.js'),'utf8');
const section=(from,to)=>{const a=src.indexOf(from);assert.notEqual(a,-1);const b=src.indexOf(to,a);assert.notEqual(b,-1);return src.slice(a,b);};
async function main(){
 const calls=[], srcBoard={name:'今週の編集',folder:'C:\\board\\今週の編集',external:false};
 const root='D:\\OkibaBoard　⒟用　動画保存場所';
 const target=root+'\\今週の編集 (2)';
 let response=0, links=[{path:'C:\\素材\\sample.wav'}];
 const options={
  BASE:'C:\\board',path:path.win32,bf:{BOARD_FILENAME:'.okiba-board.json'},
  fs:{readFileSync:()=>JSON.stringify({links}),existsSync:()=>true},
  externalBoards:{
   resolve:()=>srcBoard,
   planStorageFolder:(base,parent,name,id)=>{calls.push(['plan',base,parent,name,id]);return {folder:target};},
   prepareStorageFolder:p=>{assert.equal(p.folder,target);calls.push('prepare');return {folder:target,identity:'id'};},
   create:(base,p,name,opts)=>{assert.equal(p,target);assert.equal(name,srcBoard.name);assert.equal(opts.newFolderIdentity,'id');calls.push('create');return {id:'target-id'};}
  },
  dialog:{showMessageBox:async(win, settings)=>{calls.push(settings);return {response};}},
  requireStorageIdle:()=>{},migrationService:{
   plan:async(...x)=>{assert.deepEqual(x,['source-id','target-id']);calls.push('preflight');},
   migrate:async()=>{calls.push('migrate');return {ok:true};}
  },
  boardsState:async()=>({}),win:null
 };
 options.rememberMovedBoard=()=>{}; options.setImmediate=setImmediate; options.require=()=>({sanitizeShortcutName:s=>s}); const c=vm.createContext(options);
 vm.runInContext(section('  let activeBoardMoveProgress','  ipcMain.handle(\'migrate-board\''),c);
 const linked=c.moveLinkedBoardToNamedD;
 assert.ok((await linked('source-id',srcBoard)).cancelled);
 assert.equal(calls.length,2);
 assert.equal(calls[0][2],root);
 assert.equal(calls[0][3],srcBoard.name);
 assert.match(calls[1].detail,/移動先：D:/);
 assert.ok(calls[1].detail.includes(target));
 assert.equal(calls[1].defaultId,0); assert.equal(calls[1].message,"Cの素材をDに移動しますか？"); assert.equal(calls[1].buttons[1],"Dへ移動");
 response=1;calls.length=0;assert.ok((await linked('source-id',srcBoard)).ok);
 assert.deepEqual(calls.slice(2),['prepare','create','preflight','migrate']);
 links=[{path:'E:\\素材\\sample.wav'}];calls.length=0;
 await assert.rejects(linked('source-id',srcBoard),/Cドライブ/);assert.equal(calls.length,0);
 const pivot=src.indexOf("  ipcMain.handle('migrate-board',");
 const endHandler=src.indexOf("\n  });",pivot);
 c.storageReady=Promise.resolve(); c.guardBoard=()=>srcBoard.folder;
 c.bf.listBoards=()=>[];
 c.externalBoards.list=()=>[{id:'target-existing',folder:target,external:true,name:'existing'}];
 const baseResolve=c.externalBoards.resolve;
 c.externalBoards.resolve=(base,id)=>id==='target-existing' ? {id,folder:target,external:true,name:'existing'} : baseResolve(base,id);
 let handler;
 c.ipcMain={handle:(ch,fn)=>{assert.equal(ch,'migrate-board');handler=fn;}};
 vm.runInContext(src.slice(pivot,endHandler+6),c);
 calls.length=0;response=0;links=[{path:srcBoard.folder}];
 assert.ok((await handler(null,'source-id',false)).cancelled);
 assert.equal(calls.length,2);
 assert.equal(calls[1].message,'Cの素材をDに移動しますか？');
 assert.match(calls[1].detail,/ボード内の配置は変わりません/);
 calls.length=0;
 assert.ok((await handler(null,'source-id',true)).cancelled);
 assert.equal(calls.length,1);
 assert.equal(calls[0].message,'移行先の空ボードを選んでください');
 assert.equal(calls[0].buttons.length,2);

 if(src.includes('  async function pickStorageFolder(')){
   vm.runInContext(section('  const storageParents =','  ipcMain.handle(\'relocate-storage-board\''),c);
   calls.length=0;
   response=1; await c.pickStorageFolder(srcBoard.name,'C:\\board\\OldName','id','OldName');
   assert.equal(calls[1][2],root);
   assert.equal(calls[1][3],srcBoard.name);
 }
 console.log('Named D move: exact path, default cancellation, no creation before confirmation, existing filename rules and C-only source checks.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});

