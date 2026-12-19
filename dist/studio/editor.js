import {pageFields,pageURL,endpoint,imageURL} from '/content.js?v=1';
const $=id=>document.getElementById(id), frame=document.querySelector('iframe');
const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node};
let token='',current='',kind='text',saved,changes,model,busy=false,dirty=false;
const files=new Map();
const pages={index:'Home',bouquets:'Cupcake bouquets',weddings:'Weddings','celebration-cakes':'Celebration cakes',flavours:'Flavours',about:'My story','how-it-works':'How to order',contact:'Contact',enquiry:'Enquiry',blog:'Journal','choosing-your-palette':'Choosing colours','planning-your-celebration':'Planning your celebration','a-bouquet-with-a-difference':'A bouquet with a difference','thank-you':'Thank you',privacy:'Privacy'};
for(const [key,title] of Object.entries(pages))$('page').add(new Option(title,key));

async function request(action,body={}){
  const headers={Authorization:'Bearer '+token};
  headers['Content-Type']=action==='upload'?'image/jpeg':'application/json';
  const response=await fetch(endpoint+'?action='+action+'&page='+current,{method:'POST',headers,
    body:action==='upload'?await body.arrayBuffer():JSON.stringify(body),signal:AbortSignal.timeout(40000)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Unable to save. Check your connection.');
  return result;
}
function status(text,bad=false){$('status').textContent=text;$('status').classList.toggle('bad',bad)}
function controls(){
  $('publish').disabled=busy||!dirty;
  $('discard').disabled=busy||!dirty;
  $('undo').disabled=busy||dirty||!saved?.canUndo;
  $('page').disabled=busy;
  $('panel').inert=busy;
}
function release(key){
  if(files.has(key))URL.revokeObjectURL(files.get(key).url);
  files.delete(key);
}
function reset(){
  for(const key of files.keys())release(key);
  changes={...saved.fields};dirty=false;
  model.render(changes);list();controls();
}
function changed(){
  dirty=JSON.stringify(changes)!==JSON.stringify(saved.fields);
  model.render(changes);controls();status(dirty?'Unpublished changes':'No changes');
}
function set(key,value,original){
  if(value===original)delete changes[key];else changes[key]=value;
}
function preview(on){
  $('desk').classList.toggle('preview',on);
  $('toggle').textContent=on?'Edit':'Preview';
}
function focusField(field){
  const target=field.el;
  const slide=target.closest('.hero-frame');
  if(slide){
    for(const sibling of target.closest('.home-slideshow').querySelectorAll('.hero-frame')){
      sibling.classList.toggle('is-active',sibling.dataset.slide===slide.dataset.slide);
      sibling.classList.toggle('is-mobile-active',sibling===slide);
    }
  }
  const details=target.closest('details');if(details)details.open=true;
  target.scrollIntoView({block:'center',behavior:'instant'});
  target.animate([{outline:'3px solid #994563'},{outline:'3px solid transparent'}],1200);
}
function card(f){
  const item=el('article');item.className=f.kind;
  const heading=el('h2',f.kind==='text'?f.group:f.label);
  const restore=el('button','Restore original');restore.className='reset';
  const modified=()=>{
    const edited=Object.hasOwn(changes,f.key)||Object.hasOwn(changes,f.altKey);
    restore.hidden=!edited;item.classList.toggle('changed',edited);
  };
  modified();
  restore.onclick=()=>{release(f.key);delete changes[f.key];delete changes[f.altKey];changed();item.replaceWith(card(f))};
  const input=el(f.kind==='text'?'textarea':'input');
  if(f.kind==='photo'){
    item.append(heading);
    const img=el('img');img.src=f.el.src;img.alt=f.el.alt;
    const picker=el('input');picker.type='file';picker.accept='image/*';picker.hidden=true;
    const choose=el('button','Replace photo');
    choose.className='upload';choose.onclick=()=>picker.click();
    picker.onchange=async()=>{
      if(!picker.files.length)return;
      busy=true;controls();status('Preparing photo…');
      try{
        const file=picker.files[0];
        if(!file.type.startsWith('image/')||file.type==='image/svg+xml')throw Error();
        const bitmap=await createImageBitmap(file);
        const canvas=el('canvas'),scale=Math.min(1,2000/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
        const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        const jpeg=quality=>new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
        let blob=await jpeg(.9);if(blob?.size>3000000)blob=await jpeg(.72);
        if(!blob||blob.size>3000000)throw Error();
        release(f.key);
        const url=URL.createObjectURL(blob);
        files.set(f.key,{url,blob});changes[f.key]=url;img.src=url;
        changed();modified();focusField(f);
      }catch{status('Try a smaller JPEG, PNG or WebP photo.',true)}
      finally{busy=false;controls();picker.value=''}
    };
    item.append(img,choose,picker,el('small','Photo description'));
  }else if(f.kind==='price'){
    const row=el('div');row.className='row';
    const thumb=el('img');thumb.src=f.el.closest('.product').querySelector('img').src;thumb.loading='lazy';thumb.alt='';
    const body=el('div');body.append(el('small',(f.group||'Design').toUpperCase()+'  /  From £'),heading,input);
    row.append(thumb,body);item.append(row);
    input.placeholder='No price shown';input.type='number';input.step='0.01';input.min='0.01';input.max='99999.99';input.inputMode='decimal';
  }else{
    item.append(el('small',f.label),heading);
    input.rows=Math.min(10,Math.max(2,Math.ceil((changes[f.key]||f.original).length/35)));
  }
  const photo=f.kind==='photo',key=photo?f.altKey:f.key,original=photo?f.alt:f.original;
  input.setAttribute('aria-label',photo?'Photo description':f.label);
  input.value=changes[key]??original;input.maxLength=5000;
  input.oninput=()=>{set(key,input.value,original);changed();modified()};
  input.onfocus=()=>focusField(f);
  if(f.kind!=='price')item.append(input);
  item.append(restore);
  return item;
}
function list(){
  const container=$('list');container.replaceChildren();
  for(const btn of document.querySelectorAll('[data-kind]')){
    btn.hidden=!model.fields.some(f=>f.kind===btn.dataset.kind);
    btn.setAttribute('aria-pressed',btn.dataset.kind===kind);
  }
  const query=$('search').value.toLowerCase().trim();
  if(kind==='price')container.append(el('p','Enter each starting price in pounds. Bouquet ranges show their lowest price automatically.'));
  const matches=model.fields.filter(f=>f.kind===kind && [f.label,f.original,f.group,changes[f.key],f.alt].join(' ').toLowerCase().includes(query));
  if(!matches.length)container.append(el('p','No matches. Try another search.'));
  for(const f of matches)container.append(card(f));
  container.scrollTop=0;
}
async function load(page){
  busy=true;controls();status('Loading…');preview(false);
  try{
    const [content,source]=await Promise.all([fetch(pageURL(page),{cache:'no-store'}),fetch(page==='index'?'/':'/'+page,{cache:'no-store'})]);
    if(!content.ok||!source.ok)throw Error();
    const data=await content.json();
    const doc=new DOMParser().parseFromString(await source.text(),'text/html');
    if(doc.querySelector('main')?.dataset.page!==page)throw Error();
    doc.querySelectorAll('script,iframe,link:not([rel=stylesheet]),noscript').forEach(n=>n.remove());
    for(const attr of ['href','src','srcset']){
      for(const node of doc.querySelectorAll('['+attr+']')){
        if(attr==='srcset')node.setAttribute(attr,node.getAttribute(attr).replace(/(^|,\s*)assets\//g,'$1/assets/'));
        else if(node.getAttribute(attr).startsWith('assets/')||node.getAttribute(attr).startsWith('style.css'))node.setAttribute(attr,'/'+node.getAttribute(attr));
      }
    }
    const style=el('style','*{animation:none!important;transition:none!important} .portfolio-arrive, .product, .collection{opacity:1!important}');
    doc.head.append(style);
    await new Promise(resolve=>{frame.onload=resolve;frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML});
    const previewDoc=frame.contentDocument;
    current=page;saved=data;model=pageFields(previewDoc);
    previewDoc.addEventListener('click',event=>{
      event.preventDefault();
      const f=model.fields.find(f=>f.el===event.target||f.el.contains(event.target));
      if(!f||busy)return;
      kind=f.kind;$('search').value='';preview(false);list();
      const index=model.fields.filter(v=>v.kind===kind).indexOf(f);
      $('list').querySelectorAll('article')[index].scrollIntoView({block:'center'});
    });
    kind='text';$('search').value='';reset();status('Select a tab or tap content in the preview.');
  }catch{status('Could not load the page. Check your connection and retry.',true);$('page').value=current}
  finally{busy=false;controls()}
}
$('login').onsubmit=async event=>{
  event.preventDefault();token=$('password').value.trim();$('error').textContent='';
  try{await request('login');$('password').value='';$('login').hidden=true;$('desk').hidden=false;await load('index')}
  catch(error){token='';$('error').textContent=error.message}
};
$('search').oninput=list;
for(const btn of document.querySelectorAll('[data-kind]'))btn.onclick=()=>{kind=btn.dataset.kind;$('search').value='';list()};
const okLeave=()=>!dirty||confirm('Discard your unpublished changes?');
$('page').onchange=()=>{if(okLeave())load($('page').value);else $('page').value=current};
$('toggle').onclick=()=>preview(!$('desk').classList.contains('preview'));
$('discard').onclick=()=>{if(okLeave()){reset();status('Draft discarded.')}};
$('logout').onclick=()=>{if(okLeave()){dirty=false;token='';location.reload()}};
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
async function publish(action){
  const fields={...changes};
  if(action==='publish'){
    for(const [key,value] of Object.entries(fields)){
      if(!value.trim() || (key.startsWith('price-') && (!/^(?:0|[1-9]\d{0,4})(?:\.\d{1,2})?$/.test(value)||Number(value)<=0))){
        status('Check '+(model.fields.find(f=>f.key===key||f.altKey===key)?.label||'your fields')+'. Use a positive price and fill in blank text.',true);return;
      }
    }
  }
  if(!confirm((action==='undo'?'Restore the previous version of ':'Publish changes to ')+pages[current]+' on the live website?'))return;
  busy=true;controls();status('Saving…');
  try{
    for(const [key,file] of files){
      file.id ||= (await request('upload',file.blob)).id;
      fields[key]=file.id;
    }
    saved=await request(action,{fields,revision:saved.revision});
    reset();status('Published. Refresh the website to see your changes.');
  }catch(error){status(error.message,true)}
  finally{busy=false;controls()}
}
$('publish').onclick=()=>publish('publish');
$('undo').onclick=()=>publish('undo');
