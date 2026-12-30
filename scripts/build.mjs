import {bundleComponentGallery} from './ui-component-gallery.mjs';
import {makeOfflineZip} from './offline-zip.mjs';
import {qwPrintStyles,QW_PUBLISH_CSS,qwAlignSVGText,qwMeasureSVGInk,qwPreparePrintDocument} from '../src/core/work-layout.js';
import {QW_PRINT_FONT_CSS} from '../src/core/work-print-fonts.js';
import {verifyNativeStorageContract} from './native-storage-contract.mjs';
import {readFileSync,mkdirSync,writeFileSync,copyFileSync} from 'node:fs';
import {isAbsolute,relative,resolve,sep} from 'node:path';
const root=resolve(import.meta.dirname,'..');const releaseVersion=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8')).version;const read=p=>readFileSync(resolve(root,p),'utf8').replace(/\r\n/g,'\n');
const mathFont=readFileSync(resolve(root,'src/vendor/fonts/DejaVuMathTeXGyre.ttf')).toString('base64');
const stixFace=(name,file)=>'@font-face{font-family:"'+name+'";src:url(data:font/woff2;base64,'+
  readFileSync(resolve(root,'src/vendor/fonts/'+file+'.woff2')).toString('base64')+
  ') format("woff2");font-weight:400;font-style:normal;font-display:block}';
const mathFontCSS='/*!\n'+read('docs/licenses/STIX-Two-Math.txt')+'*/\n'+
  stixFace('QO STIX','STIXTwoMath-Regular')+stixFace('QO STIX Input','QO-STIX-Input')+
  '/*!\n'+read('docs/licenses/DejaVu-Math.txt')+'*/\n'+
  '@font-face{font-family:"QO Math";src:url(data:font/ttf;base64,'+mathFont+') format("truetype");font-weight:400;font-display:block}';
