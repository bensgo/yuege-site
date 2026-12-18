#!/usr/bin/env node
// Generate LumoKeep's 18 additional landing pages, shared language selectors, and homepage sitemap cluster.
// Existing EN/JA/ZH-CN body content and all existing guides remain intact.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const config=JSON.parse(fs.readFileSync(path.join(root,'lumokeep/assets/locales.json'),'utf8'));
function build(config, oldPages, oldSitemap){
 const locales=config.locales;
 const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 const safeJson=j=>JSON.stringify(j).replace(/</g,"\\u003c");
 const home=l=>"/lumokeep/"+(l.slug?l.slug+"/":"");
 const file=l=>home(l).slice(1)+"index.html";
 const app=l=>`https://apps.apple.com/${l.storefront}/app/id6811507307`;
 const tags=locales.map(l=>[l.tag,home(l)]).concat([["en","/lumokeep/"],["zh-Hans","/lumokeep/zh-CN/"],["zh-TW","/lumokeep/zh-TW/"],["zh-HK","/lumokeep/zh-TW/"],["x-default","/lumokeep/"]]);
 const headAlternate=tags.map(([t,p])=>`<link rel="alternate" hreflang="${t}" href="https://yuege.online${p}">`).join("\n");
 const siteFiles={};
 const cleanShared=c=>c.replace(/<link rel="stylesheet" href="\/lumokeep\/assets\/languages\.css">/g,"").replace(/<script src="\/lumokeep\/assets\/language-routing\.js"><\/script>/g,"").replace(/<div class="wrap lk-footer-languages">[\s\S]*?<\/details><\/div>/g,"");
 const menu=(l,isHome)=>`<details class="lk-language"><summary aria-label="${esc(l.labels[5])} · ${esc(l.name)}"><span aria-hidden="true">🌐</span> <span>${esc(l.short)}</span></summary><div class="lk-language-list">${locales.map(x=>`<a href="${home(x)+(x.id==="en"?"?lang=en":"")}" data-lk-locale="${x.id}" lang="${x.tag}" dir="auto"${isHome&&x.id===l.id?' aria-current="page"':''}>${esc(x.name)}</a>`).join("")}</div></details>`;
 const controls=(l,isHome)=>`<div class="lk-top-controls">${menu(l,isHome)}<a class="appstore lk-download" href="${app(l)}" target="_blank" rel="noopener">${esc(l.labels[4])}</a></div>`;
 const footerMenu=(l,isHome)=>`<div class="wrap lk-footer-languages">${menu(l,isHome)}</div>`;
 const styles=`<link rel="stylesheet" href="/lumokeep/assets/languages.css">`;
 const script=`<script src="/lumokeep/assets/language-routing.js"></script>`;
 const desktopLinks=l=>`<div class="nav-links"><a href="#features">${esc(l.labels[0])}</a><a href="#reviews">${esc(l.labels[1])}</a><a href="${config.existing.includes(l.id)?home(l)+"faq/":"#help"}">${esc(l.labels[2])}</a></div>`;
 const nav=(l)=>`<nav class="nav lk-nav"><div class="wrap nav-inner"><a class="brand" href="${home(l)+(l.id==="en"?"?lang=en":"")}"><img src="/lumokeep/assets/app-icon.svg" alt=""><span>LumoKeep</span></a>${desktopLinks(l)}${controls(l,true)}</div></nav>`;
 const sections=(l)=>{const f=l.text[4].split("|"),labels=l.labels,q=l.text[5].split("|");
 const cards=f.filter((_,i)=>i%2===0).map((t,i)=>`<article class="card"><h3>${esc(t)}</h3><p>${esc(f[i*2+1])}</p></article>`).join("");
 const rev=config.reviews.map((r,i)=>`<article class="card half" id="${r.id}"><div class="kicker">★★★★★ · <bdi>${r.region} App Store${r.version?" · iOS "+r.version:""}</bdi>${r.feature?" · "+esc(labels[8]):""}</div><h3><bdi>${esc(r.name)}</bdi></h3><p class="muted">${esc(labels[7])}</p><p>“${esc(l.reviews[i])}”</p><details class="lk-original"><summary>${esc(labels[6])}</summary><div lang="${r.lang}" dir="auto">${r.title?`<p><strong>${esc(r.title)}</strong></p>`:""}<p>“${esc(r.body)}”</p></div></details><p><a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(q[10])} ↗</a></p></article>`).join("");
 return `<main><section class="hero wrap"><div class="hero-grid"><div><div class="eyebrow">${esc(l.text[0])}</div><h1>${esc(l.text[1])}</h1><p class="lead">${esc(l.text[2])}</p><div class="actions"><a class="appstore" href="${app(l)}" target="_blank" rel="noopener">${esc(labels[4])} · App Store</a><a class="btn" href="#features">${esc(labels[0])}</a></div></div><aside class="app-card"><img src="/lumokeep/assets/app-icon.svg" alt="LumoKeep"><h3>LumoKeep</h3><p>${esc(l.text[0])}</p></aside></div></section>
 <section class="section wrap" id="features"><div class="section-head"><h2>${esc(labels[0])}</h2></div><div class="grid">${cards}</div></section>
 <section class="section wrap" id="reviews"><div class="section-head"><h2>${esc(q[0])}</h2><p class="muted">${esc(q[1])}</p></div><div class="grid">${rev}</div><div class="actions"><a class="btn" href="${app(l)}#productRatings" target="_blank" rel="noopener">${esc(q[10])}</a></div></section>
 <section class="section wrap" id="help"><div class="section-head"><h2>${esc(q[2])}</h2></div><div class="grid">${[3,5,7].map(i=>`<article class="card"><h3>${esc(q[i])}</h3><p>${esc(q[i+1])}</p>${i===7?'<p><a href="mailto:support@notify.yuege.online">support@notify.yuege.online</a></p>':""}</article>`).join("")}</div><div class="actions"><a class="btn" href="/lumokeep/privacy/">${esc(q[9])}</a><a class="btn" href="/lumokeep/guide/">${esc(labels[9])}</a></div></section></main>`;
 };
 for(const l of locales){
  const p=file(l);
  if(config.existing.includes(l.id)){
    let c=cleanShared(oldPages[p]);
    if(!c)throw Error("Missing preserved page "+p);
    c=c.replace(/<link\s+rel="alternate"\s+hreflang="[^"]+"\s+href="[^"]+"\s*\/?>\s*/g,"").replace(/(<link rel="canonical"[^>]+>)\s*/,(_,m)=>m+"\n"+headAlternate+"\n");
    c=c.replace("</head>",styles+script+"</head>");
    c=c.replace(/<nav class="nav(?: lk-nav)?">[\s\S]*?<\/nav>/,nav(l));
    if(!/<section\b[^>]*id="features"/.test(c)) c=c.replace('<section class="section wrap">','<section class="section wrap" id="features">');
    c=c.replace("</footer>",footerMenu(l,true)+"</footer>");
    siteFiles[p]=c;
  }else{
    const url="https://yuege.online"+home(l), title=`LumoKeep – ${l.text[0]}`,desc=l.text[2];
    const schema={"@context":"https://schema.org","@type":"SoftwareApplication",name:"LumoKeep: Photo Cleaner",applicationCategory:"MultimediaApplication",operatingSystem:"iOS",url,downloadUrl:app(l),inLanguage:l.tag,description:desc,isAccessibleForFree:true,publisher:{"@type":"Organization",name:"Yuege Apps",url:"https://yuege.online/"}};
    siteFiles[p]=`<!doctype html>
<html lang="${l.tag}"${l.id==="ar"?' dir="rtl"':""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#080d16"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="apple-itunes-app" content="app-id=6811507307"><link rel="canonical" href="${url}">\n${headAlternate}
<link rel="icon" href="/lumokeep/assets/app-icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/private-moments/assets/site.css">${styles}<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta name="twitter:card" content="summary"><script type="application/ld+json">${safeJson(schema)}</script>${script}</head><body class="lk-localized">${nav(l)}${sections(l)}<footer><div class="wrap footer-row"><span>© 2026 Yuege Apps</span><span class="footer-links"><a href="#help">${esc(l.labels[2])}</a><a href="/lumokeep/privacy/">${esc(l.labels[3])} (EN)</a><a href="${app(l)}">App Store</a></span></div>${footerMenu(l,true)}</footer></body></html>`;
  }
 }
 for(const [p,old] of Object.entries(oldPages)){
   if(siteFiles[p])continue;
   const l=locales.find(x=>x.slug&&p.startsWith("lumokeep/"+x.slug+"/"))||locales[0];
   let c=cleanShared(old).replace("</head>",styles+script+"</head>");
   c=c.replace(/<nav class="nav(?: lk-nav)?">([\s\S]*?)<\/nav>/,(_,navBody)=>{
     const body=navBody.replace(/<div class="lk-top-controls">[\s\S]*?<\/details><a class="appstore lk-download"[^>]*>[\s\S]*?<\/a><\/div>/g,"").replace(/<a\b[^>]*class="[^"]*\bappstore\b[^"]*"[^>]*>[\s\S]*?<\/a>/g,"");
     const last=body.lastIndexOf("</div>");
     return `<nav class="nav lk-nav">${body.slice(0,last)}${controls(l,false)}${body.slice(last)}</nav>`;
   });
   if(c.includes("</footer>"))c=c.replace("</footer>",footerMenu(l,false)+"</footer>");
   siteFiles[p]=c;
 }
 const homeUrls=new Set(locales.map(l=>"https://yuege.online"+home(l)));
 const xmlAlt=tags.map(([tag,path])=>`<xhtml:link rel="alternate" hreflang="${tag}" href="https://yuege.online${path}"/>`).join("\n");
 let newMap=oldSitemap.replace(/<url>[\s\S]*?<\/url>\n?/g,m=>{let u=m.match(/<loc>(.*?)<\/loc>/)?.[1];return homeUrls.has(u)?"":m});
 const sitemapCluster=locales.map(l=>`<url><loc>https://yuege.online${home(l)}</loc><lastmod>${config.updated}</lastmod>\n${xmlAlt}\n</url>`).join("\n");
 siteFiles["sitemap.xml"]=newMap.replace("</urlset>",sitemapCluster+"\n</urlset>");
 return siteFiles;
}
const existing={};
const walk=(dir)=>{for(const entry of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){const p=dir+'/'+entry.name;if(entry.isDirectory())walk(p);else if(entry.name==='index.html')existing[p]=fs.readFileSync(path.join(root,p),'utf8');}};
for(const base of ['lumokeep/guide','lumokeep/faq','lumokeep/privacy','lumokeep/support','lumokeep/ja','lumokeep/zh-CN'])walk(base);
existing['lumokeep/index.html']=fs.readFileSync(path.join(root,'lumokeep/index.html'),'utf8');
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
const files=build(config,existing,sitemap);
let stale=0;
for(const [p,c] of Object.entries(files)){const dest=path.join(root,p);if(process.argv.includes('--check')){if(!fs.existsSync(dest)||fs.readFileSync(dest,'utf8')!==c){console.error('Stale:',p);stale++;}}else{fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,c);}}
if(stale)process.exitCode=1;
console.log(Object.keys(files).length+' LumoKeep/sitemap files '+(process.argv.includes('--check')?'checked':'generated'));
