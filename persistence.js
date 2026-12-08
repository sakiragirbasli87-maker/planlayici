import {mergeThreeWay} from './merge.js';

// Separate rows keep writes bounded to changed entities. The legacy keys are
// retained as migration sources; only forget() removes a workspace, on sign-out.
const memory=new Map(), encoded=new Map();
let db, failure, tail=Promise.resolve();
const copy=x=>x===undefined?undefined:structuredClone(x);
const id=path=>JSON.stringify(path);
const sortKeys=x=>Array.isArray(x)?x.map(sortKeys):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sortKeys(x[k])])):x;
const canonical=x=>JSON.stringify(sortKeys(JSON.parse(JSON.stringify(x??null))));
function flatten(value,path=[],out=new Map()){
 if(value&&typeof value==='object'&&!Array.isArray(value)){
  out.set(id(path),{type:'object'});
  for(const k of Object.keys(value)){
   if(['__proto__','prototype','constructor'].includes(k))continue;
   // Records are atomic merge units; their fields are merged on concurrent writes.
   if(path.length>=2&&path.at(-1)==='@record')out.set(id([...path,k]),{value:value[k]});
   else flatten(value[k],[...path,k],out);
  }
 }else if(Array.isArray(value)&&value.every(x=>x&&typeof x.id==='string')){
  out.set(id(path),{type:'entities',order:value.map(x=>x.id)});
  for(const r of value)out.set(id([...path,{id:r.id}]),{value:r});
 }else out.set(id(path),{value});
 return out;
}
function inflate(rows){
 const byPath=new Map(rows.map(r=>[r.path,r.payload]));
 function build(path){const p=byPath.get(id(path));if(!p)return undefined;
  if(p.type==='entities')return p.order.map(key=>build([...path,{id:key}])).filter(x=>x!==undefined);
  if(p.type==='object'){const value={};for(const key of byPath.keys()){const parts=JSON.parse(key);if(parts.length===path.length+1&&id(parts.slice(0,-1))===id(path)&&typeof parts.at(-1)==='string')value[parts.at(-1)]=build(parts);}return value;}
  return p.value;
 }return build([]);
}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function transaction(){try{return db.transaction(['rows','backups'],'readwrite',{durability:'strict'});}catch{return db.transaction(['rows','backups'],'readwrite');}}
function done(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Kalıcı kayıt işlemi iptal edildi.'));tx.onerror=()=>{};});}
const channel=typeof window!=='undefined'&&typeof BroadcastChannel!=='undefined'?new BroadcastChannel('planner-durable-v1'):null;
const listeners=new Set();
async function refresh(key){if(!db)return;const rows=await request(db.transaction('rows').objectStore('rows').index('workspace').getAll(key));if(!rows.length)return;const value=inflate(rows);memory.set(key,value);encoded.set(key,new Map(rows.map(r=>[r.path,JSON.stringify(r.payload)])));return value;}
channel?.addEventListener('message',async e=>{try{await tail;const value=await refresh(e.data);if(value)for(const fn of listeners)fn(e.data,copy(value));}catch(error){failure=error;}});
export const ready=(async()=>{
 if(typeof indexedDB==='undefined')return;
 try{
  const open=indexedDB.open('planner-durable-v1',1);
  open.onupgradeneeded=()=>{const rows=open.result.createObjectStore('rows',{keyPath:['workspace','path']});rows.createIndex('workspace','workspace');open.result.createObjectStore('backups');};
  db=await request(open);db.onversionchange=()=>{db.close();failure=Error('Depolama güncellendi. Sayfayı yenileyin.');};
  const all=await request(db.transaction('rows').objectStore('rows').getAll());
  const groups=new Map();for(const row of all){if(!groups.has(row.workspace))groups.set(row.workspace,[]);groups.get(row.workspace).push(row);}
  for(const [key,rows]of groups){memory.set(key,inflate(rows));encoded.set(key,new Map(rows.map(r=>[r.path,JSON.stringify(r.payload)])));}
 }catch(error){failure=error;}
})();
export function read(key){if(memory.has(key))return copy(memory.get(key));const raw=localStorage.getItem(key);return raw?JSON.parse(raw):null;}
export function subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}
export function health(){return {available:!!db,error:failure};}
export async function flush(){await tail;if(failure)throw failure;}
export async function latest(key){await tail;return db?(await refresh(key))||read(key):read(key);}