function bundleCSS(file, stack = []) {
  if (stack.includes(file)) throw Error('CSS import cycle: ' + file);
  return read(file).replace(/@import\s+"([^"\n]+)";/g, (_, name) => {
    const target=resolve(root, file, '..', name);
    const sourcePath=relative(resolve(root,'src'),target);
    if (isAbsolute(sourcePath)||sourcePath==='..'||sourcePath.startsWith('..'+sep)) throw Error('CSS import outside src');
    return bundleCSS(relative(root,target), [...stack, file]);
  });
}
// Experimental opt-in, no effect on a normal release build. Only enumerated directions are permitted.
const artDirection=process.env.QO_ART_DIRECTION||'';
if(artDirection&&!['precision','editorial','professional'].includes(artDirection))throw Error('Unknown QO_ART_DIRECTION');
const artAttr=artDirection?' data-qo-art-direction="'+artDirection+'"':'';
const homeDirection=process.env.QO_HOME_DIRECTION||(artDirection?'':'creative');
if(homeDirection&&(!['creative','professional','editorial'].includes(homeDirection)||artDirection))throw Error('Invalid standalone DESIGN06 home direction');
const homeAttr=homeDirection?' data-qo-home-direction="'+homeDirection+'"':'';
const homeStyles=homeDirection?read('src/styles/design06-home.css')+'\n'+read('src/styles/design06-'+homeDirection+'.css'):'';
const labRead=p=>artDirection?read(p):'';
const labStyles=['components','shell','editors','creative','education'].map(n=>labRead('src/styles/design05-'+n+'-lab.css')).join('\n');
const styles=bundleCSS('src/styles.css')+read('src/styles/ps01-typefaces.css')+read('src/styles/ps03-typefaces.css')+read('src/styles/ps01-typography.css')+read('src/styles/photo-studio-workspace.css')+read('src/styles/ps-export.css')+read('src/styles/ps-photo-editor.css')+read('src/styles/ps02-viewport.css')+read('src/styles/ps02-layout.css')+read('src/styles/ps03-inspector.css')+read('src/styles/ps02-left.css')+read('src/styles/ps02-library.css')+read('src/styles/scientific-library04.css')+QW_PUBLISH_CSS+(artDirection?'\n'+labStyles:'')+(homeDirection?'\n'+homeStyles:'')+read('src/styles/ps04-start.css')+read('src/styles/ps04-shell-type.css');const sources=['src/core/command-motion.js','src/vendor/jszip.min.js','src/vendor/pdf-lib.min.js','src/core/dates.js','src/core/formulas.js','src/core/workbook.js','src/core/charts.js','src/core/conditional.js','src/core/validation.js','src/core/data-transform.js','src/core/xlsx-charts.js','src/core/printing.js','src/core/xlsx-print.js','src/core/reference-move.js','src/core/clipboard.js','src/core/structure.js','src/core/store.js','src/core/xlsx.js','src/core/recalculation.js','src/core/direct-file.js','src/core/studio-text.js','src/core/studio-photo.js','src/core/studio-model.js','src/core/diagnostic-presets.js','src/core/diagnostic-question-bank.js','src/core/workspace-icons.js','src/core/diagnostics.js','src/core/diagnostic-media.js','src/core/diagnostic-workbench.js','src/core/writer-navigation.js','src/core/writer-page-layout.js','src/core/writer-docx.js','src/core/writer-paragraph.js','src/core/ink/board-geometry.js','src/core/ink/image-model.js','src/core/ink/paper.js','src/core/ink/ink01-geometry2d.js','src/core/ink/appearance.js','src/core/ink/ink.js','src/core/ink/shapes.js','demos/ink-bank/contract.js','src/core/bank-backup.js','src/core/bank-assets.js','src/core/ink/image-staging.js','src/core/ink/image-resources.js','src/core/office-backup.js','src/core/office-editing.js','src/core/writer-symbols.js','src/core/writer-toc.js','src/core/sheet-mini-toolbar.js','src/core/work-classification.js','src/core/work-solids.js','src/core/ink/solids.js','src/core/work-physics.js','src/core/work-text-style.js','src/core/scientific-graph.js','src/core/scientific-time04.js','src/core/scientific-physics-lab.js','src/core/scientific-physics.js','src/core/scientific-geometry.js','src/core/scientific-dc03.js','src/core/scientific-art.js','src/core/work-model.js','src/core/work-geometry.js','src/core/work-labels.js','src/core/ink/formula-glyphs.js','src/core/ink/stix-glyphs.js','src/core/work-content.js','src/core/work-live-editor.js','src/core/work-equation.js','src/core/work-print-fonts.js','src/core/work-print-theme.js','src/core/work-layout.js','src/core/work-print.js','src/vendor/zip64.min.js','src/vendor/js-sha256.min.js','src/core/bank-zip64.js','src/core/bank-migration.js','src/core/bank-repository.js','src/core/sqlite-bank-repository.js','src/core/work-classification-controls.js','src/core/work-author-controls.js','src/core/work-illustrations.js','src/core/work-matching.js','src/core/scientific-constructions.js','src/core/scientific-geometry-ui.js','src/core/work-builder.js','src/core/ink-bank-science.js','src/core/work-ink.js','src/core/material-store.js','src/core/material-directory.js','src/core/material-archive.js','src/core/material-objects.js','src/core/material-annotations.js','src/core/material-illustration.js','src/core/material-science.js','src/core/material-selection.js','src/core/material-sections.js','src/core/material-export.js','src/core/material-position.js','src/core/material-ink.js','src/core/material-format.js','src/core/material-quick-format.js','src/core/material-studio.js','src/core/scientific-library04-data.js','src/core/scientific-library04.js','src/core/illustration-library.js','src/core/education-session.js','src/main.js','src/core/student-hub.js'];
sources.splice(sources.indexOf('src/main.js'),0,'src/core/office-slides.js','src/core/workspace-layout.js');
sources.splice(sources.indexOf('src/main.js'),0,'src/core/appearance.js','src/core/appearance-settings.js');
sources.splice(sources.indexOf('src/main.js'),0,'src/core/sheet-formula-links.js','src/core/studio-inspector.js','src/core/design05-education-lab.js');
if(artDirection)for(const p of ['design05-shell-home','design05-creative-lab','design05-editors-lab'].map(n=>'src/core/'+n+'.js'))sources.splice(sources.indexOf('src/main.js'),0,p);
if(homeDirection)sources.splice(sources.indexOf('src/main.js'),0,'src/core/design06-'+homeDirection+'.js','src/core/design06-home.js');
sources.splice(sources.indexOf('src/main.js'),0,'src/core/ps-photo-editor.js','src/core/studio-project.js','src/core/studio-drafts.js','src/core/studio-project-runtime.js','src/core/ps-art-media.js','src/core/ps03-art-media.js','src/core/ps03-art.js','src/core/ps-catalog.js','src/core/ps-export.js','src/core/ps03-art-previews.js','src/core/photo-studio-workspace.js','src/core/ps01-type-ui.js');
sources.splice(sources.indexOf('src/main.js'),0,'src/core/ps02-viewport.js','src/core/ps02-layout.js','src/core/ps02-library.js','src/core/ps02-library-runtime.js','src/core/ps03-shapes.js','src/core/ps02-left.js','src/core/ps03-inspector.js');
const draftSources=new Set(['src/core/store.js','src/core/diagnostic-question-bank.js','src/core/diagnostics.js','src/core/diagnostic-workbench.js','src/core/work-builder.js','src/core/material-position.js','src/core/material-studio.js','src/core/education-session.js','src/main.js','src/core/student-hub.js','src/core/studio-project-runtime.js']);
verifyNativeStorageContract(Object.fromEntries([...draftSources].map(p=>[p,read(p)])),read('src/core/native-drafts-bootstrap.js'),read('src-tauri/src/drafts.rs'));
const inkTemplate=read('demos/ink-bank/index.html').replace('<html lang="ru">','<html lang="ru"'+artAttr+'>').replace(/<iframe id="office"[^>]*><\/iframe>/,'')
 .replace(/<link rel="stylesheet"[^>]*>|<script (?:defer|type="module")[^>]*><\/script>/g,'')
 .replace('<main id="library">','<main id="library" hidden>').replace('Открытие синтетического банка…','Подготовка листов…');
