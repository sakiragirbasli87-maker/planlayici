import {initial,validateBackup,themeData} from './core.js';
export const currentDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function initialState(){const d=initial(currentDay());for(const k of ['tasks','events','habits','notes'])d[k]=[];d.shoppingLists=[{id:'shopping-default',name:'Haftalık alışveriş',items:[]}];d.templates=d.templates.map((t,i)=>({...t,id:'template-'+i}));return d;}
// Kaldırılan temalar aydınlık moda taşınır; Gece karanlık mod olarak kalır.
const modeFor=theme=>themeData.some(t=>t[0]===theme)?theme:'main';
export function migrateState(input){
 if(input?.version===1&&Array.isArray(input.tasks)&&typeof input.settings?.theme==='string'&&modeFor(input.settings.theme)!==input.settings.theme)input={...input,settings:{...input.settings,theme:modeFor(input.settings.theme)}};
 if(!validateBackup(input))throw Error('Bu kayıt biçimi desteklenmiyor.');
 const d=structuredClone(input);delete d.decorations;d.books??=[];if(!d.settings.order.includes('books'))d.settings.order.splice(d.settings.order.indexOf('settings'),0,'books');return d;
}
export function validateState(value){const d=migrateState(value);if(!themeData.some(t=>t[0]===d.settings.theme))throw Error('Tema geçersiz.');return d;}
