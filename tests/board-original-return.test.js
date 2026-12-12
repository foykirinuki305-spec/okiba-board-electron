'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const pkg=process.argv[2];
function read(n){
 if(!pkg)return fs.readFileSync(path.join(__dirname,'..',n),'utf8');
 const b=fs.readFileSync(pkg), h=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12)));
 let x=h;for(const seg of n.split('/'))x=x.files[seg];
 const at=8+b.readUInt32LE(4)+Number(x.offset);return b.toString('utf8',at,at+x.size);
}
const js=read('lib/shortcut.js');
const tools=vm.runInNewContext(js+'\n;({archiveFolderLeaf,originalArchiveName})',{module:{exports:{}},require:require('node:module').createRequire(path.join(__dirname,'..','lib','shortcut.js'))});
assert.equal(tools.archiveFolderLeaf('素材','素材',1),'素材');
assert.equal(tools.archiveFolderLeaf('素材',undefined,2),'素材 (2)');
assert.equal(tools.archiveFolderLeaf('素材','素材',2),'素材 (2) ［元の名前：素材］');
assert.equal(tools.originalArchiveName('素材 (2) ［元の名前：素材］'),'素材');
assert.equal(tools.originalArchiveName('素材 (2)'),'素材 (2)');
assert.equal(tools.originalArchiveName(tools.archiveFolderLeaf('新しい名称','元の名前',1)),'元の名前');
assert.throws(()=>tools.originalArchiveName('素材 ［元の名前：..］'),/安全/);
assert.throws(()=>tools.originalArchiveName('素材 ［元の名前：A\\B］'),/安全/);
const main=read('main.js');
const ui=read('renderer/app.js');
assert.match(ui,/boardBundle:true/);
assert.match(main,/bundle \? bundle\.sources : payload\.paths/);
const start=main.indexOf('  function shouldBundleBoardDrop'), end=main.indexOf('  async function returnToFolder',start);
const prefix='C:\\Users\\QA\\Desktop\\戻し先フォルダ', dest=prefix+'\\素材';
const original='D:\\Boards\\素材 (2) ［元の名前：素材］';
const writes=[], prompts=[];
let exists=false,response=0,entries=[{name:'scene.aup'},{name:'video.mp4'}];
const c=vm.createContext({
 path:path.win32, externalBoards:{validateDirectory(folder){return {folder,identity:folder};}},
 guardBoard:()=>original,
 bf:{scanFolder:()=>entries,loadBoard:()=>({links:[]})},
 require:()=>tools,
 fs:{realpathSync:{native:p=>p},existsSync:()=>exists,mkdirSync:p=>writes.push(p),rmdirSync:p=>writes.push('rmdir:'+p)},
 win:null,dialog:{showMessageBox:async(win, opts)=>{prompts.push(opts);return {response};}}
});
vm.runInContext(main.slice(start,end),c);
(async()=>{
 assert.equal(await c.planBoardBundleReturn('board',prefix), null);
 assert.equal(writes.length,0);assert.ok(prompts[0].detail.includes(dest));
 assert.equal(prompts[0].defaultId,0);
 exists=true;await assert.rejects(c.planBoardBundleReturn('board',prefix),/上書きや結合はしません/);assert.equal(writes.length,0);
 exists=false;response=1;
 const plan=await c.planBoardBundleReturn('board',prefix);
 assert.equal(plan.destination,dest);
 assert.deepEqual(Array.from(plan.sources, p=>path.win32.basename(p)),['scene.aup','video.mp4']);
 assert.deepEqual(writes,[dest]);
 const picked=[path.win32.join(original,'scene.aup'),path.win32.join(original,'video.mp4')];
 assert.equal(c.shouldBundleBoardDrop(original,prefix,{path:prefix,type:'folder'},picked,[]),true);
 assert.equal(c.shouldBundleBoardDrop(original,prefix,{path:prefix+'\\other',type:'folder'},picked,[]),false);
 assert.equal(c.shouldBundleBoardDrop(original,prefix,{path:prefix,type:'desktop'},picked,[]),false);
 assert.equal(c.shouldBundleBoardDrop(original,prefix,{path:prefix,type:'folder'},picked.slice(0,1),[]),false);
 assert.equal(c.shouldBundleBoardDrop(original,prefix,{path:prefix,type:'folder'},[picked[0],picked[0]],[]),false);
 assert.equal(c.shouldBundleBoardDrop(original,prefix,{path:prefix,type:'folder'},picked,['C:\\other']),false);
 entries.push({name:'not-selected.wav'});
 const oldPrompts=prompts.length;
 const dragPlan=await c.planBoardBundleReturn('board',prefix,picked);
 assert.equal(prompts.length,oldPrompts);
 assert.deepEqual(Array.from(dragPlan.sources,p=>path.win32.basename(p)),['scene.aup','video.mp4']);
 await assert.rejects(c.planBoardBundleReturn('board',prefix,[picked[0],path.win32.join(original,'missing.mp4')]),/選んだ素材/);

 if(pkg){
   const registry=read('lib/external-boards.js');
   assert.match(registry,/archiveFolderLeaf\(stem, originalName, n\)/);
   assert.match(main,/moveCtoD \? path.basename\(current\) : undefined/);
 }
 console.log('Original name on D archive; confirmed return recreates only the outer original folder, with no overwrite and unchanged inner names.');
})().catch(e=>{console.error(e);process.exitCode=1;});