const inkCSS=read('src/styles/command-motion.css')+'\n'+read('demos/ink/ink.css')+'\n'+read('demos/ink-bank/bank.css')+'\n'+read('demos/ink-bank/bank-science.css')+'\n'+read('src/styles/ink-creative.css')+'\n'+read('src/styles/control-layout.css')+'\n'+read('src/styles/design-integration01.css')+'\n'+read('src/styles/design-integration02-components.css')+'\n'+read('src/styles/design-integration03-buttons.css')+(artDirection?'\n'+labRead('src/styles/design05-ink-lab.css'):'')+'\n'+read('src/styles/ink01-insert.css')+'\n'+read('src/styles/ink01-workspace.css');
const inkJS=['src/core/command-motion.js','src/core/ink/board-geometry.js','src/core/ink/image-model.js','src/core/ink/image-geometry.js','src/core/ink/image-view.js','src/core/ink/paper.js','src/core/work-solids.js','src/core/ink/solids.js','src/core/ink/ink01-geometry2d.js','src/core/ink/appearance.js','src/core/ink/ink.js','src/core/ink/shapes.js','src/core/ink/shape-surface.js','src/core/ink/surface.js','demos/ink/cursor.js','demos/ink-bank/contract.js','demos/ink-bank/publisher.js','demos/ink-bank/professional.js','demos/ink-bank/tools.js','src/core/ink/paper-editor.js','src/core/ink/creative.js','src/core/ink/bank-science.js','src/core/ink/scientific-export.js','src/core/ink/ink01-insert.js','src/core/ink/ink01-workspace.js','demos/ink-bank/app.js'].map(p=>read(p).replace(/^export \{[^\n]*\};?\r?\n/gm,'').replace(/^export /gm,'')).join('\n');
const inkHTML=inkTemplate.replace('</head>',()=>'<style>'+inkCSS+'</style></head>').replace('</body>',()=>'<script>'+inkJS.replace(/<\/script/gi,'<\\/script')+'</script></body>');
const bundle=native=>'const QO_INK_EDITOR_HTML='+JSON.stringify(native?'':inkHTML)+';\nconst QO_RELEASE_VERSION='+JSON.stringify(releaseVersion)+';\nconst QW_MATH_FONT_CSS='+JSON.stringify(mathFontCSS)+';\n'+sources.map(x=>{
 let code=read(x).replace(/^import .*?;\r?\n/gm,'').replace(/^export \{[^\n]*\};?\r?\n/gm,'').replace(/^export /gm,'');
 if(native&&draftSources.has(x))code=code.replace(/\bglobalThis\.localStorage\b/g,'globalThis.qoDraftStorage').replace(/(?<![\w.])localStorage(?=\.)/g,'globalThis.qoDraftStorage');
 return code;
}).join('\n\n');
const js=bundle(false);
const qxBrandFavicon=readFileSync(resolve(root,'brand/qx/masters/qx-primary.svg')).toString('base64');
const html=`<!doctype html><html lang="ru"${artAttr}${homeAttr}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#111b31"><meta name="quantum-office-version" content="${releaseVersion}"><meta name="quantum-office-build" content="TASK144"><link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${qxBrandFavicon}"><title>Quantum Office ${releaseVersion} — Таблицы</title><style>${styles}</style></head><body><div id="app"></div><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
mkdirSync(resolve(root,'dist'),{recursive:true});writeFileSync(resolve(root,'dist/index.html'),html);writeFileSync(resolve(root,'Quantum-Office.html'),html);const zipped=await makeOfflineZip(html);writeFileSync(resolve(root,'Quantum-Office.zip'),zipped);console.log(`Built offline HTML: ${(Buffer.byteLength(html)/1024).toFixed(1)} KB`);

// A separately named experimental artifact, never the default HTML or native app.
if(process.env.QO_STORAGE_INTEGRATION_BUILD==='1'){
 const integration=html.replace('<meta name="quantum-office-build"','<meta name="quantum-office-storage-integration" content="true"><meta name="quantum-office-build"');
 writeFileSync(resolve(root,'Quantum-Office-Storage-Integration.html'),integration);
}
if(process.env.QO_ARCHIVE_TRIAL_BUILD==='1'){
 const trial=html.replace('<meta name="quantum-office-build"','<meta name="quantum-office-archive-trial" content="true"><meta name="quantum-office-build"').replace('<title>Quantum Office ','<title>Испытательный банк ZIP64 — Quantum Office ');
 writeFileSync(resolve(root,'Quantum-Office-Archive-Trial.html'),trial);
}
// The catalog is bundled from the same production CSS, with no external requests.
const catalog=bundleComponentGallery(styles,read);
writeFileSync(resolve(root,'dist/components.html'),catalog);

// Same source bundle; native marker makes unavailable IPC fail closed. External script is CSP-compatible.
mkdirSync(resolve(root,'dist-native'),{recursive:true});writeFileSync(resolve(root,'dist-native/index.html'),html.replace('<style>'+styles+'</style>','<link rel="stylesheet" href="./app.css">').replace('<meta name="quantum-office-build"','<meta name="quantum-office-native" content="true"><meta name="quantum-office-build"').replace(/<script>[\s\S]*<\/script><\/body>/,'<script src="draft-bootstrap.js"></script></body>'));writeFileSync(resolve(root,'dist-native/app.js'),bundle(true));writeFileSync(resolve(root,'dist-native/draft-bootstrap.js'),read('src/core/native-drafts-bootstrap.js'));

// Keep static styles in same-origin assets. Tauri adds a CSP nonce to inline <style>
// in bundled HTML; that nonce disables the configured unsafe-inline for style attributes.
writeFileSync(resolve(root,'dist-native/ink.html'),inkTemplate.replace('</head>','<link rel="stylesheet" href="ink.css"><script defer src="ink.js"></script></head>'));
writeFileSync(resolve(root,'dist-native/ink.js'),inkJS);
writeFileSync(resolve(root,'dist-native/ink.css'),inkCSS);
writeFileSync(resolve(root,'dist-native/app.css'),styles+'\n'+QW_PRINT_FONT_CSS+'\n'+mathFontCSS);
for(const orientation of ['portrait','landscape']){writeFileSync(resolve(root,'dist-native/print-'+orientation+'.css'),qwPrintStyles(orientation,'spread',mathFontCSS));writeFileSync(resolve(root,'dist-native/print-'+orientation+'-ink-pinned.css'),qwPrintStyles(orientation,'spread',mathFontCSS,true));}

// Standalone print document uses exactly the three functions embedded by the browser renderer.
// Do not strip imports from the full stylesheet module: top-level CSS dependencies
// (including QW_EDUCATION_TEXT_CSS) would be unbound in this classic-script scope.
const printSource=[qwAlignSVGText,qwMeasureSVGInk,qwPreparePrintDocument].map(fn=>fn.toString()).join(';\n');
writeFileSync(resolve(root,'dist-native/print.js'),printSource+';\nwindow.qwPrintReady=qwPreparePrintDocument().catch(error=>{window.__qwPrintError=error.message;document.body.textContent=error.message;document.body.className="qw-print-error";return null;});');
