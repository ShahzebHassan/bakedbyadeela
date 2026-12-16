function onMediaChange(query,handler){if(query.addEventListener)query.addEventListener('change',handler);else query.addListener(handler)}
const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
function closeMenu(){document.querySelectorAll('.nav-dropdown[open]').forEach(item=>item.open=false);nav?.classList.remove('open');menuButton?.setAttribute('aria-expanded','false');menuButton?.setAttribute('aria-label','Open navigation')}
menuButton?.addEventListener('click',()=>{const open=menuButton.getAttribute('aria-expanded')!=='true';menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Close navigation':'Open navigation');nav.classList.toggle('open',open)});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 const dropdown=e.target.closest('.nav-dropdown[open]');
 if(dropdown){dropdown.open=false;dropdown.querySelector('summary').focus();return}
 if(nav?.classList.contains('open')){closeMenu();menuButton.focus()}
 else document.querySelectorAll('.nav-dropdown[open]').forEach(item=>item.open=false);
});
document.addEventListener('click',e=>{if(!e.target.closest('.site-header'))closeMenu()});
onMediaChange(matchMedia('(min-width:1181px)'),e=>{if(e.matches)closeMenu()});
document.querySelectorAll('.filter').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.filter').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));let count=0;document.querySelectorAll('.flavour').forEach(item=>{item.hidden=button.dataset.filter!=='all'&&item.dataset.category!==button.dataset.filter;if(!item.hidden)count++});document.querySelector('#filter-status').textContent=`${count} wedding cake flavours shown`;}));
const form=document.querySelector('#enquiry-form');
if(form){
  const now=new Date();form.elements.date.min=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const params=new URLSearchParams(location.search);const category=params.get('collection');
  if([...form.elements.collection.options].some(o=>o.value===category))form.elements.collection.value=category;
  form.elements.design.value=(params.get('design')||'').slice(0,150);
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(form.hasAttribute('aria-busy')||!form.reportValidity())return;
    const button=form.querySelector('[type=submit]');const status=document.querySelector('#form-status');
    button.disabled=true;form.setAttribute('aria-busy','true');status.dataset.error='false';status.textContent='Sending your enquiry…';
    try{
      const data=new FormData(form);
      data.delete('redirect'); // Only native form submissions need the hosted redirect.
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),20000);
      try{
        const response=await fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body:data,signal:controller.signal});
        if(!response.ok||(await response.json()).success!==true)throw new Error('Submission failed');
      }finally{clearTimeout(timeout)}
      location.assign('/thank-you.html');
    }catch{
      status.dataset.error='true';status.textContent='Your enquiry could not be sent. Your details are still here. Please try again, or contact @bakedbyadeela on Instagram.';
      button.disabled=false;form.removeAttribute('aria-busy');
    }
  });
}
// The supplied portfolio remains visible unless an authorised feed returns media.
const feed=document.querySelector('#instagram-feed');
if(feed){
  function safeURL(value,instagramOnly=false){try{const u=new URL(value);return u.protocol==='https:'&&(!instagramOnly||u.hostname==='www.instagram.com'||u.hostname==='instagram.com')?u.href:null}catch{return null}}
  async function loadInstagram(){
    try{
      const response=await fetch('/.netlify/functions/instagram-feed',{signal:AbortSignal.timeout(8000)});
      if(!response.ok)return;
      const payload=await response.json();if(!Array.isArray(payload.items)||!payload.items.length)return;
      const cards=payload.items.slice(0,4).map(item=>{
        const media=safeURL(item.image);const permalink=safeURL(item.url,true);if(!media||!permalink)return null;
        const a=document.createElement('a');a.href=permalink;a.target='_blank';a.rel='noopener noreferrer';
        const figure=document.createElement('figure');const img=document.createElement('img');
        img.src=media;img.alt=(item.caption||'Floral cake creation by Baked By Adeela').slice(0,240);img.loading='lazy';img.width=600;img.height=750;
        a.setAttribute('aria-label',img.alt+' — view on Instagram');figure.append(img);a.append(figure);return a;
      }).filter(Boolean);
      if(cards.length){feed.replaceChildren(...cards);document.querySelector('#feed-note').textContent='Latest from @bakedbyadeela on Instagram.'}
    }catch{/* Keep the original portfolio available when the connection is absent or offline. */}
  }
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();loadInstagram()}},{rootMargin:'200px'});observer.observe(feed);
}


