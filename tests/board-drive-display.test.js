'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname,'..','renderer',name),'utf8');
const src=read('app.js'), html=read('index.html');
for(const label of ['すべて','Cドライブ','Dドライブ','リンクのみ','その他']) assert.ok(html.includes('>'+label+'</option>'));
assert.match(html,/id="boardDriveBadge"/);
assert.match(src,/paintBoardLocation\(\$\('boardDriveBadge'\), boardData\)/);
assert.match(src,/if \(\$\("boardDriveFilter"\)\.value !== "all"\) return; \/\/ never persist a partial order/);
class El{
 constructor(){this.children=[];this.dataset={};this.listeners={};}
 append(...e){this.children.push(...e);}
 appendChild(e){this.append(e);}
 addEventListener(k, f){this.listeners[k]=f;}
 set innerHTML(value){assert.equal(value,'');this.children=[];}
}
const elements=new Map();
const $=key=>{if(!elements.has(key))elements.set(key,new El());return elements.get(key);};
const fixtures=[
 {name:'local',external:true,folder:'c:\\Fixtures\\local'},
 {name:'storage',external:true,folder:'D:\\Fixture\\storage',missing:true},
 {name:'external',external:true,folder:'E:\\Fixture\\external'},
 {name:'linked',external:false,folder:'C:\\metadata\\linked'}
].map(b=>({...b,thumbs:[],kinds:[],count:0}));
const order = fixtures.map(b=>b.name);
const context=vm.createContext({$,boardGrid:$('boardGrid'),homeOrder:(xs)=>xs,homeData:{boards:fixtures,positions:{}},tileFor:()=>new El(),
 document:{createElement:()=>new El(),createTextNode:text=>text}});
assert.ok(src.includes('// board-drive-display')&&src.includes('function homeCardPointer'));
vm.runInContext(src.slice(src.indexOf('// board-drive-display'),src.indexOf('function homeCardPointer')),context);
const show=(val, names, labels)=>{
 $('boardDriveFilter').value=val; $('boardDriveFilter').listeners.change();
 const cards=$('boardGrid').children;
 assert.deepEqual(cards.map(c=>c.dataset.name),names);
 assert.deepEqual(cards.map(c=>c.children[2].children[0].textContent),labels);
};
show('all',order,['Cドライブ','Dドライブ','Eドライブ','リンクのみ']);
show('C',['local'],['Cドライブ']);
show('D',['storage'],['Dドライブ']);
assert.equal($('boardGrid').children[0].children[2].children[1],'接続を確認');
show('link',['linked'],['リンクのみ']);
show('other',['external'],['Eドライブ']);
show('all',order,['Cドライブ','Dドライブ','Eドライブ','リンクのみ']);
for(const b of fixtures){
 const el=new El();
 context.paintBoardLocation(el,b);
 assert.equal(el.dataset.drive,context.boardLocation(b).key);
 assert.equal(el.title,b.external ? b.folder : '実ファイルは各素材の保存場所にあります');
}
console.log('Board location display/filter passed (C, D disconnected, E, linked, and order restored).');

