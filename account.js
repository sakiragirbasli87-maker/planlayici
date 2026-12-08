import {PlannerSync} from './sync.js';
import {initialState,validateState} from './compat.js';
import {mergeThreeWay} from './merge.js';
import * as persistence from './persistence.js';
import {cloudConfigured,watchUser,remoteFor,signInGoogle,signInEmail,signUpEmail,resetPassword,signOutCloud} from './cloud.js';
// Son Firebase kullanıcısı; çevrimdışı açılışta hesap çalışma alanını SDK yüklenmeden açar.
const SESSION='planlayicim:firebase-session';
export let cloud=null;
let account=null,hooks,status='',localSource=null,localStatus='Bu cihazda kayıtlı';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(text,action,cls='')=>`<button type="button" class="${cls}" data-account-action="${action}">${text}</button>`;
const shell=(title,body)=>`<div class="dialog-head between"><h2>${title}</h2>${button('Kapat','close','quiet small')}</div><div class="account-dialog-body">${body}</div>`;
export const accountActive=()=>!!cloud;
export const accountKey=()=>cloud?.key||'hayat-planner-v1';
export const changeAccountState=(data,patch)=>patch?cloud?.changePatch(data,patch):cloud?.change(data);
export function updateLocalStatus(message){localStatus=message;paint();}
function paint(){let state='local',label=localStatus;if(cloud){if(cloud.doc.conflict||/yeniden bağlan/i.test(status)){state='error';label='Hesap bağlantısını kontrol edin';}else if(!navigator.onLine||/bağlantı bekleniyor/i.test(status)){state='offline';label='Çevrimdışı; kayıtlar bu cihazda';}else if(cloud.doc.pending||/Eşitleniyor|bekliyor|alınıyor/.test(status)){state='pending';label='Hesap güncelleniyor';}else{state='synced';label='Hesap güncel';}}else if(/başarısız|Kaydedilemedi/.test(localStatus)){state='error';label='Kayıt sorunu';}document.querySelectorAll('.account-state-dot').forEach(e=>{e.dataset.state=state;e.setAttribute('aria-label',label);e.title=label;});const detail=document.getElementById('account-sync-status');if(detail)detail.textContent=status;}

function startCloud(user){
 // Misafir kayıtları hesaba kendiliğinden yazılmaz; yalnızca birleştirme seçeneği için okunur.
 localSource=persistence.read('hayat-planner-v1');localSource=localSource?JSON.stringify(localSource):null;
 cloud=new PlannerSync(user,{remote:remoteFor(user.id),onState:hooks.onState,onStatus:text=>{status=text;paint();},onConflict:()=>{status='Çakışma çözümü bekleniyor';paint();}});
 cloud.start();
}
export async function initAccount(callbacks){hooks=callbacks;
 if(cloudConfigured()){
  try{account=JSON.parse(localStorage.getItem(SESSION));}catch{account=null;}
  if(account?.user?.id){try{startCloud(account.user);}catch(e){cloud=null;callbacks.notify('Hesap kayıtları okunamadı; mevcut veriler korunuyor: '+e.message);}}else account=null;
  watchUser(user=>{
   if(user){
    localStorage.setItem(SESSION,JSON.stringify({user}));
    if(cloud?.account.id===user.id){account={user};return;}
    // Başka bir hesaptan geçişte çalışma alanlarını karıştırmamak için temiz açılış.
    if(cloud){location.reload();return;}
    account={user};try{startCloud(user);}catch(e){cloud=null;callbacks.notify('Hesap kayıtları okunamadı; mevcut veriler korunuyor: '+e.message);}
    callbacks.close();callbacks.refresh();
   }else{localStorage.removeItem(SESSION);if(cloud)location.reload();}
  }).catch(()=>{/* SDK yüklenemedi (çevrimdışı): kayıtlı oturumla bu cihazda devam edilir. */});
 }
 callbacks.refresh();
}
export function mountAccount(page){const top=document.querySelector('.topbar,.design-topbar');if(cloudConfigured()&&top&&!top.querySelector('[data-account-action]'))top.insertAdjacentHTML('beforeend','<div class="account-control"><span class="account-state-dot" role="img" aria-label="Kayıt durumu"></span>'+button(cloud?'Hesabım':'Oturum aç',cloud?'panel':'signin','account-entry')+'</div>');
 if(page==='settings'){const target=document.querySelector('.settings-content');if(target&&!document.getElementById('account-panel'))target.insertAdjacentHTML('afterbegin',panel());}paint();}
