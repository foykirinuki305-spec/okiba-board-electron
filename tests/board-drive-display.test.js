'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const archive=process.argv[2];
const read=n=>{
 if(!archive)return fs.readFileSync(path.join(__dirname,'..',n),'utf8');
 const b=fs.readFileSync(archive),head=JSON.parse(b.toString('utf8',16,16+b.readUInt32LE(12)));
 let obj=head;
 for(const seg of n.split('/'))obj=obj.files[seg];
 const at=8+b.readUInt32LE(4)+Number(obj.offset);
 return b.toString('utf8',at,at+obj.size);
};
const src=read('renderer/app.js'), html=read('renderer/index.html'), main=read('main.js');
for(const label of ['すべて','Cドライブ','Dドライブ','その他'])assert.ok(html.includes('>'+label+'</option>'));
assert.doesNotMatch(html,/id="boardDriveFilter"[^<]*(?:<option[^>]*>[^<]*<\/option>)*<option value="link">/);
assert.match(src,/paintBoardLocation\(\$\('boardDriveBadge'\), boardData\)/);
assert.match(src,/if \(\$\("boardDriveFilter"\)\.value !== "all"\) return; \/\/ never persist a partial order/);
assert.equal((main.match(/location: boardMaterialLocation/g)||[]).length,2);
const start=main.indexOf('function boardMaterialLocation'),end=main.indexOf('async function boardPreview',start);
const source=vm.runInNewContext('('+main.slice(start,end).trim()+')');
const desk='C:\\Users\\QA\\Desktop', folder='C:\\Boards\\QA';
const make=(name,external,folder,entries,files,missing=false)=>({name,external,folder,missing,thumbs:[],kinds:[],count:0,location:source(folder,external,entries,files.map(path=>({path})),desk)});
const fixtures=[
 make('desktop',false,folder,[],[desk+'\\asset.wav']),
 make('stored',true,folder,[{}],[]),
 make('d',true,'D:\\Boards\\QA',[],[],true),
 make('e',false,folder,[],['E:\\Assets\\image.png']),
 make('mixed',false,folder,[],[desk+'\\movie.mp4','D:\\Assets\\sound.wav']),
 make('notDesktop',false,folder,[],[desk+'Old\\test.wav']),
 make('empty',false,folder,[],[])
];
class El{
 constructor(){this.children=[];this.dataset={};this.listeners={};}
 append(...e){this.children.push(...e);}
 appendChild(e){this.append(e);}
 addEventListener(k, f){this.listeners[k]=f;}
 set innerHTML(value){assert.equal(value,'');this.children=[];}
}
const elements=new Map();
const $=key=>{if(!elements.has(key))elements.set(key,new El());return elements.get(key);};
const context=vm.createContext({api:{},$,boardGrid:$('boardGrid'),homeOrder:(xs)=>xs,homeData:{boards:fixtures,positions:{}},tileFor:()=>new El(),
 document:{createElement:()=>new El(),createTextNode:text=>text}});
assert.ok(src.includes('// board-drive-display')&&src.includes('function homeCardPointer'));
vm.runInContext(src.slice(src.indexOf('// board-drive-display'),src.indexOf('function homeCardPointer')),context);
const show=(val,names,labels)=>{
 $('boardDriveFilter').value=val;$('boardDriveFilter').listeners.change();
 const cards=$('boardGrid').children;
 assert.deepEqual(cards.map(c=>c.dataset.name),names);
 assert.deepEqual(cards.map(c=>c.children[2].children[0].textContent),labels);
};
const names=fixtures.map(b=>b.name);
const labels=['C：デスクトップ','C：ボードに保管','D：ボードに保管','E：別のフォルダー','C＋D：複数の場所','C：別のフォルダー','素材なし'];
show('all',names,labels);
show('C',['desktop','stored','mixed','notDesktop'],[labels[0],labels[1],labels[4],labels[5]]);
show('D',['d','mixed'],[labels[2],labels[4]]);
assert.equal($('boardGrid').children[0].children[2].children[1],'接続を確認');
show('other',['e','empty'],[labels[3],labels[6]]);
show('all',names,labels);
for(const [idx,b] of fixtures.entries()){
 const el=new El(); context.paintBoardLocation(el,b); assert.equal(el.textContent,labels[idx]);
}
console.log('Board labels show actual material locations; C includes Desktop and board storage; mixed locations match each drive.');

