(function(factory){
  'use strict';
  const routing = factory();
  if (typeof module === 'object' && module.exports) module.exports = routing;
  if (typeof window !== 'undefined' && typeof document !== 'undefined') routing.start(window, document);
})(function(){
  'use strict';
  const routes = {"en":"/lumokeep/","en-GB":"/lumokeep/en-GB/","de":"/lumokeep/de/","fr":"/lumokeep/fr/","es-ES":"/lumokeep/es-ES/","es-MX":"/lumokeep/es-MX/","pt-BR":"/lumokeep/pt-BR/","it":"/lumokeep/it/","nl":"/lumokeep/nl/","pl":"/lumokeep/pl/","tr":"/lumokeep/tr/","ar":"/lumokeep/ar/","ru":"/lumokeep/ru/","uk":"/lumokeep/uk/","id":"/lumokeep/id/","th":"/lumokeep/th/","vi":"/lumokeep/vi/","ja":"/lumokeep/ja/","ko":"/lumokeep/ko/","zh-Hans":"/lumokeep/zh-CN/","zh-Hant":"/lumokeep/zh-TW/"}; 
  const preferenceKey = 'lumokeep.website.locale.v1';
  const has = id => Object.prototype.hasOwnProperty.call(routes,id);
  function match(value){
    const tag = String(value || '').toLowerCase().replace(/_/g,'-');
    const parts = tag.split('-'), base = parts[0];
    if (base === 'zh') {
      if(parts.includes('hant')) return 'zh-Hant';
      if(parts.includes('hans')) return 'zh-Hans';
      if(parts.some(p=>['tw','hk','mo'].includes(p))) return 'zh-Hant';
      return 'zh-Hans';
    }
    if(base === 'en') return parts.includes('gb') ? 'en-GB' : 'en';
    if(base === 'es') return parts.slice(1).includes('es') ? 'es-ES' : (parts.length>1 ? 'es-MX':'es-ES');
    if(base === 'pt') return 'pt-BR';
    return has(base) ? base : null;
  }
  function choose(languages, saved){
    if(has(saved)) return saved;
    for (const value of languages || []) {const id = match(value); if(id) return id;}
    return 'en';
  }
  function destination({href,languages,saved,userAgent}){
    const url = new URL(href);
    if(!/^\/lumokeep(?:\/|\/index\.html)?$/.test(url.pathname)) return null;
    if(/bot|crawler|spider|slurp|bingpreview|facebookexternalhit|preview/i.test(userAgent||'')) return null;
    const explicit = url.searchParams.get('lang');
    if(explicit === 'en') return null;
    const id = has(explicit) ? explicit : choose(languages,saved);
    if(id==='en') return null;
    url.pathname=routes[id]; url.searchParams.delete('lang');
    return url.href;
  }
  function start(w,d){
    let saved;try{saved=w.localStorage.getItem(preferenceKey);}catch(_){}
    const next=destination({href:w.location.href,languages:w.navigator.languages?.length?w.navigator.languages:[w.navigator.language],saved,userAgent:w.navigator.userAgent});
    if(next) w.location.replace(next);
    d.addEventListener('click',function(e){
      const link=e.target.closest?.('a[data-lk-locale]');
      if(link && has(link.dataset.lkLocale)){
        try{w.localStorage.setItem(preferenceKey,link.dataset.lkLocale);}catch(_){}
      }
      for(const menu of d.querySelectorAll('details.lk-language[open]')) if(!menu.contains(e.target)) menu.open=false;
    });
    d.addEventListener('keydown',function(e){
      if(e.key==='Escape') for(const menu of d.querySelectorAll('details.lk-language[open]')) {menu.open=false;menu.querySelector('summary')?.focus();}
    });
  }
  return {routes,match,choose,destination,start,preferenceKey};
});
