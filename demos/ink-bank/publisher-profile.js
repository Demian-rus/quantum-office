// The embedded Office copy only supplies publishing functions. Keep its startup
// drafts in memory and give any IndexedDB opened by that copy a dedicated name.
(() => {
  for (const key of ['localStorage','sessionStorage']) {
    const data=new Map();
    Object.defineProperty(window,key,{value:{
      get length(){return data.size;},key:i=>[...data.keys()][i]??null,
      getItem:k=>data.get(String(k))??null,setItem:(k,v)=>data.set(String(k),String(v)),
      removeItem:k=>data.delete(String(k)),clear:()=>data.clear()
    }});
  }
  const factory=window.indexedDB,prefix='ink-publisher-lab-';
  Object.defineProperty(window,'indexedDB',{value:{
    open:(name,...args)=>factory.open(prefix+name,...args),
    deleteDatabase:name=>factory.deleteDatabase(prefix+name),cmp:factory.cmp.bind(factory),
    databases:async()=>(await factory.databases()).filter(d=>d.name.startsWith(prefix)).map(d=>({...d,name:d.name.slice(prefix.length)}))
  }});
})();
