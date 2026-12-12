// The client script of the Website format, as a string. No dependencies, no template strings inside it.
// Order: load every font, run the Book's FIT on the unscaled pages, THEN clone each page into its plate, scale, route, reveal.
// It holds: router, ResizeObserver scaling, FIT-then-clone, the deal, the position marker, copy, contrast check, type tester,
// full-size overlay and the section sheet on narrow screens. Comments and indents are stripped at build, so write freely here.
const SRC = String.raw`
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const H=document.documentElement,B=document.body,book=$('#book'),idx=$('#v-index'),rail=$('#rail'),live=$('#live'),app=$('#app'),ov=$('#ov'),bar=$('.bar'),sb=$('#sb');
const brand=B.dataset.brand,red=matchMedia('(prefers-reduced-motion:reduce)');
const arts=$$('.pgw',book),secs={};
$$('.secs>li').forEach(li=>secs[li.dataset.sec]=li);
let last=null,smooth=false,curSec=null,curId=null;
const title=s=>{document.title=(s?s+', ':'')+brand+' Visual guidelines'};

// scale: the plates read --k from #v-index, the reader from #book. Fractional widths, so no sliver shows at an edge.
function fit(){
 const f=$('.pf',idx);if(f&&f.clientWidth)idx.style.setProperty('--k',f.getBoundingClientRect().width/1280);
 const hf=$('.hf',idx);if(hf&&hf.clientWidth)idx.style.setProperty('--kh',hf.getBoundingClientRect().width/1280);
 const w=book.getBoundingClientRect().width;if(w)book.style.setProperty('--k',Math.min(1,w/1280));
}

// the current row carries aria-current; the stylesheet fills it
function mark(row,snap){
 $$('#rail [aria-current]').forEach(e=>e.removeAttribute('aria-current'));
 if(row)row.setAttribute('aria-current','page');
}
function setPage(id,snap){
 if(!curSec||id===curId)return;
 curId=id;
 mark($('#rail li.cur a[data-id="'+id+'"]')||secs[curSec].firstElementChild,snap);
 const a=$('.pgw[data-id="'+id+'"]',book);title(a?a.dataset.t:'');
}

// the deal (motion 1): once per session, only what is in view, folio order
function dealOnce(){
 try{if(sessionStorage.getItem('gl-dealt'))return;sessionStorage.setItem('gl-dealt','1')}catch(e){}
 const vh=innerHeight,ps=$$('.plate',idx).filter(p=>p.getBoundingClientRect().top<vh),rs=$$('.srow',idx).filter(r=>r.getBoundingClientRect().top<vh);
 const st=Math.min(40,Math.floor(528/Math.max(1,ps.length-1)));
 ps.forEach((p,i)=>{p.classList.add('dp');p.style.setProperty('--d',(120+i*st)+'ms')});
 rs.forEach((r,i)=>{r.classList.add('dr');r.style.setProperty('--rd',(i*40)+'ms')});
 H.classList.add('deal');
 setTimeout(()=>H.classList.remove('deal'),1200);
}

function route(){
 const h=location.hash;
 if(h===last)return;last=h;
 const p=h.replace(/^#\/?/,'').split('/'),a=p[0],b=p[1];
 const v=a==='downloads'?'dl':secs[a]?'book':'index';
 B.dataset.v=v;closeNav(1);
 $$('.secs>li.cur').forEach(l=>l.classList.remove('cur'));
 if(v==='book'){
  const snap=a!==curSec;curSec=a;curId=null;secs[a].classList.add('cur');
  arts.forEach(x=>{x.hidden=x.dataset.sec!==a});
  $$('.endnav',book).forEach(x=>{x.hidden=x.dataset.sec!==a});
  fit();
  const tg=(b&&$('.pgw[data-sec="'+a+'"][data-id="'+b+'"]',book))||$('.pgw[data-sec="'+a+'"]',book);
  tg.scrollIntoView({block:'start',behavior:smooth&&!red.matches?'smooth':'auto'});
  setPage(tg.dataset.id,snap);
 }else{
  curSec=curId=null;
  mark(v==='dl'?$('#rail .dlk'):null,true);
  title(v==='dl'?'Downloads':'');
  scrollTo(0,0);
  if(v==='index'){fit();dealOnce()}
 }
 smooth=false;
 if(H.classList.contains('ready')){live.textContent='';setTimeout(()=>{live.textContent=document.title},40)}
}

// the section sheet on narrow screens
const navBg=[app,bar,$('.skip')];
function openNav(){rail.classList.add('open');B.classList.add('nav');navBg.forEach(x=>{x.inert=true});sb.setAttribute('aria-expanded','true');$('a,button',rail).focus()}
function closeNav(go){if(!rail.classList.contains('open'))return;rail.classList.remove('open');B.classList.remove('nav');navBg.forEach(x=>{x.inert=false});sb.setAttribute('aria-expanded','false');(go?app:sb).focus({preventScroll:true})}

function copyText(v){
 const old=()=>{const t=document.createElement('textarea');t.value=v;t.style.cssText='position:fixed;opacity:0';B.appendChild(t);t.select();try{document.execCommand('copy')}catch(e){}t.remove()};
 return navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(v).catch(old):Promise.resolve(old());
}
const L=h=>{const v=[1,3,5].map(i=>{const c=parseInt(h.substr(i,2),16)/255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
const cr=(a,b)=>{const x=L(a),y=L(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};

document.addEventListener('click',e=>{
 const t=e.target;
 const c=t.closest('.cp');
 if(c){copyText(c.dataset.v).then(()=>{c.classList.add('done');live.textContent='';setTimeout(()=>{live.textContent=(c.getAttribute('aria-label')||'Copy').replace(/^Copy/,'Copied')},40);clearTimeout(c._t);c._t=setTimeout(()=>c.classList.remove('done'),1600)});return}
 if(t.closest('[data-print]')){print();return}
 if(t.closest('#sb')){openNav();return}
 if(t.closest('.cn')||t.closest('#scrim')){closeNav();return}
 if(t.closest('[data-skip]')){e.preventDefault();app.focus();return}
 const f=t.closest('.full,.sbtn');
 if(f){openOv(f);return}
 const om=t.closest('#ov [data-m]');
 if(om){ovUser=true;ovSet(om.dataset.m);return}
 if(t.closest('#ov .x')){ov.close();return}
 if(rail.contains(t)&&t.closest('a[href^="#/"]'))smooth=true;
 const p=t.closest('.plate');
 if(p&&!e.button&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&document.startViewTransition&&!red.matches){
  e.preventDefault();
  const fr=$('.pf',p);fr.style.viewTransitionName='pg';
  const vt=document.startViewTransition(()=>{
   location.hash=p.getAttribute('href');route();fr.style.viewTransitionName='';
   const g=$('.pgw:not([hidden]) .sbox',book);if(g)g.style.viewTransitionName='pg';
  });
  vt.finished.finally(()=>{$$('.sbox',book).forEach(x=>x.style.viewTransitionName='')});
 }
});
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.matches('[data-tester]'))$$('[data-s48],[data-s96]').forEach(x=>{x.textContent=t.value});
 else if(t.matches('.tool select')){
  const w=t.closest('.tool'),a=$('[data-a]',w).value,b=$('[data-b]',w).value,c=cr(a,b);
  $('[data-sw]',w).style.cssText='color:'+a+';background:'+b;
  $('[data-ratio]',w).textContent=c.toFixed(2).replace(/\.00$/,'')+':1';
  $('[data-verdict]',w).textContent=c>=4.5?'Any size':c>=3?'24 px and up':'Not for text';
 }
});
// full size overlay: Fit scales the slide to the room under the bar; 100% is 1280 wide and the pan scrolls. The page behind is inert.
let ovFrom=null,ovM='fit',ovUser=false;
const ovPh=matchMedia('(orientation:portrait) and (max-width:599px)');
const ovBg=[app,bar,rail];
function ovPick(){
 if(!ovPh.matches)return 'fit';
 ov.dataset.m='fill';
 return ($('.pan',ov).clientHeight-32)/720>=1?'full':'fill';
}
function ovScale(){
 const p=$('.pan',ov),room=(p.clientHeight-32)/720,k=ovM==='fit'?Math.max(.1,Math.min((p.clientWidth-32)/1280,room)):ovM==='fill'?Math.max(.1,Math.min(1,room)):1;
 ov.style.setProperty('--ok',k);
 if(k*720+32<=p.clientHeight+1)ov.setAttribute('data-yf','');else ov.removeAttribute('data-yf');
 $('.fl',ov).hidden=!(ovPh.matches&&room<1);
}
function ovSet(m){
 ovM=m;ov.dataset.m=m;
 $$('[data-m]',ov).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m===m)));
 const p=$('.pan',ov);
 if(m!=='fit')p.tabIndex=0;else p.removeAttribute('tabindex');
 ovScale();p.scrollLeft=p.scrollTop=0;
}
function openOv(f){
 const a=f.closest('.pgw'),big=document.createElement('div');
 big.className='big';big.appendChild($('section.pg',a).cloneNode(true));
 $('.pan',ov).replaceChildren(big);
 ov.setAttribute('aria-label',(a.dataset.t||'Page')+', full size');
 ovFrom=f;ovBg.forEach(x=>{x.inert=true});
 ovUser=false;ov.showModal();ovSet(ovPick());
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(ov.open){e.preventDefault();ov.close()}else closeNav();return}
 if(e.key==='Tab'&&ov.open){
  const k=$$('button,[tabindex="0"]',ov).filter(x=>!x.hidden),a=document.activeElement;
  if(!ov.contains(a)){e.preventDefault();k[0].focus()}
  else if(e.shiftKey&&a===k[0]){e.preventDefault();k[k.length-1].focus()}
  else if(!e.shiftKey&&a===k[k.length-1]){e.preventDefault();k[0].focus()}
 }
 else if(e.key==='Tab'&&rail.classList.contains('open')){
  const k=$$('a[href],button',rail).filter(x=>x.offsetParent),a=document.activeElement;
  if(!rail.contains(a)){e.preventDefault();k[0].focus()}
  else if(e.shiftKey&&a===k[0]){e.preventDefault();k[k.length-1].focus()}
  else if(!e.shiftKey&&a===k[k.length-1]){e.preventDefault();k[0].focus()}
 }
});
ov.addEventListener('close',()=>{
 $('.pan',ov).replaceChildren();ovBg.forEach(x=>{x.inert=false});
 if(ovFrom){ovFrom.focus({preventScroll:true});ovFrom=null}
});
new ResizeObserver(()=>{
 if(!ov.open)return;
 if(!ovUser||(ovM==='fill'&&!ovPh.matches)){const w=ovPick();ov.dataset.m=ovM;if(w!==ovM){ovSet(w);return}}
 ovScale();
}).observe($('.pan',ov));
addEventListener('hashchange',route);

Promise.all([...document.fonts].map(f=>f.load().catch(()=>0))).then(()=>{__FIT__;return document.fonts.ready}).then(()=>{
 $$('.plate,.hero').forEach(p=>{const c=$('.pgw[data-id="'+p.dataset.id+'"] section.pg').cloneNode(true);c.setAttribute('aria-hidden','true');$('.stage',p).appendChild(c)});
 const base=location.href.split('#')[0];
 $$('.cl').forEach(b=>{if(location.protocol==='file:')b.hidden=true;else b.dataset.v=base+b.dataset.h});
 new ResizeObserver(fit).observe(idx);new ResizeObserver(fit).observe(book);
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)setPage(e.target.dataset.id)}),{rootMargin:'-40% 0px -55% 0px'});
 arts.forEach(a=>io.observe(a));
 route();fit();
 H.classList.add('ready');
});
`;

export function runtime(fitJs) {
  const code = SRC.replace('__FIT__', fitJs.replace(/;$/, ''))
    .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).join('\n');
  return `(()=>{${code}})()`;
}
