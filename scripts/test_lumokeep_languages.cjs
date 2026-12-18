const test=require('node:test'), assert=require('node:assert/strict');
const {routes,match,choose,destination,start,preferenceKey}=require('../lumokeep/assets/language-routing.js');
const config=require('../lumokeep/assets/locales.json');
const root='https://yuege.online/lumokeep/';
const dest=(languages,opts={})=>destination({href:root,languages,userAgent:'Mozilla/5.0',...opts});
test('all 21 App locales map to their own pages',()=>{
 assert.equal(Object.keys(routes).length,21);
 for(const l of config.locales){assert.equal(match(l.id),l.id,l.id); assert.equal(routes[l.id],'/lumokeep/'+(l.slug?l.slug+'/':''));}
});
test('language variants and ordered preferences',()=>{
 const cases={'zh-CN':'zh-Hans','zh-SG':'zh-Hans','zh-Hans-TW':'zh-Hans','zh-TW':'zh-Hant','zh-HK':'zh-Hant','zh-MO':'zh-Hant','zh-Hant-CN':'zh-Hant','en-US':'en','en-GB':'en-GB','es-ES':'es-ES','es-MX':'es-MX','es-419':'es-MX','pt-PT':'pt-BR','de-DE':'de','fr-CA':'fr','ja-JP':'ja','ko-KR':'ko','ar-AE':'ar'};
 for(const [lang,expected] of Object.entries(cases))assert.equal(match(lang),expected,lang);
 assert.equal(choose(['fi-FI','de-DE','en-US']),'de');
 assert.equal(choose(['fi-FI']),'en');
 assert.equal(choose(['zh-TW'],'fr'),'fr');
 assert.equal(choose(['zh-TW'],'invalid'),'zh-Hant');
});
test('redirect rules preserve explicit URLs, bot access, query, hash',()=>{
 assert.equal(dest(['zh-TW']),root+'zh-TW/');
 assert.equal(dest(['zh-CN']),root+'zh-CN/');
 assert.equal(dest(['ja-JP']),root+'ja/');
 assert.equal(dest(['de-DE']),root+'de/');
 assert.equal(dest(['ar']),root+'ar/');
 assert.equal(dest(['en-US']),null);
 assert.equal(dest(['de-DE'],{saved:'en'}),null);
 assert.equal(dest(['de-DE'],{href:root+'ja/'}),null);
 assert.equal(dest(['de-DE'],{href:root+'guide/'}),null);
 assert.equal(dest(['de-DE'],{href:root+'?lang=en',saved:'zh-Hant'}),null);
 assert.equal(dest(['de-DE'],{href:root+'?lang=ja&utm_source=foo#reviews'}),root+'ja/?utm_source=foo#reviews');
 assert.equal(dest(['de-DE'],{href:root+'?utm_source=foo#reviews'}),root+'de/?utm_source=foo#reviews');
 assert.equal(dest(['de-DE'],{userAgent:'Mozilla Googlebot/2.1'}),null);
 assert.equal(dest(['de-DE'],{userAgent:'bingbot'}),null);
 assert.equal(dest(['de-DE'],{href:'https://yuege.online/private-moments/'}),null);
});
test('manual selection persists, and blocked storage does not prevent navigation',()=>{
 const handlers={},writes={};const d={addEventListener:(n,f)=>handlers[n]=f,querySelectorAll:()=>[]};
 let redirect=null;const w={localStorage:{getItem:()=>null,setItem:(k,v)=>writes[k]=v},location:{href:root,replace:x=>redirect=x},navigator:{languages:['ko-KR'],userAgent:'Mozilla/5.0'}};
 start(w,d); assert.equal(redirect,root+'ko/');
 handlers.click({target:{closest:()=>({dataset:{lkLocale:'zh-Hant'}})}});assert.equal(writes[preferenceKey],'zh-Hant');
 w.localStorage={getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('blocked');}};
 assert.doesNotThrow(()=>start(w,d));
});
