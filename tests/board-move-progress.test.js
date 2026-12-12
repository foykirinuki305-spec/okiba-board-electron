'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const packed=process.argv[2];
const read=n=>{
 if(!packed)return fs.readFileSync(path.join(__dirname,'..',n),'utf8');
 const b=fs.readFileSync(packed),h=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12)));
 let x=h;for(const seg of n.split('/'))x=x.files[seg];
 const at=8+b.readUInt32LE(4)+Number(x.offset);return b.toString('utf8',at,at+x.size);
};
function cut(src,a,b){const start=src.indexOf(a);assert.notEqual(start,-1);const end=src.indexOf(b,start);assert.notEqual(end,-1);return src.slice(start,end);}
const app=read('renderer/app.js'),main=read('main.js');
assert.match(read('preload.js'),/onBoardMoveProgress/);
assert.match(read('renderer/index.html'),/id="boardMoveProgress"[^>]+hidden/);
assert.match(read('lib/board-migration-service.js'),/onProgress\(\{phase:'preparing',done:0,verified:0,total:items.length\}\)/);
assert.doesNotMatch(main,/return withBoardMoveProgress\(async\(\)=>\{\s+if \(confirmation.response/);
const render=vm.runInNewContext('('+cut(app,'function boardMoveProgressText','api.onBoardMoveProgress').trim()+')');
const events=[];
const c=vm.createContext({win:{isDestroyed:()=>false,webContents:{send:(channel,p)=>{assert.equal(channel,'board-move-progress');events.push(p);}}},setImmediate});
vm.runInContext(cut(main,'  let activeBoardMoveProgress','  function boardMoveTitle'),c);
async function verify(){
 await c.withBoardMoveProgress(async()=>{
  assert.equal(events[0].phase,'preparing');
  assert.equal(render(events[0]).title,'移動の準備中');
  c.publishBoardMoveProgress({phase:'verify',verified:5,done:0,total:59});
  c.publishBoardMoveProgress({phase:'verify',bytes:2000000,total:5000000});
  assert.equal(render(events.at(-1)).text,'転送・照合済み 5 / 59件');
  c.publishBoardMoveProgress({phase:'verified',verified:59,done:0,total:59});
  assert.equal(render(events.at(-1)).title,'移動の仕上げ中');
  assert.equal(render(events.at(-1)).finished,false);
  c.publishBoardMoveProgress({phase:'finalizing',verified:59,done:20,total:59});
  assert.equal(render(events.at(-1)).text,'移動完了 20 / 59件');
 });
 assert.equal(render(events.at(-1)).text,'全59件の移動が完了しました');
 await assert.rejects(c.withBoardMoveProgress(async()=>{throw Error('file is locked')}),/file is locked/);
 assert.match(render(events.at(-1)).title,/完了できません/);
 assert.equal(c.publishBoardMoveProgress({phase:'verify'}),false);
 console.log('Prepared state is immediate; verified totals are distinct from completion; failures remain visible.');
}
verify().catch(e=>{console.error(e);process.exitCode=1;});

