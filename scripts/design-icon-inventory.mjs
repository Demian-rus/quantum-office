/** Print a source inventory as Markdown. No browser, document, or external service. */
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const files=['src/main.js',...fs.readdirSync(path.join(root,'src/core'),{recursive:true}).map(f=>'src/core/'+f).filter(f=>f.endsWith('.js')&&!f.includes('/vendor/'))];
for(const dir of ['demos/ink','demos/ink-bank']){
 if(fs.existsSync(path.join(root,dir)))for(const name of fs.readdirSync(path.join(root,dir)))if(/\.(?:html?|js)$/.test(name))files.push(dir+'/'+name);
}
const rows=[],items=[];
const esc=v=>String(v??'').replaceAll('|','\\|').replace(/\s+/g,' ').slice(0,100);
for(const file of files.sort()){
 const src=fs.readFileSync(path.join(root,file),'utf8'),tags=[...src.matchAll(/<button\b/gi)],dynamic=[...src.matchAll(/createElement\(\s*['"]button['"]\s*\)/g)].length;
 const forms=[...src.matchAll(/<(?:input|select|textarea)\b/gi)].length;
 const bar=[...src.matchAll(/<(?:summary|a)\b/gi)].length;
 const q=src.match(/qo(?:Work|Header|Render)Icon\s*\(/g)?.length||0;
 if(!tags.length&&!forms&&!dynamic&&!q&&!bar)continue;
 rows.push([file,tags.length,dynamic,forms,bar,q]);
 for(const match of tags){
  const pos=match.index,next=src.indexOf('</button>',pos),nextStart=src.indexOf('<button',pos+7);
  const fragment=src.slice(pos,next>=0&&(nextStart<0||next<nextStart)&&next-pos<2200?next:pos+420);
  const open=fragment.match(/^<button\b([\s\S]*?)>/i)?.[1]||'',body=fragment.slice(open.length+8);
  const attr=name=>open.match(new RegExp('\\b'+name+'="([^"]*)"'))?.[1]||'';
  const action=open.match(/\b(data-(?:action|[\w-]*action|ms|ie|eq|org|cmd|preview-step))="([\w:-]+)"/i);
  const identity=action?action[1]+'='+action[2]:attr('id')||open.match(/\bdata-[-\w]+(?=[\s=])/i)?.[0]||'шаблон';
  const mark=body.match(/qo(?:Work|Header|Render)Icon\(\s*['"]([\w-]+)['"]/);
  const sign=body.trim();
  const kind=mark?'SVG: '+mark[1]:/\b(?:qoWorkIcon|qoRenderIcon|toolIcon|<svg\b)/.test(body)?'SVG / динамический':/^[×✕↶↷↑↓‹›✎⇤⇥ⓘ▣←→☷⋯▾⚙＋+−]$/.test(sign)?'Проверить: символьное управление':/[А-Яа-яЁё]/.test(body)?'Текст / составная кнопка':'Динамический / проверить';
  items.push([file+':'+(src.slice(0,pos).match(/\n/g)?.length+1||1),identity,kind,attr('aria-label')||'—',attr('title')||'—']);
 }
}
console.log(['# Инвентаризация интерактивных поверхностей','',
 'Воспроизведение: node scripts/design-icon-inventory.mjs. Это инвентаризация статических шаблонов, а не утверждение, что каждый экземпляр проверен в браузере. Строки в фабриках/циклах создают несколько экземпляров; кнопки, генерируемые JS, и составные атрибуты не всегда разрешимы статически. Числа включают кандидаты в исходниках встроенного Ink. Нативные системные диалоги вне таблицы.','',
 '| Исходник | button-теги | createElement(button) | input/select/textarea | summary/a | вызовы центральной SVG |','| --- | ---: | ---: | ---: | ---: | ---: |',...rows.map(r=>'| '+r.map(esc).join(' | ')+' |'),
 '', '## Как трактовать пробелы','', '«—» указывает на отсутствие буквального атрибута в наблюдаемом фрагменте. Имя может поступать из видимого текста, label или data-модели. Это не заключение об отсутствии accessibility name. Превью формул, операторы, греческие и математические знаки, маркеры текста и примеры начертаний не заменяются декоративной иконкой. UI автономного Ink выполняется в отдельном документе; его собственные иконки и остаточные глифы, произвольные шаблоны, произношение screen reader и реальные состояния при DPI остаются отдельной контрольной поверхностью. Для принятия: Chrome и Windows/WebView2, Tab/Enter, forced colors, 100/125/150/200%, наведение/фокус/нажатие/блокировка.','',
 '| Шаблон | Ключ управления | Графика | Наблюдаемое aria-label | Наблюдаемое title |','| --- | --- | --- | --- | --- |',...items.map(r=>'| '+r.map(esc).join(' | ')+' |')].join('\n'));
