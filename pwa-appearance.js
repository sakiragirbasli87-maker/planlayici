/* Classic script: apply the last displayed theme before styles and app modules load.
   The same palette generates public installation manifests in prepare-site.mjs. */
(()=>{
 const themes=Object.freeze({main:'#faf9f7',studio:'#fffcf7',pop:'#fcf6e8',premium:'#f8f4ea',glass:'#dce8fa',minimal:'#ffffff',night:'#0b1220',corporate:'#f7faff',classic:'#eae2d1',botanical:'#f8f5ec',mediterranean:'#fbf8f1'});
 const key='hayat-planner-appearance-v1';
 function apply(theme,background,persist=false){
  if(!Object.hasOwn(themes,theme))theme='main';
  const root=document.documentElement,color=background||themes[theme],scheme=theme==='night'?'dark':'light';
  root.dataset.theme=theme;root.style.setProperty('--pwa-background',color);root.style.colorScheme=scheme;
  document.querySelector('meta[name="theme-color"]').content=color;
  document.querySelector('meta[name="color-scheme"]').content=scheme;
  const manifest=document.querySelector('link[rel="manifest"]'),url=theme==='main'?'manifest.json':`assets/pwa/${theme}.json`;
  if(manifest.getAttribute('href')!==url)manifest.setAttribute('href',url);
  if(persist)try{localStorage.setItem(key,theme);}catch{}
 }
 globalThis.PlannerAppearance=Object.freeze({themes,apply});
 if(typeof document==='undefined')return;
 let theme='main';
 try{theme=localStorage.getItem(key)||JSON.parse(localStorage.getItem('hayat-planner-v1')||'null')?.settings?.theme||'main';}catch{}
 apply(theme);
})();
