// Firebase kimlik doğrulama ve Firestore eşitleme taşıyıcısı.
// Her kullanıcının tek belgesi planners/{uid}: {state: JSON metni, revision, updatedAt}.
// Yazmalar sürüm karşılaştırmalı işlemle yapılır; kurallar da revision+1 dışındaki yazmayı reddeder.
import {firebaseConfig} from './firebase-config.js';
const SDK='https://www.gstatic.com/firebasejs/13.4.0/';
const MAX_BYTES=1000000;
let sdk;
export const cloudConfigured=()=>!!firebaseConfig;
function load(){
 if(!firebaseConfig)return Promise.reject(Error('Hesap eşitlemesi yapılandırılmadı.'));
 return sdk??=(async()=>{
  const [{initializeApp},auth,store]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
  const app=initializeApp(firebaseConfig);
  return {auth,store,a:auth.getAuth(app),db:store.getFirestore(app)};
 })().catch(e=>{sdk=null;throw e;});
}
const user=u=>u?{id:u.uid,email:u.email||'',name:u.displayName||''}:null;
const messages={
 'auth/invalid-email':'E-posta adresi geçersiz.','auth/missing-password':'Şifrenizi yazın.','auth/weak-password':'Şifre en az 6 karakter olmalı.',
 'auth/email-already-in-use':'Bu e-posta ile zaten bir hesap var; giriş yapın.','auth/invalid-credential':'E-posta veya şifre hatalı.',
 'auth/user-disabled':'Bu hesap devre dışı.','auth/too-many-requests':'Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.',
 'auth/network-request-failed':'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edin.','auth/popup-closed-by-user':'Giriş penceresi kapatıldı.',
 'auth/cancelled-popup-request':'Giriş penceresi kapatıldı.','auth/unauthorized-domain':'Bu adres Firebase giriş ayarlarında yetkili değil.',
 'auth/operation-not-allowed':'Bu giriş yöntemi Firebase projesinde açık değil.'
};
const friendly=e=>Error(messages[e?.code]||(/api-key|invalid-api|configuration-not-found/.test(e?.code||'')?'Firebase yapılandırması geçersiz; firebase-config.js değerlerini kontrol edin.':e?.message)||'İşlem tamamlanamadı.');
async function run(job){try{return await job(await load());}catch(e){throw friendly(e);}}

// Oturum değişimlerini bildirir; SDK yüklenemezse (çevrimdışı) hiç çağırmaz.
export async function watchUser(callback){const {auth,a}=await load();return auth.onAuthStateChanged(a,u=>callback(user(u)));}
export const signInGoogle=()=>run(async({auth,a})=>{const provider=new auth.GoogleAuthProvider();try{await auth.signInWithPopup(a,provider);}catch(e){if(e.code==='auth/popup-blocked')await auth.signInWithRedirect(a,provider);else throw e;}});
export const signInEmail=(email,password)=>run(({auth,a})=>auth.signInWithEmailAndPassword(a,email,password));
export const signUpEmail=(email,password)=>run(({auth,a})=>auth.createUserWithEmailAndPassword(a,email,password));
export const resetPassword=email=>run(({auth,a})=>auth.sendPasswordResetEmail(a,email));
export const signOutCloud=()=>run(({auth,a})=>auth.signOut(a));

// PlannerSync için uzak kayıt: read() → {state,revision}; write() → {revision} veya {conflict,state,revision}.
export function remoteFor(uid){
 const ref=({store,db})=>store.doc(db,'planners',uid);
 const decode=snap=>snap.exists()?{state:JSON.parse(snap.data().state),revision:snap.data().revision}:{state:null,revision:0};
 const guard=e=>{if(e?.code==='permission-denied'||e?.code==='unauthenticated')throw Error('auth');throw e;};
 return {
  read:()=>load().then(f=>f.store.getDoc(ref(f))).then(decode,guard),
  async write(state,revision){
   const payload=JSON.stringify(state);
   if(new TextEncoder().encode(payload).length>MAX_BYTES)throw Error('Kayıtlar hesap belge sınırını (1 MB) aşıyor; JSON yedeği indirin.');
   const f=await load();
   return f.store.runTransaction(f.db,async tx=>{
    const current=decode(await tx.get(ref(f)));
    if(current.revision!==revision)return {conflict:true,...current};
    tx.set(ref(f),{state:payload,revision:revision+1,updatedAt:f.store.serverTimestamp()});
    return {revision:revision+1};
   }).catch(guard);
  }
 };
}
