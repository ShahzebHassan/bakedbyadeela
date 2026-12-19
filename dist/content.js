// Use the same fields in the public page and the studio preview.
export const endpoint='/api/content';
export const imageURL=id=>endpoint+'?action=image&id='+id;
export const pageURL=page=>endpoint+'?page='+encodeURIComponent(page);

function keyFor(source) {
  let n=2166136261;
  for(const c of source) n=Math.imul(n^c.charCodeAt(0),16777619);
  return (n>>>0).toString(36);
}

export function pageFields(doc) {
  const main=doc.querySelector('main[data-page]');
  const fields=[], keys=new Map(), groups=[];
  let heading='Introduction';
  function unique(prefix,source){
    const key=prefix+'-'+keyFor(source.replace(/^\/?assets\//,''));
    const num=keys.get(key)||0;
    keys.set(key,num+1);
    return num?key+'-'+num:key;
  }
  const walker=doc.createTreeWalker(main,5);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const el=node.nodeType===1?node:node.parentElement;
    if(el.closest('script,style,svg,form,button,.product-action,.bouquet-nav small,#feed-note,#filter-status,[hidden]'))continue;
    const card=el.closest('a.product');
    const title=card?.querySelector('.product-caption > span')?.textContent;
    const picture=card?.querySelector('img')?.getAttribute('src');
    if(node.nodeType===1){
      if(el.matches('h1,h2,h3')) heading=el.textContent.trim();
      if(el.tagName!=='IMG')continue;
      const src=el.getAttribute('src'),srcset=el.getAttribute('srcset'),alt=el.alt;
      const key=unique('photo',src);
      const field={key,kind:'photo',label:title||alt||heading,group:heading,el,original:'',src,
        altKey:key.replace('photo-','alt-'),alt,
        apply(id,changes){
          if(id){el.removeAttribute('srcset');el.setAttribute('src',id.startsWith('blob:')?id:imageURL(id))}
          else{el.setAttribute('src',src);if(srcset)el.setAttribute('srcset',srcset)}
          el.alt=changes[this.altKey]||alt;
        }};
      fields.push(field);
      continue;
    }
    const raw=node.nodeValue,original=raw.trim();
    if(!original || !/[\p{L}\d]/u.test(original))continue;
    const tier=el.closest('.bouquet-collection')?.id;
    if(tier==='luxury-bouquets' && el.matches('.collection-pricing'))continue;
    if(card && el.closest('.product-details') && /^From £[\d.]+$/.test(original)){
      fields.push({key:unique('price',picture),kind:'price',label:title,group:tier?.split('-')[0],el,
        original:original.slice(6),src:picture,apply(value){node.nodeValue='From £'+(Number.isInteger(+value)?value:Number(value).toFixed(2))}});
      continue;
    }
    const isName=card && el.matches('.product-caption > span:first-child');
    const label=isName?'Design name':el.closest('.product-details')?'Bouquet size':
      el.closest('h1,h2,h3,h4,summary')?'Heading':el.closest('a')?'Link text':'Text';
    const key=unique('text',(picture||'')+'|'+original);
    const href=isName?card.getAttribute('href'):null;
    fields.push({key,kind:'text',label,group:title||heading,el,original,src:picture,
      apply(value){
        node.nodeValue=raw.replace(original,()=>value);
        if(isName) card.setAttribute('href',href.replace(/([?&]design=)[^&]*/,(_,prefix)=>prefix+encodeURIComponent(value)));
      }});
  }
  // Keep prices optional for designs which have no listed price at launch.
  if(['weddings','celebration-cakes'].includes(main.dataset.page)){
    for(const card of main.querySelectorAll('a.product')){
      if(card.querySelector('.product-details'))continue;
      const image=card.querySelector('img'), label=card.querySelector('.product-caption > span')?.textContent;
      if(!image||!label)continue;
      const src=image.getAttribute('src'),box=doc.createElement('span'),amount=doc.createElement('span');
      box.className='product-details';box.append(amount);
      fields.push({key:unique('price',src),kind:'price',label,group:'Optional',el:card,original:'',src,
        apply(value){
          if(!value){box.remove();return}
          amount.textContent='From £'+(Number.isInteger(+value)?value:Number(value).toFixed(2));
          if(!box.isConnected)card.append(box);
        }});
    }
  }
  for(const section of main.querySelectorAll('.bouquet-collection')){
    const prices=fields.filter(f=>f.kind==='price' && section.contains(f.el));
    if(!prices.length)continue;
    groups.push({section,prices,nav:main.querySelector('a[href="#'+section.id+'"] small')});
  }
  function render(changes) {
    for(const f of fields)f.apply(changes[f.key]??f.original,changes);
    for(const {section,prices,nav} of groups){
      const amounts=prices.map(f=>Number(changes[f.key]||f.original));
      const lowest=Math.min(...amounts);
      const min=Number.isInteger(lowest)?String(lowest):lowest.toFixed(2);
      if(nav)nav.textContent='From £'+min;
      if(section.id==='luxury-bouquets'){
        const note=section.querySelector('.collection-pricing');
        note.textContent=amounts.every(v=>v===lowest)?'Both Luxury designs start from £'+min+'.':'Starting prices are shown for each design.';
        const desc=section.querySelector('.bouquet-availability');
        if(desc && !fields.some(f=>f.el===desc && changes[f.key])){
          const names=[...section.querySelectorAll('.product-caption > span:first-child')].map(e=>e.textContent);
          desc.textContent='Our Luxury cupcake bouquets are available in two designs: '+names.join(' and ')+(amounts.every(v=>v===lowest)?', both from £'+min:'')+'.';
        }
      }
    }
  }
  return {fields,render};
}

const page=document.querySelector('main[data-page]')?.dataset.page;
if(page && location.protocol!=='file:'){
  fetch(pageURL(page),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
    if(data && Object.keys(data.fields).length) pageFields(document).render(data.fields);
  }).catch(()=>{/* The static page remains usable when offline. */});
}
