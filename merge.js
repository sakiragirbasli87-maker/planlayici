const copy=v=>v===undefined?undefined:structuredClone(v);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const entities=v=>Array.isArray(v)&&v.length>0&&v.every(x=>object(x)&&typeof x.id==='string');
export function mergeThreeWay(base,local,remote){
 const conflicts=[];
 function walk(b,l,r,path){
  if(equal(l,r))return copy(l);
  if(equal(l,b))return copy(r);
  if(equal(r,b))return copy(l);
  if(path.at(-1)==='updatedAt')return Math.max(l||0,r||0);
  if([b,l,r].every(object)){
   const out={};for(const key of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){if(['__proto__','constructor','prototype'].includes(key))continue;const value=walk(b[key],l[key],r[key],[...path,key]);if(value!==undefined)out[key]=value;}return out;
  }
  if([b,l,r].every(Array.isArray)&&[b,l,r].filter(x=>x.length).every(entities)&&[b,l,r].some(x=>x.length)){
   const maps=[b,l,r].map(a=>new Map(a.map(x=>[x.id,x]))),ids=[...new Set([...r.map(x=>x.id),...l.map(x=>x.id),...b.map(x=>x.id)])];
   return ids.map(id=>walk(...maps.map(m=>m.get(id)),[...path,{id}])).filter(x=>x!==undefined);
  }
  if(['checks','doneDates','checkedLines'].includes(path.at(-1))&&[b,l,r].every(Array.isArray)){
   const removed=new Set(b.filter(x=>!l.includes(x)||!r.includes(x)));return [...new Set([...r,...l])].filter(x=>!removed.has(x));
  }
  conflicts.push({path,base:copy(b),local:copy(l),remote:copy(r)});return copy(l);
 }
 return {state:walk(base,local,remote,[]),conflicts};
}
export function resolveConflicts(merged,choices){
 const state=copy(merged.state);
 merged.conflicts.forEach((c,i)=>{let node=state;for(const part of c.path.slice(0,-1))node=typeof part==='object'?node.find(x=>x.id===part.id):node[part];const last=c.path.at(-1),value=copy(choices[i]==='remote'?c.remote:c.local);if(typeof last==='object'){const n=node.findIndex(x=>x.id===last.id);if(value===undefined){if(n>=0)node.splice(n,1);}else if(n>=0)node[n]=value;else node.push(value);}else if(value===undefined)delete node[last];else node[last]=value;});return state;
}
export function conflictLabel(c){return c.path.map(p=>typeof p==='object'?p.id:p).join(' / ');}