function panel(){
 if(!cloudConfigured())return `<section class="panel settings-section" id="account-panel"><h2>Hesap ve eşitleme</h2><p class="muted">Planlarınız bu cihazda kayıtlı. Hesap eşitlemesi bu kurulumda açık değil; cihazlar arasında taşımak için JSON yedeğini kullanın.</p></section>`;
 return `<section class="panel settings-section" id="account-panel"><h2>Hesap ve eşitleme</h2>${cloud?`<p>${esc(account.user.email)}</p><p id="account-sync-status" role="status">${esc(status)}</p><p class="muted">Planlarınız bu cihazda korunur, bağlantı olduğunda hesabınızla eşitlenir. Oturumu kapattığınızda hesabın bu cihazdaki kopyası silinir.</p><div class="toolbar">${button('Şimdi eşitle','sync','primary')}${button('Çakışmaları yönet','conflicts')}${localSource?button('Bu cihazdaki kayıtları hesabıma birleştir','import'):''}${button('Oturumu kapat','signout')}</div>`:`<p class="muted">Planlarınızı bu cihazda kullanabilir veya hesabınıza giriş yapıp diğer cihazlarınızla eşitleyebilirsiniz.</p><div class="toolbar">${button('Oturum aç','signin','primary')}</div>`}</section>`;
}
function signin(){hooks.show(shell('Hesabınıza giriş yapın',`<p>Planlarınızı hesabınıza kaydedin ve cihazlarınız arasında eşitleyin.</p><div class="signin-options">${button('Google ile devam et','google','primary')}</div><form id="account-email" class="account-email-form" novalidate><label>E-posta<input name="email" type="email" autocomplete="email" required></label><label>Şifre<input name="password" type="password" autocomplete="current-password" minlength="6"></label><div class="toolbar"><button type="submit" value="signin" class="primary">Giriş yap</button><button type="submit" value="signup">Hesap oluştur</button><button type="submit" value="reset" class="quiet">Şifremi unuttum</button></div></form><p id="account-auth-status" role="status"></p><p class="muted">Bu cihazdaki planlarınız korunur. Girişten sonra isterseniz hesabınıza birleştirebilirsiniz.</p>${button('Şimdilik bu cihazda devam et','close')}`));}
const authStatus=text=>{const box=document.getElementById('account-auth-status');if(box)box.textContent=text;};
function unsyncedWarning(){hooks.show(shell('Eşitlenmemiş değişiklikler var',`<p>Bu cihazdaki bazı değişiklikler henüz hesabınıza kaydedilmedi${cloud.doc.conflict?' ve çözülmemiş çakışmalar var':''}. Çıkış yaparsanız hesabın bu cihazdaki kopyası silinir ve bu değişiklikler kaybolur.</p><p class="muted">İnternete bağlanıp “Şimdi eşitle” ile kaydedebilir veya önce yedek indirebilirsiniz.</p><div class="toolbar">${button('Yedeği indir','signout-backup','primary')}${button('Yine de çıkış yap','signout-confirm')}${button('Vazgeç','close','quiet')}</div>`));}
async function signOut(){const key=cloud?.key;cloud?.stop();cloud=null;if(key)await persistence.forget(key);localStorage.removeItem(SESSION);await signOutCloud();location.reload();}
function conflicts(){const m=cloud?.doc.conflict;if(!m){hooks.notify('Çözülecek çakışma yok.');return;}const value=x=>x===undefined?'Silinmiş kayıt':typeof x==='string'?x:JSON.stringify(x,null,2);hooks.show(shell('İki değişiklik de korundu',`<form id="account-conflicts"><p>Her alan için kullanmak istediğiniz sürümü seçin.</p>${m.conflicts.map((c,i)=>`<fieldset><legend>${esc(c.path.map(x=>typeof x==='object'?x.id:x).join(' / '))}</legend><label><input type="radio" name="conflict-${i}" value="local" checked>Bu cihazdaki</label><pre>${esc(value(c.local))}</pre><label><input type="radio" name="conflict-${i}" value="remote">Diğer cihazdaki</label><pre>${esc(value(c.remote))}</pre></fieldset>`).join('')}<div class="toolbar">${button('İki sürümün yedeğini indir','conflict-backup')}<button type="submit" class="primary">Seçimlerimi uygula</button></div></form>`));}
document.addEventListener('submit',async e=>{
 if(e.target.id==='account-conflicts'){e.preventDefault();const f=new FormData(e.target);cloud.resolve(cloud.doc.conflict.conflicts.map((_,i)=>f.get('conflict-'+i)));hooks.close();hooks.refresh();return;}
 if(e.target.id!=='account-email')return;
 e.preventDefault();const f=new FormData(e.target),email=String(f.get('email')||'').trim(),password=String(f.get('password')||''),mode=e.submitter?.value||'signin';
 if(!email){authStatus('E-posta adresinizi yazın.');return;}
 const buttons=e.target.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
 try{
  if(mode==='reset'){await resetPassword(email);authStatus('Şifre yenileme bağlantısı e-posta adresinize gönderildi.');}
  else{if(password.length<6){authStatus('Şifre en az 6 karakter olmalı.');return;}authStatus(mode==='signup'?'Hesap oluşturuluyor…':'Giriş yapılıyor…');await (mode==='signup'?signUpEmail:signInEmail)(email,password);authStatus('Giriş yapıldı.');}
 }catch(err){authStatus(err.message);}finally{buttons.forEach(b=>b.disabled=false);}
});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-account-action]');if(!el||!hooks)return;try{switch(el.dataset.accountAction){
 case 'signin':signin();break;case 'panel':hooks.openSettings();break;case 'close':hooks.close();break;
 case 'google':authStatus('Google giriş penceresi açılıyor…');try{await signInGoogle();}catch(err){authStatus(err.message);}break;
 case 'sync':await cloud.sync();hooks.refresh();break;case 'conflicts':conflicts();break;
 case 'conflict-backup':hooks.download(JSON.stringify(cloud.doc.conflict,null,2),'planlayici-cakisma-yedegi.json');break;
 case 'import':{hooks.download(localSource,'planlayici-birlestirme-oncesi.json');const original=validateState(JSON.parse(localSource)),m=mergeThreeWay(initialState(),original,cloud.doc.current);cloud.doc.current=validateState(m.state);if(m.conflicts.length)cloud.doc.conflict=m;cloud.doc.pending=true;cloud.store();hooks.onState(cloud.doc.current);if(m.conflicts.length)conflicts();else await cloud.sync();break;}
 // Çıkışta hesabın bu cihazdaki kopyası silinir; misafir kayıtları korunur. Eşitlenmemiş değişiklik varsa önce sorulur.
 case 'signout':if(cloud){try{await cloud.sync();}catch{/* Çevrimdışı: aşağıdaki uyarı kararı verir. */}if(cloud.doc.pending||cloud.doc.conflict){unsyncedWarning();break;}}await signOut();break;
 case 'signout-confirm':await signOut();break;
 case 'signout-backup':hooks.download(JSON.stringify(cloud.doc.current,null,2),'planlayici-cikis-oncesi-yedek.json');break;
 }}catch(err){hooks.notify(err.message);}});
