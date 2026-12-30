import test from 'node:test';
import assert from 'node:assert/strict';
import {ps02DescribeDelta as desc,ps02Timeline} from '../src/core/ps02-layout.js';
const page=(id='p',extra={})=>({id,name:'Лист',width:1280,height:720,strokes:[],...extra});
const doc=(pages=[page()],d={})=>({version:2,id:'doc',name:'Курс',pages,activePageId:pages[0].id,...d});
const base={id:'a',tool:'text',name:'Подпись',text:'Физика',font:'Lora',points:[[20,10]],opacity:1};
const val=(o,extra={})=>doc([page('p',{strokes:[o],...extra})]);
test('PS02: history classifies native edits without ghost UI steps or copying raster bytes',()=>{
 for(const [delta,label] of [[{font:'Prata'},'Изменён шрифт'],[{points:[[30,20]]},'Сдвинута подпись'],[{name:'Другое'},'Переименован слой'],[{hidden:true},'Скрыт слой'],[{locked:true},'Заблокирован слой'],[{opacity:.4},'Изменена прозрачность']])
 assert.equal(desc(val(base),val({...base,...delta})),label);
 const img={id:'i',tool:'image',src:'data:image/png;base64,'+'d'.repeat(10000),points:[[4,5]]};
 const a=val(img),b=val({...img,src:img.src+'e'}),c=val({...img,src:img.src+'e',crop:{x:.1,y:0,w:.8,h:.9}});
 assert.deepEqual(ps02Timeline([a],b,[c]),[{i:0,active:false,label:'Исходное состояние'},{i:1,active:true,label:'Заменено фото'},{i:2,active:false,label:'Изменено кадрирование'}]);
 assert.strictEqual(a.pages[0].strokes[0],img);assert.ok(!JSON.stringify(ps02Timeline([a],b,[c])).includes('base64'));
});
test('PS02: across a page switch classify the page actually edited, not the current viewport',()=>{
 const a=page('a',{strokes:[base]}),b=page('b'),m=page('a',{strokes:[{...base,color:'#fff'}]});
 assert.equal(desc(doc([a,b]),doc([m,b],{activePageId:'b'})),'Изменено оформление');
 assert.equal(desc(doc([a,b]),doc([b,a])),'Изменён порядок страниц');
 assert.equal(desc(doc([a,b]),doc([a])),'Удалена страница');
 assert.equal(desc(doc([a]),doc([page('x')])),'Заменена страница');
 assert.equal(desc(doc([a]),doc([page('a',{name:'Кофе'})])),'Переименована страница');
 assert.equal(desc(doc([a]),doc([a],{name:'Мастерская'})),'Переименован проект');
});
