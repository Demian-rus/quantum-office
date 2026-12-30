import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
const source=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),main=source('src/main.js');
function fn(name){const start=main.indexOf('function '+name+'(');assert.ok(start>=0,name);const t=main.slice(start+1).search(/^(?:async )?function |^(?:const |let |app\.|window\.|document\.)/m);return main.slice(start,start+1+t);}
import {psUiCommand,psPageStrip,psStudioGallery} from '../src/core/photo-studio-workspace.js';
function harness(){
 const stage={dataset:{}},pageState={id:'ui-test-page',name:'Тестовая страница',width:1000,height:620,strokes:[]};const ctx=vm.createContext({document:{querySelector:()=>stage},innerWidth:1280,esc:String,psGalleryOpen:false,psFocus:false,psShowSafe:false,psPageStrip,psStudioGallery,psBrowse:{query:'',cat:'',onlyFav:false,favorites:new Set()},psRows:()=>[],qoPhotoFile:'Мой проект',psDraftStatusText:()=>'Черновик',psLivePage:()=>pageState,psProjectPages:()=>[pageState],psProjectActiveId:()=>pageState.id,qoPhotoLayerRowsHTML:()=>'',qoWorkspaceTab:{photo:'home'},
 qoPhotoSelection:()=>[],qoPhotoObject:()=>null,qoPhotoBounds:()=>({x:1,y:2,w:3,h:4}),qoPhotoImageInspector:()=>'',qoPhotoColorPanel:()=>'',qoPhotoCropBar:()=>'',qoPhotoPickerBar:()=>'',qoPhotoCanvasW:1000,qoPhotoCanvasH:620,qoPhotoZoom:1.25,qoPhotoTool:'select',qoPhotoSidebar:'drawing',qoPhotoStrokes:[],qoPhotoHistory:[],qoPhotoRedo:[],qoPhotoScreenGrid:false,qoPhotoLeftOpen:true,qoPhotoRightOpen:true,qoPhotoDraftSaved:true,qoPhotoColor:'#17395d',qoPhotoSize:7,qoPhotoImageSrc:'',qoPhotoAdjust:{},qoPhotoSelectedId:null});
 vm.runInContext(source('src/core/workspace-icons.js'),ctx);
 ctx.psCmd=(action,label,icon,role='command',attr='',short=false)=>psUiCommand(action,label,{icon,role,attr,short},ctx.qoWorkIcon);
 for(const k of ['qoPsInstallWorkspaceViews','qoPsTop','qoPsSide','qoPsRight','qoPsActiveMargins','qoPsGuideStyle','qoPsDeskToolbar','qoWorkButton','qoWorkTabBar','qoWorkGroup','qoWorkPanel','qoPhotoButton','qoPhotoSideButton','qoPhotoElement','qoPhotoContextHTML','qoPhotoSidebarHTML','qoPhotoInspectorHTML','qoPhotoPage','qoPhotoExtraAction'])vm.runInContext(fn(k),ctx);
 ctx.qoPhotoSyncPanels=()=>{};ctx.qoPsAfterRender=()=>{};ctx.qoPsInstallWorkspaceViews();return {ctx,stage};
}
test('Photo Studio opens in the template gallery before rendering the editable page',()=>{
 const {ctx}=harness();ctx.psGalleryOpen=true;const home=ctx.qoPhotoPage();
 assert.ok(home.includes('data-ps-act="blank"'));assert.match(home,/<button[^>]+data-ps03-format="0"[^>]+data-ps03-name="Обложка"[^>]+aria-label="Обложка · 16:9\. Создать проект"/);assert.ok(home.includes('data-ps-query'));assert.ok(home.includes('data-ps-recent-list'));assert.ok(!home.includes('id="qo-photo-canvas"'));
 ctx.psGalleryOpen=false;const editor=ctx.qoPhotoPage();assert.ok(editor.includes('id="qo-photo-canvas"'));assert.ok(editor.includes('class="ps-pages"'));assert.ok(editor.includes('data-ps-act="focus"'));assert.ok(editor.includes('data-action="photo-screen-grid"'));
});
