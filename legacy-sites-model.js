export const THEME_IDS=Object.freeze(['main','skeuomorphism','aurora','editorial','botanical','lake']);
export const resolveTheme=value=>THEME_IDS.includes(value)?value:'main';
export const MONTHS=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
export const DAYS=['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
export const SHORT_DAYS=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
export const COLORS=['#8b78d8','#58a9d0','#e482b0','#39af9b','#e6b358','#d38671','#819bb9','#b18dc4','#83ae7a','#bc9c6d'];
export const SECTIONS=[
 ['home','Ana Sayfa','home','purple'],['calendar','Takvim','calendar','purple'],['tasks','Görevler','tasks','blue'],['goals','Hedefler','target','pink'],['finance','Harcamalar','wallet','coral'],['notes','Notlar','notes','neutral'],['menus','Menüler','food','mint'],['house','Ev','home','sand'],['health','Sağlık','health','mint'],['family','Aile','users','pink'],['events','Etkinlikler','spark','blue'],['travel','Seyahatler','plane','purple'],['special','Özel Günler','gift','pink'],['settings','Ayarlar','settings','neutral']
];
export const uid=()=>globalThis.crypto.randomUUID();
export const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const parseDate=s=>new Date(`${s}T12:00:00`);
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const addDays=(s,n)=>{const d=parseDate(s);d.setDate(d.getDate()+n);return iso(d)};
export const startWeek=s=>addDays(s,-((parseDate(s).getDay()+6)%7));
export const monthKey=s=>s.slice(0,7);
export const dateLabel=(s,options={day:'numeric',month:'long'})=>s?parseDate(s).toLocaleDateString('tr-TR',options):'Tarihsiz';
export const monthDates=m=>Array.from({length:new Date(+m.slice(0,4),+m.slice(5,7),0).getDate()},(_,i)=>`${m}-${String(i+1).padStart(2,'0')}`);
export function calendarRows(m){const dates=monthDates(m),first=startWeek(dates[0]),n=Math.ceil((((parseDate(dates[0]).getDay()+6)%7)+dates.length)/7);return Array.from({length:n},(_,r)=>Array.from({length:7},(_,c)=>addDays(first,r*7+c)));}
export const money=(n,s)=>{const unit=s.settings.currency;return ['TRY','EUR','USD','GBP'].includes(unit)?new Intl.NumberFormat('tr-TR',{style:'currency',currency:unit}).format(n):`${Number(n).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})} ${s.settings.customCurrency||unit}`};
export const round=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
export function occurs(item,date){
 if(!item.date)return false;
 if(item.kind==='special')return item.date.slice(5)===date.slice(5);
 if(date<item.date||item.until&&date>item.until)return false;
 if(!item.repeat||item.repeat==='none')return date===item.date;
 if(item.repeat==='daily')return true;
 if(item.repeat==='weekly')return parseDate(date).getDay()===parseDate(item.date).getDay();
 if(item.repeat==='days')return (item.days||[]).includes((parseDate(date).getDay()+6)%7);
 if(item.repeat==='monthly'){const last=monthDates(monthKey(date)).length;return +date.slice(8)===Math.min(+item.date.slice(8),last);}
 return date===item.date;
}
export const doneOn=(item,date)=>item.repeat&&item.repeat!=='none'?(item.doneDates||[]).includes(date):!!item.done;
export function toggleDone(item,date){if(item.repeat&&item.repeat!=='none'){item.doneDates||=[];item.doneDates=item.doneDates.includes(date)?item.doneDates.filter(x=>x!==date):[...item.doneDates,date];}else item.done=!item.done;}
export function itemsOn(s,date){return s.items.filter(i=>['task','event','appointment','special','routine'].includes(i.kind)&&occurs(i,date)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));}
export function habitScheduled(h,date){return date>=(h.start||'0000-01-01')&&(h.days||[0,1,2,3,4,5,6]).includes((parseDate(date).getDay()+6)%7);}
export function habitStats(h,dates,now=today()){const eligible=dates.filter(d=>d<=now&&habitScheduled(h,d));const count=eligible.filter(d=>h.checks.includes(d)).length;return {count,total:eligible.length,percent:eligible.length?Math.round(count/eligible.length*100):0};}
export function finance(s,m){const tx=s.transactions.filter(t=>monthKey(t.date)===m),income=round(tx.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0)),spent=round(tx.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0));const rows=s.settings.budgetCategories.map(c=>{const budget=+(s.budgets[m]?.[c.id]||0),actual=round(tx.filter(t=>t.type==='expense'&&t.category===c.id).reduce((a,t)=>a+t.amount,0));return {...c,budget,actual,difference:round(budget-actual)}});return {income,spent,saved:round(income-spent),budget:round(rows.reduce((a,r)=>a+r.budget,0)),rows,transactions:tx};}
export function payBill(s,bill){const existing=s.transactions.find(t=>t.billId===bill.id);if(existing)return existing;const tx={id:uid(),type:'expense',date:bill.date||today(),title:bill.title,category:bill.budgetCategory||s.settings.budgetCategories[0].id,amount:round(bill.amount||0),fixed:true,billId:bill.id};s.transactions.push(tx);bill.done=true;return tx;}
export function initialState(){
 return {version:1,updatedAt:Date.now(),demo:false,settings:{theme:'main',name:'',plannerName:'Güzel bir hayat',currency:'TRY',customCurrency:'',year:+today().slice(0,4),months:12,startMonth:1,hidden:[],order:SECTIONS.map(x=>x[0]),categories:['Kendim','İş','Aile','Ev','Sağlık','Eğitim','Seyahat','Sosyal','Projeler','Diğer'].map((name,i)=>({id:`cat${i}`,name,color:COLORS[i]})),tags:['Önemli','Bekleyen','Fikir','Bu hafta','Birlikte','Sonra'].map((name,i)=>({id:`tag${i}`,name})),budgetCategories:['Konut','Gıda','Ulaşım','Eğlence','Sağlık','Ev','Eğitim','Seyahat','Giyim','Abonelikler','Hediyeler','Diğer'].map((name,i)=>({id:`budget${i}`,name})),quote:'Düzenli bir hayat, daha özgür bir hayattır.',sticky:'Küçük alışkanlıklar,\nbüyük değişimler.',motto:'Bugün disiplin,\nyarın sonuç.'},items:[],habits:[],transactions:[],budgets:{},pageNotes:{},menu:{},shopping:[{id:uid(),name:'Haftalık alışveriş',categories:['Meyve ve sebze','Et ve balık','Süt ürünleri','Erzak','Dondurulmuşlar','Temizlik','Kişisel bakım','Diğer'].map(name=>({id:uid(),name})),items:[]}],schedule:{slots:['08:00','09:00','10:00','12:00','14:00','16:00','18:00'],cells:{}},undated:{days:Array.from({length:7},()=>''),notes:''},templates:{'Taşınma':['Adres değişikliğini bildir','Abonelikleri taşı','Kolileri odalara göre etiketle','İlk gün çantasını hazırla'],'Seyahat':['Kimlik ve belgeleri kontrol et','Rezervasyonları kaydet','İlaçları ve şarj cihazını al','Bavulu hazırla'],'Okula dönüş':['Kırtasiye listesini tamamla','Ders programını kaydet','Kıyafetleri hazırla','Ulaşımı planla'],'Evde kutlama':['Konuk listesini oluştur','Menüyü planla','Alışverişi tamamla','Evi hazırla']}};
}
export function addDemo(s){
 const d=today(),m=monthKey(d),wk=startWeek(d),id=()=>uid();s.demo=true;
 const add=(kind,title,extra={})=>s.items.push({id:id(),kind,title,date:d,category:'cat0',tags:[],...extra});
 ['30 dakika egzersiz','Bütçeyi gözden geçirmek','Hediye almak','Hafta sonunu planlamak','30 dakika okumak'].forEach((t,i)=>add('task',t,{done:i<2,category:`cat${i}`,priority:i===2?'high':'normal',icon:['heart','wallet','gift','plane','book'][i]}));
 ['Ekip toplantısı','Diş hekimi','Arkadaşlarla akşam yemeği','Yoga dersi'].forEach((t,i)=>add('event',t,{time:['10:00','12:30','19:00','20:00'][i],category:`cat${i}`}));
 add('note','Küçük hatırlatmalar',{text:'Hafta sonunu planlamak\nE-postaları yanıtlamak\nSeyahat seçeneklerine bakmak',noteType:'checklist'});
 add('project','Küçük bir kaçamak',{goal:'Yeni bir şehri keşfet',steps:[{text:'Rota araştır',done:true},{text:'Konaklama seç',done:false},{text:'Bavul listesini hazırla',done:false}],text:'Yavaşlamak için kendine zaman ayır.'});
 add('goal','Kendime daha çok zaman',{period:'year',steps:[{text:'Haftada üç gün yürüyüş',done:true},{text:'Ayda bir kitap bitir',done:false}]});
 add('recipe','Domatesli makarna',{prep:10,cook:15,servings:4,ingredients:'400 g makarna\n3 adet domates\n2 diş sarımsak\nZeytinyağı\nTaze fesleğen',text:'Makarnayı haşla.\nDomates ve sarımsağı doğra.\nZeytinyağında sosu pişir.\nMakarnayla karıştır ve fesleğen ekle.'});
 ['Egzersiz','Okuma','Su','Meditasyon','İyi uyku'].forEach((title,i)=>s.habits.push({id:id(),title,color:COLORS[i],days:[0,1,2,3,4,5,6],start:addDays(d,-20),checks:Array.from({length:7},(_,j)=>addDays(wk,j)).filter((x,j)=>x<=d&&(j+i)%3!==1)}));
 s.transactions.push({id:id(),type:'income',title:'Aylık gelir',date:`${m}-01`,amount:37500,category:'budget0'});
 [['Kira',12000,0],['Market alışverişi',2485.5,1],['Ulaşım',850,2],['Kahve molası',185,3],['Kitaplar',420,6],['Ev alışverişi',640,5]].forEach(([title,amount,c],i)=>s.transactions.push({id:id(),type:'expense',title,amount,category:`budget${c}`,date:`${m}-${String(Math.min(i*2+1,+d.slice(8))).padStart(2,'0')}`,fixed:i===0}));
 s.budgets[m]={budget0:12000,budget1:6000,budget2:2000,budget3:1500,budget4:1500,budget5:2000,budget6:1000};
 const list=s.shopping[0];['Elma','Somon','Süt','Pirinç','Dondurulmuş sebze','Çamaşır deterjanı','Şampuan','Ampul'].forEach((title,i)=>list.items.push({id:id(),title,quantity:i===0?'1 kg':'1 adet',category:list.categories[i].id,done:i===0||i===3}));
 for(let i=0;i<7;i++){s.menu[`${wk}-${i}-0`]=['Meyveli yulaf','Avokadolu tost','Granola & yoğurt','Yeşil smoothie','Pankek','Ev yapımı kruvasan','Serpme kahvaltı'][i];s.menu[`${wk}-${i}-3`]=['Sebzeli makarna','Mercimek çorbası','Fırında balık','Zeytinyağlı sebze','Ev yapımı pizza','Dışarıda yemek','Ispanaklı börek'][i];}
 add('routine','Mutfağı toparla',{repeat:'daily',room:'Mutfak',time:'20:30'});add('inventory','Pirinç',{quantity:'1 kg',location:'Kiler',date:addDays(d,90)});return s;
}
export function validateState(s){
 const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
 const validDate=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(x)&&!Number.isNaN(parseDate(x).getTime())&&iso(parseDate(x))===x;
 const validDays=x=>Array.isArray(x)&&x.every(n=>Number.isInteger(n)&&n>=0&&n<7);
 const hex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
 const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 if(!s||s.version!==1||!s.settings||!Array.isArray(s.items)||!Array.isArray(s.transactions)||!Array.isArray(s.habits)||!Array.isArray(s.shopping)||!s.shopping.length)throw new Error('Bu dosya geçerli bir Planlayıcım yedeği değil.');
 for(const [field,count] of [['categories',10],['tags',6],['budgetCategories',12]])if(!Array.isArray(s.settings[field])||s.settings[field].length!==count||s.settings[field].some(x=>typeof x.id!=='string'||typeof x.name!=='string')||new Set(s.settings[field].map(x=>x.id)).size!==count)throw new Error('Kategori veya etiket yapısı geçersiz.');
 for(const list of [s.items,s.transactions,s.habits,s.shopping])if(list.some(x=>!x||typeof x.id!=='string')||new Set(list.map(x=>x.id)).size!==list.length)throw new Error('Kayıt kimlikleri geçersiz.');
 if(s.transactions.some(t=>!Number.isFinite(t.amount)||t.amount<0||!/^\d{4}-\d{2}-\d{2}$/.test(t.date)||!['income','expense'].includes(t.type)||!s.settings.budgetCategories.some(c=>c.id===t.category)))throw new Error('Gelir/gider verileri geçersiz.');
 if(s.habits.some(h=>!Array.isArray(h.checks)||!Array.isArray(h.days))||s.shopping.some(l=>!Array.isArray(l.items)||!Array.isArray(l.categories)))throw new Error('Liste yapısı geçersiz.');
 if(!s.budgets||typeof s.budgets!=='object'||Object.values(s.budgets).some(v=>!v||Object.values(v).some(n=>!Number.isFinite(n)||n<0)))throw new Error('Bütçe değerleri geçersiz.');
 const sets=[s.items,s.transactions,s.habits,s.shopping,s.settings.categories,s.settings.tags,s.settings.budgetCategories];
 if(sets.some(list=>list.some(x=>!safeId(x.id))))throw new Error('Kayıt kimliği güvenli biçimde değil.');
 if(s.settings.categories.some(c=>!hex(c.color))||s.habits.some(h=>!hex(h.color)||!validDays(h.days)||typeof h.title!=='string'||(h.start&&!validDate(h.start))||h.checks.some(d=>!validDate(d))))throw new Error('Renk veya takip günleri geçersiz.');
 if(s.items.some(i=>typeof i.title!=='string'||typeof i.kind!=='string'||i.date&&!validDate(i.date)||i.until&&!validDate(i.until)||i.endDate&&!validDate(i.endDate)||i.days&&!validDays(i.days)||i.tags&&(!Array.isArray(i.tags)||i.tags.some(t=>!safeId(t)))||i.steps&&(!Array.isArray(i.steps)||i.steps.some(x=>!x||typeof x.text!=='string'))||i.doneDates&&(!Array.isArray(i.doneDates)||i.doneDates.some(d=>!validDate(d)))))throw new Error('Kayıt alanları veya tarih geçersiz.');
 if(s.transactions.some(t=>!validDate(t.date)))throw new Error('İşlem tarihi geçersiz.');
 if(s.shopping.some(l=>typeof l.name!=='string'||!l.categories.length||l.categories.some(c=>!safeId(c.id)||typeof c.name!=='string')||l.items.some(i=>!safeId(i.id)||typeof i.title!=='string'||!l.categories.some(c=>c.id===i.category))))throw new Error('Alışveriş listesi geçersiz.');
 if(!Array.isArray(s.settings.order)||s.settings.order.length!==SECTIONS.length||new Set(s.settings.order).size!==SECTIONS.length||s.settings.order.some(id=>!SECTIONS.some(x=>x[0]===id))||!Array.isArray(s.settings.hidden))throw new Error('Bölüm ayarları geçersiz.');
 if(!Number.isInteger(s.settings.year)||s.settings.year<1900||s.settings.year>2200||![12,16].includes(s.settings.months)||!Number.isInteger(s.settings.startMonth)||s.settings.startMonth<1||s.settings.startMonth>12)throw new Error('Takvim ayarları geçersiz.');
 if(!object(s.pageNotes)||!object(s.menu)||!object(s.schedule)||!Array.isArray(s.schedule.slots)||!object(s.schedule.cells)||!object(s.undated)||!Array.isArray(s.undated.days)||s.undated.days.length!==7||!object(s.templates))throw new Error('Sayfa verileri geçersiz.');
 if(Object.values(s.templates).some(a=>!Array.isArray(a)||a.some(t=>typeof t!=='string')))throw new Error('Kontrol listesi şablonu geçersiz.');
 const defaults=initialState();return {...defaults,...s,settings:{...defaults.settings,...s.settings,theme:resolveTheme(s.settings.theme)}};
}
export const TEMPLATES={};
