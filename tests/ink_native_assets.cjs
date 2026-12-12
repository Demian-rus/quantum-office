/* Windows bundle in Chromium, production Rust/SQLite over a disposable test transport. */
const path=require('node:path'),fs=require('node:fs/promises');
const {spawn}=require('node:child_process'),{createInterface}=require('node:readline');
module.exports=async context=>{
 const base='https://office.test/',root=path.resolve('dist-native');
 const allowed=new Set(await fs.readdir(root)),pending=new Map();let sequence=0;
 const ipc=spawn(path.resolve('src-tauri/target/x86_64-pc-windows-msvc/debug/qo-upgrade-check.exe'),['--ink-ipc'],{stdio:['pipe','pipe','inherit']});
 const fail=err=>{for(const p of pending.values())p.reject(err);pending.clear();};
 ipc.on('error',fail);ipc.on('exit',()=>fail(Error('Native acceptance process exited')));
 createInterface({input:ipc.stdout}).on('line',line=>{
  const {id,value,error}=JSON.parse(line),p=pending.get(id);if(!p)return;
  pending.delete(id);if(error)p.reject(Error(error));else p.resolve(value);
 });
 await context.exposeBinding('inkAcceptanceInvoke',(_,command,args)=>new Promise((resolve,reject)=>{
  const id=++sequence;pending.set(id,{resolve,reject});ipc.stdin.write(JSON.stringify({id,command,args})+'\n');
 }));
 await context.addInitScript(()=>{if(window===window.top)window.__TAURI__={event:{listen:async()=>()=>{}},core:{invoke:window.inkAcceptanceInvoke}};});
 const config=JSON.parse(await fs.readFile('src-tauri/tauri.conf.json','utf8'));
 await context.route('**/*',async route=>{
  const url=route.request().url(),file=url.slice(base.length);
  if(!url.startsWith(base)||!allowed.has(file))return route.abort();
  const type={html:'text/html',js:'application/javascript',css:'text/css'}[path.extname(file).slice(1)];
  return route.fulfill({body:await fs.readFile(path.join(root,file)),headers:{'content-type':type+'; charset=utf-8','content-security-policy':config.app.security.csp}});
 });
 return {url:base+'index.html',close:()=>ipc.stdin.end()};
};