export function write(key,value,{patch}={}){
 if(!db){if(failure)return Promise.reject(failure);try{localStorage.setItem(key,JSON.stringify(value));return Promise.resolve();}catch(error){return Promise.reject(error);}}
 // Build the patch synchronously so later edits cannot change this transaction.
 const previous=encoded.get(key)||new Map();
 let next,changes=[];
 if(patch&&previous.size){
  const parts=patch.path,sub=flatten(patch.value,parts);next=new Map(previous);
  for(const [p,v]of sub){const json=JSON.stringify(v);if(previous.get(p)!==json){changes.push({path:p,payload:JSON.parse(json),before:previous.has(p)?JSON.parse(previous.get(p)):undefined});next.set(p,json);}}
 }else{
  const flat=flatten(value);next=new Map();for(const [p,v]of flat){const json=JSON.stringify(v);next.set(p,json);if(previous.get(p)!==json)changes.push({path:p,payload:JSON.parse(json),before:previous.has(p)?JSON.parse(previous.get(p)):undefined});}
  for(const p of previous.keys())if(!next.has(p))changes.push({path:p,remove:true,before:JSON.parse(previous.get(p))});
 }
 if(!changes.length)return tail;
 encoded.set(key,next);
 const work=()=>new Promise((resolve,reject)=>{
  const tx=transaction(),store=tx.objectStore('rows');let conflict=false;
  const completion=done(tx);
  for(const change of changes){
   const get=store.get([key,change.path]);get.onsuccess=()=>{
    const remote=get.result?.payload;
    if(change.remove){if(JSON.stringify(remote)===JSON.stringify(change.before))store.delete([key,change.path]);else{conflict=true;tx.objectStore('backups').put({workspace:key,change,remote,at:Date.now()},crypto.randomUUID());}return;}
    let payload=change.payload;
    if(JSON.stringify(remote)!==JSON.stringify(change.before)&&remote!==undefined){
     if(payload.type==='entities'&&remote.type==='entities'){
      const base=change.before?.order||[],removed=new Set(base.filter(x=>!payload.order.includes(x)));
      payload={type:'entities',order:[...new Set([...remote.order,...payload.order])].filter(x=>!removed.has(x))};
     }else if(!payload.type){const merged=mergeThreeWay(change.before?.value,payload.value,remote.value);payload={value:merged.state};if(merged.conflicts.length){conflict=true;tx.objectStore('backups').put({workspace:key,path:change.path,conflict:merged,at:Date.now()},crypto.randomUUID());}}
    }
    store.put({workspace:key,path:change.path,payload});
   };
  }
  completion.then(async()=>{failure=null;channel?.postMessage(key);if(conflict){window.dispatchEvent(new CustomEvent('planner-storage-conflict',{detail:{key}}));}resolve();},reject);
 });
 // Register the transaction immediately, without debounce or unload dependency.
 // Sequential tasks preserve input order and expose failure to the caller.
 const operation=tail.then(work);tail=operation.catch(error=>{failure=error;encoded.delete(key);throw error;});tail.catch(()=>{});
 memory.set(key,value);
 return operation;
}
export async function migrate(key,value,raw){
 if(!db){if(failure)throw failure;return write(key,value);}
 if(!encoded.has(key)){
  const tx=transaction(),complete=done(tx);tx.objectStore('backups').put({raw:raw??localStorage.getItem(key),at:Date.now()},'legacy:'+key);await complete;
 }
 await write(key,value);await flush();
 const rows=await request(db.transaction('rows').objectStore('rows').index('workspace').getAll(key));
 // IndexedDB returns rows sorted by path, so object key order differs; compare content, not order.
 if(canonical(inflate(rows))!==canonical(value))throw Error('Eski kayıt aktarımı doğrulanamadı; kaynak korundu.');
}
// Removes one workspace from this device: its rows, its backups and its localStorage copies.
// Used on sign-out so an account's planner is not left readable on a shared device.
export async function forget(key){
 await tail.catch(()=>{});
 memory.delete(key);encoded.delete(key);
 const stale=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k===key||k.startsWith(key+':'))stale.push(k);}for(const k of stale)localStorage.removeItem(k);
 if(!db)return;
 const tx=transaction(),complete=done(tx),rows=tx.objectStore('rows'),backups=tx.objectStore('backups');
 rows.index('workspace').getAllKeys(key).onsuccess=e=>{for(const k of e.target.result)rows.delete(k);};
 backups.delete('legacy:'+key);
 const cursor=backups.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;if(c.value?.workspace===key)c.delete();c.continue();};
 await complete;
}