// A single gentle entrance; content remains visible without JavaScript.
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
if(!motionPreference.matches && 'IntersectionObserver' in window){
  const revealObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      entry.target.classList.add('portfolio-arrive');
      revealObserver.unobserve(entry.target);
    });
  },{threshold:.08});
  document.querySelectorAll('.product-gallery, .collections, .instagram-grid, .journey').forEach(group=>{
    [...group.children].forEach((item,index)=>{
      item.style.setProperty('--reveal-delay',Math.min(index,3)*70+'ms');
      revealObserver.observe(item);
    });
  });
  onMediaChange(motionPreference,event=>{
    if(event.matches){
      revealObserver.disconnect();
      document.querySelectorAll('.portfolio-arrive').forEach(item=>item.classList.remove('portfolio-arrive'));
    }
  });
}


// Native disclosures also work with keyboard and without JavaScript.
const navDropdowns=[...document.querySelectorAll('.nav-dropdown')];
navDropdowns.forEach(dropdown=>{
 dropdown.addEventListener('toggle',()=>{
  if(dropdown.open)navDropdowns.forEach(other=>{if(other!==dropdown)other.open=false});
 });
 dropdown.addEventListener('pointerenter',event=>{
  if(event.pointerType==='mouse'&&matchMedia('(min-width:1181px)').matches)dropdown.open=true;
 });
 dropdown.addEventListener('pointerleave',event=>{
  if(event.pointerType==='mouse'&&matchMedia('(min-width:1181px)').matches&&!dropdown.contains(document.activeElement))dropdown.open=false;
 });
 dropdown.addEventListener('focusout',()=>setTimeout(()=>{
  if(!dropdown.contains(document.activeElement))dropdown.open=false;
 },0));
 dropdown.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{
  closeMenu();
 }));
});
const heroShow=document.querySelector('.home-slideshow');
if(heroShow){
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(max-width:700px)');
 const slots=[...heroShow.querySelectorAll('.hero-slot')];
 const ordered=[0,1,2].flatMap(slide=>slots.map(slot=>slot.querySelector('[data-slide="'+slide+'"]')));
 let current=0,busy=false,timer,generation=0;
 const stop=()=>clearInterval(timer);
 function show(){
  const group=Math.floor(current/3);
  slots.forEach(slot=>{
   const img=slot.querySelector('[data-slide="'+group+'"] img');
   slot.style.setProperty('--photo-ratio',Number(img.getAttribute('width'))/Number(img.getAttribute('height')));
  });
  ordered.forEach((frame,index)=>{
   const active=mobile.matches?index===current:Math.floor(index/3)===Math.floor(current/3);
   frame.classList.toggle('is-active',active);
   frame.classList.toggle('is-mobile-active',mobile.matches&&active);
   frame.setAttribute('aria-hidden',String(!active));
  });
 }
 async function ready(img){
  img.loading='eager';
  if(img.decode){await img.decode();return;}
  if(img.complete){if(!img.naturalWidth)throw new Error('Image unavailable');return;}
  await new Promise((resolve,reject)=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',reject,{once:true});});
 }
 async function advance(){
  if(busy)return;
  busy=true;
  const run=generation;
  const next=mobile.matches?(current+1)%9:(Math.floor(current/3)*3+3)%9;
  try{
   const targets=mobile.matches?[ordered[next]]:ordered.slice(next,next+3);
   await Promise.all(targets.map(frame=>ready(frame.querySelector('img'))));
   if(!document.hidden&&run===generation){current=next;show();}
  }catch(error){/* Retain the visible photograph if the next image cannot load. */}
  finally{busy=false;}
 }
 function start(){stop();if(!document.hidden&&!preference.matches)timer=setInterval(advance,6500);}
 document.addEventListener('visibilitychange',start);
 onMediaChange(preference,start);
 onMediaChange(mobile,()=>{generation++;current=0;show();start();});
 show();start();
}

// Keep the in-page collection menu in sync with the visitor's position.
const bouquetNav=document.querySelector('.bouquet-nav');
if(bouquetNav){
 const links=[...bouquetNav.querySelectorAll('a')];
 const sections=links.map(a=>document.querySelector(a.getAttribute('href')));
 let scheduled=false;
 const markCollection=()=>{
  const edge=bouquetNav.getBoundingClientRect().height+72;
  let active=0;
  sections.forEach((section,index)=>{if(section.getBoundingClientRect().top<=edge)active=index;});
  links.forEach((a,index)=>{if(index===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  scheduled=false;
 };
 window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(markCollection);}},{passive:true});
 window.addEventListener('resize',markCollection);
 window.addEventListener('load',markCollection);
 markCollection();
}
