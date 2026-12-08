import {initialState,validateState} from './compat.js';
import {mergeThreeWay,resolveConflicts} from './merge.js';
import * as persistence from './persistence.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export class PlannerSync{
 constructor(account,{onState,onStatus,onConflict,remote}){
  // remote: {read()→{state,revision}, write(state,revision)→{revision}|{conflict,state,revision}}
  this.account=account;this.remote=remote;this.key=`planlayicim:account:${account.id}`;this.onState=onState;this.onStatus=onStatus;this.onConflict=onConflict;this.busy=false;
  const stored=persistence.read(this.key),saved=stored?JSON.stringify(stored):null;
  if(saved){this.doc=JSON.parse(saved);if(this.doc.current.items)localStorage.setItem(this.key+':before-common-ui',saved);this.doc.current=validateState(this.doc.current);this.doc.base=validateState(this.doc.base);if(this.doc.userId!==account.id)throw Error('Hesap çalışma alanı uyuşmuyor.');}
  else{const blank=initialState();this.doc={userId:account.id,current:blank,base:structuredClone(blank),revision:0,pending:false,lastSync:null};}
  if(this.doc.conflict?.state?.items){const old=this.doc.conflict,local=validateState(resolveConflicts(old,old.conflicts.map(()=>'local'))),remote=validateState(resolveConflicts(old,old.conflicts.map(()=>'remote'))),m=mergeThreeWay(this.doc.base,local,remote);this.doc.current=m.state;if(m.conflicts.length)this.doc.conflict=m;else delete this.doc.conflict;}
  if(this.doc.conflict){const normalized=validateState(this.doc.conflict.state);this.doc.conflict.state=normalized;this.doc.conflict.conflicts=this.doc.conflict.conflicts.filter(c=>typeof c.path[0]!=='string'||Object.hasOwn(normalized,c.path[0])||Object.hasOwn(this.doc.current,c.path[0]));if(!this.doc.conflict.conflicts.length)delete this.doc.conflict;}
  if(saved&&JSON.stringify(this.doc)!==saved&&!localStorage.getItem(this.key+':before-2026-10-24')){try{localStorage.setItem(this.key+':before-2026-10-24',saved);}catch{/* A full backup store must not block access to the current records. */}}
  this.lastStored=structuredClone(this.doc.current);this.ready=persistence.migrate(this.key,this.doc,saved);this.ready.catch(()=>this.status('Kaydedilemedi; JSON yedeği indirin'));
 }
 store(){const op=persistence.write(this.key,this.doc);this.lastStored=structuredClone(this.doc.current);return op;}
 status(message){this.message=message;this.onStatus(message);}
 change(state){
  this.doc.current=structuredClone(state);this.doc.pending=true;const op=this.store();this.status(navigator.onLine?'Eşitleme bekliyor':'Bu cihazda kayıtlı · çevrimdışı');clearTimeout(this.timer);this.timer=setTimeout(()=>this.sync(),600);return op;
 }
 changePatch(state,patch){this.doc.current=state;this.doc.pending=true;let node=this.lastStored;for(const p of patch.path.slice(0,-1))node=typeof p==='object'?node.find(x=>x.id===p.id):node[p];const last=patch.path.at(-1);if(typeof last==='object')node[node.findIndex(x=>x.id===last.id)]=structuredClone(patch.value);else node[last]=structuredClone(patch.value);const op=persistence.write(this.key,this.doc,{patch:{path:['current',...patch.path],value:patch.value}});const pending=persistence.write(this.key,this.doc,{patch:{path:['pending'],value:true}});clearTimeout(this.timer);this.timer=setTimeout(()=>this.sync(),600);return Promise.all([op,pending]);}
 async sync(){
  if(this.busy)return;if(this.doc.conflict){this.status('Çakışma çözümü bekleniyor');return;}
  this.busy=true;
  const work=async()=>{
   try{
    // Adopt the newest same-origin tab envelope before network work.
    await this.ready;const stored=await persistence.latest(this.key);if(stored&&!same(stored.current,this.lastStored)){const m=mergeThreeWay(this.lastStored,this.doc.current,stored.current);this.doc.current=validateState(m.state);this.doc.base=stored.base;this.doc.revision=stored.revision;if(m.conflicts.length||stored.conflict){this.doc.conflict=m.conflicts.length?m:stored.conflict;await this.store();this.onState(this.doc.current);this.onConflict();return;}this.doc.pending=true;this.onState(this.doc.current);}
    this.status('Eşitleniyor…');const remote=await this.remote.read();
    if(remote.state?.items)localStorage.setItem(this.key+':remote-before-common-ui',JSON.stringify(remote));
    const m=remote.state?mergeThreeWay(this.doc.base,this.doc.current,validateState(remote.state)):{state:this.doc.current,conflicts:[]};
    this.doc.base=structuredClone(remote.state||this.doc.base);this.doc.revision=remote.revision;
    if(m.conflicts.length){this.doc.conflict=m;this.doc.current=validateState(m.state);this.store();this.status('Çakışma çözümü bekleniyor');this.onState(this.doc.current);this.onConflict();return;}
    const next=validateState(m.state),changed=!same(this.doc.current,next);this.doc.current=next;this.doc.pending=!remote.state||!same(next,remote.state);this.store();if(changed)this.onState(next);
    if(this.doc.pending){
     const snapshot=structuredClone(this.doc.current),result=await this.remote.write(snapshot,this.doc.revision);
     if(result.conflict){this.status('Yeni değişiklik alınıyor…');setTimeout(()=>this.sync(),100);return;}
     this.doc.base=snapshot;this.doc.revision=result.revision;this.doc.pending=!same(this.doc.current,snapshot);
    }
    this.doc.lastSync=Date.now();await this.store();this.status(this.doc.pending?'Eşitleme bekliyor':'Hesapla eşitlendi');
   }catch(e){this.status(e.message==='auth'?'Hesaba yeniden bağlanın':/sınırını/.test(e.message)?e.message:'Bu cihazda kayıtlı · bağlantı bekleniyor');}
  };
  try{if(navigator.locks)await navigator.locks.request(`planner-sync:${this.account.id}`,work);else await work();}finally{this.busy=false;}
 }
 resolve(choices){const m=this.doc.conflict;if(!m)return;const resolved=resolveConflicts(m,choices),latest=mergeThreeWay(m.state,this.doc.current,resolved);this.doc.current=validateState(latest.state);delete this.doc.conflict;if(latest.conflicts.length)this.doc.conflict=latest;this.doc.pending=true;this.store();this.onState(this.doc.current);this.sync();}
 async start(){try{await this.ready;this.onState(this.doc.current);this.sync();this.interval=setInterval(()=>{if(!document.hidden)this.sync()},6000);this.online=()=>this.sync();window.addEventListener('online',this.online);}catch{this.status('Kaydedilemedi; mevcut kayıtlar korundu');}}
 stop(){clearTimeout(this.timer);clearInterval(this.interval);if(typeof window!=='undefined')window.removeEventListener('online',this.online);}
}
