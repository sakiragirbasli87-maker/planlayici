import {initial,validateBackup,themeData,monday} from './core.js';
import {validateState as validateLegacy} from './legacy-sites-model.js';
export const currentDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function initialState(){const d=initial(currentDay());for(const k of ['tasks','events','habits','notes'])d[k]=[];d.shoppingLists=[{id:'shopping-default',name:'Haftalık alışveriş',items:[]}];d.templates=d.templates.map((t,i)=>({...t,id:'template-'+i}));return d;}
const themeAliases={skeuomorphism:'classic',aurora:'night',editorial:'premium',lake:'glass'};
const typeMap={appointment:'Randevu',medicine:'İlaç kaydı',measurement:'Ölçüm',person:'Kişi',document:'Belge',membership:'Kayıt / aidat',trip:'Seyahat',special:'Doğum günü',gift:'Hediye',review:'Değerlendirme'};
const groups={task:'tasks',event:'events',project:'projects',goal:'goals',note:'notes',recipe:'recipes',routine:'routines',inventory:'inventory',bill:'bills',appointment:'health',medicine:'health',measurement:'health',person:'family',document:'family',membership:'activities',trip:'travel',special:'special',gift:'special',review:'notes',checklist:'checklists'};
export function migrateState(input){
 if(validateBackup(input)){const d=structuredClone(input);delete d.decorations;d.books??=[];if(!d.settings.order.includes('books'))d.settings.order.splice(d.settings.order.indexOf('settings'),0,'books');return d;}
 const old=validateLegacy(structuredClone(input)),d=initialState(),s=old.settings;
 d.settings={...d.settings,...s,planner:s.plannerName,theme:themeAliases[s.theme]||s.theme,startMonth:`${s.year}-${String(s.startMonth).padStart(2,'0')}`,motivation:s.quote,daily:s.motto,currency:['TRY','EUR','USD','GBP'].includes(s.currency)?s.currency:'CUSTOM',customCurrency:s.customCurrency||(!['TRY','EUR','USD','GBP'].includes(s.currency)?s.currency:'')};
 d.categories=structuredClone(s.categories);d.tags=structuredClone(s.tags);d.budgetCategories=structuredClone(s.budgetCategories);for(const key of ['plannerName','quote','motto','categories','tags','budgetCategories'])delete d.settings[key];
 d.updatedAt=old.updatedAt;d.migration={source:'sites-v1',format:'hayat-planner-v1'};
 for(const item of old.items){const list=groups[item.kind];if(!list)throw Error('Dönüştürülemeyen kayıt türü: '+item.kind);const r={...structuredClone(item),body:item.text||'',description:item.text||'',steps:(item.steps||[]).map(x=>({...x,title:x.text})),completed:Object.fromEntries((item.doneDates||[]).map(x=>[x,true])),days:(item.days||[]).map(x=>(x+1)%7),type:typeMap[item.kind]||'',sample:!!item.sample};
  if(['project','goal'].includes(item.kind)){r.objective=item.goal||'';r.period=item.period==='month'?'Aylık':'Yıllık';}
  if(item.kind==='note'){r.type={text:'Serbest not',checklist:'Kontrol listesi',idea:'Fikirler',waiting:'Bekleyenler',wishlist:'İstek listesi'}[item.noteType]||'Serbest not';if(item.noteType==='checklist'&&!r.steps.length)r.steps=(item.text||'').split('\n').filter(Boolean).map((title,i)=>({title,done:(item.checkedLines||[]).includes(i)}));}
  if(item.kind==='routine'){r.period={daily:'Günlük',monthly:'Aylık'}[item.repeat]||'Haftalık';r.checks=Object.fromEntries((item.doneDates||[]).map(date=>[r.period==='Aylık'?date.slice(0,7):r.period==='Haftalık'?monday(date):date,true]));}
  if(item.kind==='bill')r.category=item.budgetCategory||d.budgetCategories[0].id;
  if(item.kind==='document'){r.person=item.owner;r.endDate=item.expiry;}
  if(item.kind==='medicine')r.body=[item.dose,item.text].filter(Boolean).join('\n');
  if(item.kind==='person')r.person=item.relationship;
  if(item.kind==='trip')r.body=[item.destination,item.itinerary,item.text].filter(Boolean).join('\n\n');
  if(item.kind==='gift'){r.person=item.recipient;r.gift=item.text||'';}
  if(item.kind==='review'){d.pageNotes[`review-${s.year} · ${item.period}-0`]=item.text||'';}
  d[list].push(r);
 }
 d.habits=old.habits.map(h=>({...h,days:h.days.map(x=>(x+1)%7),checks:Object.fromEntries(h.checks.map(x=>[x,true]))}));
 d.transactions=old.transactions.map(t=>({...t,kind:t.type,travelId:t.tripId||t.travelId}));d.budgets=structuredClone(old.budgets);
 d.pageNotes={...d.pageNotes,...old.pageNotes};for(const [key,value] of Object.entries(old.pageNotes)){
  let next=key;if(/^\d{4}-\d{2}-notes$/.test(key))next='month-'+key.slice(0,7)+'-notes';if(/^\d{4}-\d{2}-remember$/.test(key))next='month-'+key.slice(0,7)+'-remember';if(/^\d{4}-\d{2}-next$/.test(key))next='month-'+key.slice(0,7)+'-next';if(key.startsWith('priority-'))next='priorities-'+key.slice(9);if(/^menu-\d/.test(key))next='menu-note-'+key.slice(5);if(key.startsWith('menu-shopping-'))next='menu-buy-'+key.slice(14);d.pageNotes[next]=value;
 }
 for(const [key,value] of Object.entries(old.menu)){const m=key.match(/^(\d{4}-\d{2}-\d{2})-(\d)-(\d)$/);if(m){d.menus[m[1]]||={};d.menus[m[1]][m[2]+'-'+m[3]]=value;}}
 d.shoppingCategories=[];d.shoppingLists=old.shopping.map(l=>{const ids=new Map();for(const c of l.categories){let id=c.id;const clash=d.shoppingCategories.find(x=>x.id===id);if(clash&&clash.name!==c.name)id=l.id+'-'+id;if(!d.shoppingCategories.some(x=>x.id===id))d.shoppingCategories.push({...c,id});ids.set(c.id,id);}return {...l,items:l.items.map(i=>({...i,category:ids.get(i.category),unit:i.unit||''}))};});
 d.schedule=structuredClone(old.schedule);d.schedule.cells={};for(const [key,value] of Object.entries(old.schedule.cells)){const i=key.lastIndexOf('-'),slot=key.slice(0,i),day=key.slice(i+1);d.schedule.cells[day+'-'+old.schedule.slots.indexOf(slot)]=value;}
 d.undated={...old.undated,priorities:old.undated.priorities||''};d.templates=Object.entries(old.templates).map(([title,steps],i)=>({id:'legacy-template-'+i,title,steps}));
 if(!validateBackup(d))throw Error('Dönüştürülen veriler doğrulanamadı. Eski kayıt korunuyor.');return d;
}
export function validateState(value){const d=migrateState(value);if(!themeData.some(t=>t[0]===d.settings.theme))throw Error('Tema geçersiz.');return d;}
