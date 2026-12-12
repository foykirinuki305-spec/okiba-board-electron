'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','main.js'),'utf8');
function verify(start,end, fixtures, expected){
 const block=src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
 const prompt=block.split('\n').find(x=>x.includes('boardMoveTitle('));
 assert.ok(prompt,'correct confirmation available');
 const source=src.match(/function boardMoveTitle\(folder[^)]*\) \{[\s\S]*?\n  \}/)[0];const boardMoveTitle=vm.runInNewContext('(' + source + ')'); assert.equal(boardMoveTitle('C:\\\\some'), 'Cドライブへ移動しますか？'); const payload=vm.runInNewContext(prompt.slice(prompt.indexOf('win,{')+4,prompt.lastIndexOf(');')).replace(/^/,'(')+')',{...fixtures,boardMoveTitle,autoD:false}); assert.equal(payload.message,'Dドライブへ移動しますか？');
 assert.match(payload.detail,/^移動先：D:\\検証\\移動先\n移動元：C:\\検証\\移動元\n/);
 assert.ok(payload.detail.includes('素材のファイル名は変わりません。'));
 assert.equal(payload.buttons[0],expected);
 assert.equal(payload.defaultId,0);
 assert.equal(payload.cancelId,0);
}
verify("ipcMain.handle('migrate-board'","return {ok:true,home:await boardsState()}",{source:{folder:'C:\\検証\\移動元'},target:{folder:'D:\\検証\\移動先'}},'中止');
if(src.includes("ipcMain.handle('relocate-storage-board'")) {
 const start=src.indexOf("ipcMain.handle('relocate-storage-board'");
 const block=src.slice(start,src.indexOf("function planNewStorageBoard",start));
 assert.match(block,/boardMoveTitle\(target, current\)/);
 assert.match(block,/'移動先：' \+ target, '移動元：' \+ current, '', '素材のファイル名は変わりません。'/);
 assert.match(block,/if \(confirmed.response !== 1\) return/);
}
console.log('Move confirmation shows full target, source, and unchanged file names; defaults to cancel.');
