import { marketMarkup, enhanceMarkets } from './market.mjs';
const $ = (s, base=document) => base.querySelector(s);
const menu = $('.menu-button'), nav = $('#main-nav');
const closeNav = (focus=false) => {
  nav?.removeAttribute('data-open');
  menu?.setAttribute('aria-expanded','false');
  if(focus)menu?.focus();
};
menu?.addEventListener('click',()=>{
  if(menu.getAttribute('aria-expanded')==='true')closeNav();
  else {nav.setAttribute('data-open','');menu.setAttribute('aria-expanded','true');}
});
nav?.addEventListener('click',event=>{if(event.target.closest('a'))closeNav();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu?.getAttribute('aria-expanded')==='true')closeNav(true);});
window.matchMedia('(max-width:720px)').addEventListener('change',()=>closeNav());
const mount = $('#market-mount');
if(mount){
  mount.insertAdjacentHTML('afterend', marketMarkup());
  mount.remove();
  enhanceMarkets();
}
document.querySelectorAll('[data-year]').forEach(el=>{el.textContent=String(new Date().getFullYear());});
const grid=$('#proof-grid'), dialog=$('#proof-dialog');
const manifestSafe = (items) => Array.isArray(items) ? items.filter(p =>
  p && typeof p.title==='string' && typeof p.note==='string' &&
  /^\.\/proof\/[0-9]{2}-(full|thumb)\.webp$/.test(p.image) &&
  /^\.\/proof\/[0-9]{2}-thumb\.webp$/.test(p.thumb)
).slice(0,10):[];
if(grid&&dialog){
  (async()=>{
    const proof=await fetch('./proof.json',{cache:'no-cache'}).then(r=>r.ok?r.json():[]).then(manifestSafe).catch(()=>[]);
    if(!proof.length)return;
    const large=$('#proof-large'), caption=$('#proof-caption'), count=$('#proof-count');
    const note=$('#proof-note');
    if(note)note.textContent='Screenshots supplied by Drew FX for this review. They show selected past trades and have not been independently verified. No live performance feed is connected.';
    let at=0, before=null;
    function render(){
      const item=proof[at];
      large.src=item.image;large.alt=item.title+' historical trade history';
      caption.textContent=item.title+' · '+item.note;
      count.textContent=(at+1)+' / '+proof.length;
    }
    grid.replaceChildren(...proof.map((item,index)=>{
      const button=document.createElement('button');
      button.className='proof-thumb';button.type='button';
      button.setAttribute('aria-label','Enlarge '+item.title+', '+item.note);
      const img=new Image();img.src=item.thumb;img.alt='';img.loading='lazy';img.decoding='async';
      const label=document.createElement('span');label.textContent=item.title;
      button.append(img,label);
      button.addEventListener('click',()=>{before=button;at=index;render();dialog.showModal();$('[data-proof-close]',dialog).focus();});
      return button;
    }));
    const navigate=delta=>{at=(at+delta+proof.length)%proof.length;render();};
    $('[data-proof-prev]',dialog).addEventListener('click',()=>navigate(-1));
    $('[data-proof-next]',dialog).addEventListener('click',()=>navigate(1));
    $('[data-proof-close]',dialog).addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>before?.focus());
    dialog.addEventListener('keydown',event=>{
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();navigate(event.key==='ArrowLeft'?-1:1);}
    });
  })();
}
