// ==UserScript==
// @name         Instagram Customizer
// @namespace    qwertz.instagram
// @version      1.1.0
// @description  Bağımsız tema paneli ve sohbet görünümü. Alt+Shift+I
// @match        https://www.instagram.com/*
// @match        https://instagram.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  const key = 'qwertz.theme.1';
  const palettes = {
    Midnight:['#10131e','#eceeff','#9474ff','#191e30','#303750','#6544ce'],
    AMOLED:['#000000','#ffffff','#36cfaf','#000000','#222222','#007665'],
    Dracula:['#282a36','#f8f8f2','#ff79c6','#21222c','#44475a','#903d87'],
    Nord:['#2e3440','#eceff4','#88c0d0','#242933','#434c5e','#476591'],
    Açık:['#f5f6fb','#181927','#5140c9','#e9ebf6','#ffffff','#5846ca']
  };
  const colors = ['bg','ink','accent','chat','left','right'];
  const palette = name => Object.fromEntries(colors.map((k,i)=>[k,palettes[name][i]]));
  const defaults = {enabled:true,dm:true,...palette('Midnight'),font:'Sistem',radius:12,bubble:18,size:14,image:''};
  const fonts = {Sistem:'system-ui',Arial:'Arial',Verdana:'Verdana','Segoe UI':'"Segoe UI"',Monospace:'monospace'};
  const ranges = {radius:[0,26],bubble:[0,32],size:[11,24]};
  function validate(x) {
    if (!x || typeof x!=='object') throw Error();
    const result = {};
    for (const k of Object.keys(defaults)) {
      const v=x[k];
      if (typeof v!==typeof defaults[k] ||
          (colors.includes(k) && !/^#[0-9a-f]{6}$/i.test(v)) ||
          (k==='font' && !Object.hasOwn(fonts,v)) ||
          (k==='image' && v!=='' && (v.length>1500000 || !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(v))) ||
          (ranges[k] && (!Number.isInteger(v)||v<ranges[k][0]||v>ranges[k][1]))) throw Error();
      result[k]=v;
    }
    return result;
  }
  let c;
  try { c=validate(JSON.parse(GM_getValue(key,'null'))); }
  catch { c={...defaults}; }

  const host=document.createElement('div');
  host.style.cssText='all:initial!important;position:fixed!important;right:16px!important;bottom:16px!important;z-index:2147483647!important';
  document.body.append(host);
  const root=host.attachShadow({mode:'closed'});
  const el=(tag,parent,txt='')=>{
    const n=document.createElement(tag);
    n.textContent=txt;
    parent.append(n);
    return n;
  };
  const style=el('style',document.head);
  const wallpaper=el('style',document.head);
  const rgb=h=>h.slice(1).match(/../g).map(s=>parseInt(s,16));
  function contrast(h){
    const [r,g,b]=rgb(h).map(n=>n/255<=0.04045?n/3294.6:((n/255+0.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b>.179?'#111111':'#ffffff';
  }
  function apply(){
    const {bg,ink,accent,font,radius,chat,left,right,size,bubble}=c;
    style.textContent=(c.enabled?`
      html:root,html:root body,html:root body :is(._aa4b,.__ig-dark-mode,.__ig-light-mode,main,nav,[role=dialog]){
        --ig-primary-background:${rgb(bg)}!important;
        --ig-secondary-background:${rgb(bg)}!important;
        --ig-elevated-background:${rgb(bg)}!important;
        --ig-primary-text:${rgb(ink)}!important;
        --ig-secondary-text:${rgb(ink).map((v,i)=>Math.round(v*.68+rgb(bg)[i]*.32))}!important;
        --ig-primary-button:${rgb(accent)}!important;
        --ig-link:${rgb(accent)}!important;
        --ig-stroke:${rgb(ink).map((v,i)=>Math.round(v*.18+rgb(bg)[i]*.82))}!important;
        --primary-text:${ink}!important;--primary-button-background:${accent}!important;
        --web-always-white:#fff;--surface-background:${bg}!important;
        --card-background:${bg}!important;--accent:${accent}!important;
      }
      html:root,html:root body,body :is(main,nav,[role=main],[role=navigation],[role=dialog]){
        background-color:${bg}!important;color:${ink}!important;
      }
      body :is(span,div,a,p,button,input,textarea,h1,h2,h3){font-family:${fonts[font]},sans-serif!important}
      body :is(button,input,textarea,[role=button]):not(:has(img,svg)){border-radius:${radius}px!important}
      body :is(a[role=link]:hover,nav a[aria-current=page]){color:${accent}!important}
      ::selection{background:${accent};color:${contrast(accent)}}
    `:'')+(c.enabled&&c.dm?`
      [data-qz-chat]{background-color:${chat}!important}
      [data-qz-msg],[data-qz-msg] :is(span,div,a){
        color:var(--qz-fg)!important;font-size:${size}px!important;line-height:1.36!important;
      }
      [data-qz-msg][data-qz-msg]{background:var(--qz-bg)!important;border-radius:${bubble}px!important}
      [data-qz-msg=left]{--qz-bg:${left};--qz-fg:${contrast(left)}}
      [data-qz-msg=right]{--qz-bg:${right};--qz-fg:${contrast(right)}}
    `:'');
    const img=c.enabled&&c.dm&&c.image?`[data-qz-chat]{background-image:url("${c.image}")!important;background-size:cover!important;background-position:center!important}`:'';
    if(wallpaper.textContent!==img) wallpaper.textContent=img;
    schedule();
  }

  // Mesaj metnini okumadan, kaydırma alanı ve balon konumuyla yönü belirle.
  let lastPath='',area=null,pending=false;
  function scan(){
    pending=false;
    syncProfileUI();
    if(lastPath!==location.pathname || !c.enabled || !c.dm || !area?.isConnected){
      document.querySelectorAll('[data-qz-chat],[data-qz-msg]').forEach(n=>{
        n.removeAttribute('data-qz-chat'); n.removeAttribute('data-qz-msg');
      });
      area=null;
      lastPath=location.pathname;
    }
    if(!c.enabled||!c.dm||!/^\/direct\/(?:t|inbox|requests)(?:\/|$)/.test(lastPath))return;
    if(!area){
      let input=document.querySelector('[contenteditable=true][role=textbox],main textarea,[contenteditable=true][data-lexical-editor]');
      if(!input)return;
      for(let p=input.parentElement;p&&p!==document.body&&!area;p=p.parentElement){
        for(const sibling of p.children){
          if(sibling.contains(input)) continue;
          const box=sibling.getBoundingClientRect();
          if(box.height<110||box.width<180)continue;
          const row=sibling.querySelector('[role=row],[role=gridcell],[dir=auto]');
          if(!row)continue;
          let scroll=row;
          while(scroll&&sibling.contains(scroll)){
            if(/auto|scroll/.test(getComputedStyle(scroll).overflowY)&&scroll.clientHeight>100){
              area=scroll;break;
            }
            scroll=scroll.parentElement;
          }
          area ||= sibling.querySelector('[role=log],[role=grid]') || sibling;
          break;
        }
      }
      if(!area)return;
      area.dataset.qzChat='';
    }
    const bounds=area.getBoundingClientRect(), updates=new Map();
    for(const label of area.querySelectorAll('div[dir=auto],span[dir=auto],div[dir=ltr]')){
      if(label.closest('[data-qz-msg],button,time,h1,h2,h3,[contenteditable=true]'))continue;
      for(let n=label;n&&n!==area;n=n.parentElement){
        if(n.matches('[role=row],[role=gridcell],article')||n.querySelector('video,canvas,audio,button,img:not([alt])'))break;
        const s=getComputedStyle(n);
        if(s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.backgroundImage==='none')continue;
        if(parseFloat(s.borderTopLeftRadius)<5 && parseFloat(s.borderTopRightRadius)<5 && parseFloat(s.borderBottomRightRadius)<5)continue;
        const b=n.getBoundingClientRect();
        if(b.width<12||b.width>bounds.width*.94||b.height<18)break;
        const delta=(b.left-bounds.left)-(bounds.right-b.right);
        if(Math.abs(delta)>12)updates.set(n,delta>0?'right':'left');
        break;
      }
    }
    for(const [n,side] of updates)n.dataset.qzMsg=side;
  }
  function schedule(){
    if(!pending){pending=true;requestAnimationFrame(scan);}
  }
  new MutationObserver(records=>{
    if(lastPath!==location.pathname || (c.enabled&&c.dm&&lastPath.startsWith('/direct/')&&
       (!area?.isConnected||records.some(r=>area.contains(r.target)))))schedule();
  }).observe(document.body,{childList:true,subtree:true});
  window.addEventListener('popstate',schedule);
  el('style',root,`
    *{box-sizing:border-box;font:14px "Segoe UI",sans-serif;color:#f3f2fb}
    [hidden]{display:none!important}
    button,select,input{cursor:pointer;accent-color:#a994ff}
    button,select{border:0;background:#292937;padding:9px 12px;border-radius:10px}
    button:hover,select:hover{background:#39374b}
    button:focus-visible,input:focus-visible{outline:2px solid #b79aff}
    #open{float:right;background:#b9a6ff;color:#18132b;font:bold 21px monospace;box-shadow:0 5px 24px #0005;width:46px;height:46px;border-radius:16px}
    aside{width:min(376px,calc(100vw - 32px));max-height:calc(100dvh - 96px);overflow:auto;
      scrollbar-width:thin;scrollbar-color:#48455a transparent;padding:19px;border:1px solid #403e52;
      border-radius:22px;background:#16161f;box-shadow:0 15px 60px #0007;margin-bottom:12px;color-scheme:dark}
    header,nav,label,footer,summary{display:flex;align-items:center;justify-content:space-between;gap:6px}
    header{font-size:19px;font-weight:650;letter-spacing:-.5px}
    nav{margin:16px 0;background:#0e0e15;padding:4px;border-radius:13px}
    nav button{flex:1;background:transparent;padding:9px 4px;color:#bbb9cd}
    button.active{background:#b9a6ff;color:#19132c;font-weight:600}
    label{min-height:44px;border-bottom:1px solid #ffffff0f}
    input[type=color]{background:none;border:0;width:42px;height:31px;padding:0}
    input::-webkit-color-swatch{border:1px solid #ffffff44;border-radius:6px}
    input[type=checkbox]{width:18px;height:18px}
    input[type=range]{width:110px;margin-left:auto}
    output{min-width:42px;text-align:right;color:#c6b5ff}
    footer,p{font-size:12px;color:#adaac4;line-height:1.55;margin:14px 0 0}
    section>button{margin:10px 6px 0 0}
    article{padding:14px;border-radius:14px;display:grid;gap:8px;margin-bottom:8px}
    article div{padding:7px 12px;width:fit-content;max-width:90%}
    article div+div{justify-self:end}
  `);
  function btn(parent,text,action){
    const b=el('button',parent,text);
    b.onclick=action;
    return b;
  }
  root.addEventListener('keydown',e=>e.stopPropagation());
  const panel=el('aside',root);
  panel.hidden=true;
  const launch=btn(root,'☷',toggle);
  launch.id='open';
  launch.hidden=true;
  launch.setAttribute('aria-expanded','false');
  launch.title='Instagram Customizer (Alt+Shift+I)';
  launch.setAttribute('aria-label',launch.title);
  // Profil sekmesi: yalnızca oturum açmış kullanıcının kendi profili.
  const reservedRoutes=new Set(['accounts','direct','explore','reels','reel','stories','p','tv','about','developer','legal','web','challenge','oauth','privacy','terms','settings','notifications','create']);
  function profileUsername(path){
    const match=path.match(/^\/([a-z0-9._]{1,30})(?:\/(?:reels|tagged|saved|guides|posts))?\/?$/i);
    const username=match?.[1].toLowerCase();
    return username&&!reservedRoutes.has(username)?username:null;
  }
  const profileLabel=/^(profile|profil|profile picture|profile photo|profil resmi|profil fotoğrafı)$/i;
  const editLabel=/^(edit profile|profili düzenle|profilini düzenle)$/i;
  function isOwnProfile(){
    const username=profileUsername(location.pathname);
    if(!username)return false;
    // Instagram'ın yan menüsündeki Profil bağlantısını bul.
    const path='/'+username;
    const links=document.querySelectorAll(`a[href="${path}/" i],a[href="${path}" i],a[href="https://www.instagram.com${path}/" i]`);
    for(const link of links){
      if(link.closest('main,[role=main],article,[role=dialog]'))continue;
      const labels=[link.textContent,link.getAttribute('aria-label'),link.title];
      for(const node of link.querySelectorAll('[aria-label],[title],img[alt]')){
        labels.push(node.getAttribute('aria-label'),node.getAttribute('title'),node.getAttribute('alt'));
      }
      if(labels.some(label=>profileLabel.test((label||'').trim())))return true;
    }
    // Dar menülerde veya farklı arayüzlerde, profil başlığındaki düzenleme seçeneğini kullan.
    for(const header of document.querySelectorAll('main header,[role=main] header')){
      const ownHeading=[...header.querySelectorAll('h1,h2,h3,[role=heading]')].some(n=>n.textContent.trim().toLowerCase()===username);
      if(!ownHeading)continue;
      if(header.querySelector('a[href="/accounts/edit/"],a[href="/accounts/edit"]'))return true;
      if([...header.querySelectorAll('a,button,[role=button]')].some(n=>editLabel.test(n.textContent.trim())||editLabel.test(n.getAttribute('aria-label')||'')))return true;
    }
    return false;
  }
  let profilePath='';
  function syncProfileUI(){
    const changed=profilePath!==location.pathname;
    profilePath=location.pathname;
    if(!changed&&!launch.hidden)return;
    const visible=isOwnProfile();
    launch.hidden=!visible;
    if(!visible){
      panel.hidden=true;
      launch.setAttribute('aria-expanded','false');
    }
  }
  function toggle(){
    syncProfileUI();
    if(launch.hidden)return;
    panel.hidden=!panel.hidden;
    launch.setAttribute('aria-expanded',String(!panel.hidden));
    if(panel.hidden)launch.focus();else close.focus();
  }
  const head=el('header',panel,'Qwertz  /  Customizer');
  const close=btn(head,'✕',toggle);
  close.title='Kapat';
  const nav=el('nav',panel);
  const pages=['Genel','Mesajlar','Yönetim'].map((name,i)=>{
    const page=el('section',panel);
    page.hidden=i!==0;
    btn(nav,name,()=>{
      pages.forEach((p,j)=>{p.hidden=i!==j;nav.children[j].classList.toggle('active',i===j);});
    }).classList.toggle('active',i===0);
    return page;
  });
  const [general,messages,manage]=pages;
  const status=el('footer',panel,'Otomatik kayıt açık  ·  Alt + Shift + I');
  status.setAttribute('role','status');
  const controls={};
  function field(page,title,k,type,options=[]){
    const label=el('label',page,title);
    const input=el(type==='select'?'select':'input',label);
    if(type==='select')options.forEach(t=>el('option',input,t));
    else input.type=type;
    if(type==='range'){
      [input.min,input.max]=ranges[k];
      el('output',label);
    }
    controls[k]=input;
    input.oninput=()=>{
      if(k==='preset'){
        if(input.value==='Özel')return;
        Object.assign(c,palette(input.value));
      }else c[k]=type==='checkbox'?input.checked:type==='range'?+input.value:input.value;
      render();
    };
  }
  field(general,'Temayı etkinleştir','enabled','checkbox');
  field(general,'Tema','preset','select',[...Object.keys(palettes),'Özel']);
  controls.preset.lastChild.disabled=true;
  field(general,'Arka plan','bg','color');
  field(general,'Metin','ink','color');
  field(general,'Vurgu','accent','color');
  field(general,'Yazı tipi','font','select',Object.keys(fonts));
  field(general,'Köşeler','radius','range');
  const preview=el('article',messages);
  const a=el('div',preview,'Bugün müsait misin?');
  const b=el('div',preview,'Evet, okuldan sonra!');
  field(messages,'Sohbet temasını kullan','dm','checkbox');
  field(messages,'Gelen mesaj','left','color');
  field(messages,'Giden mesaj','right','color');
  field(messages,'Sohbet zemini','chat','color');
  field(messages,'Balon köşeleri','bubble','range');
  field(messages,'Yazı boyutu','size','range');
  function picker(page,title,accept,limit,read){
    const file=el('input',page);
    file.type='file';file.hidden=true;file.accept=accept;
    btn(page,title,()=>file.click());
    file.onchange=async()=>{
      const f=file.files[0];file.value='';
      if(!f)return;
      if(f.size>limit){status.textContent='Dosya boyutu sınırı aşıldı.';return;}
      try{await read(f);render();}
      catch{status.textContent='Dosya geçersiz. Ayarlar değiştirilmedi.';}
    };
  }
  picker(messages,'Görsel seç','image/png,image/jpeg,image/webp',1000000,async f=>{
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(f);
    });
    const next=validate({...c,image:data});
    const image=new Image();image.src=data;await image.decode();
    c.image=next.image;
  });
  const clear=btn(messages,'Görseli kaldır',()=>{c.image='';render();});
  el('p',messages,'PNG, JPG veya WebP · En fazla 1 MB. Görsel tüm sohbetlerde kullanılır. Zemin rengini görmek için görseli kaldır.');
  el('p',manage,'Ayarlar bu tarayıcıda saklanır. JSON yedeğine seçtiğin arka plan görseli de eklenir.');
  btn(manage,'Dışa aktar',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(c,null,2)],{type:'application/json'}));
    const link=el('a',manage);link.href=url;link.download='qwertz-instagram.json';link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
  });
  picker(manage,'İçe aktar','.json',1600000,async f=>{c=validate(JSON.parse(await f.text()));});
  btn(manage,'Sıfırla',()=>{
    if(confirm('Tema ve mesaj ayarları sıfırlansın mı?')){c={...defaults};render();}
  });
  let timer;
  function save(){
    clearTimeout(timer);timer=null;
    try{GM_setValue(key,JSON.stringify(c));status.textContent='Kaydedildi  ·  Alt + Shift + I';}
    catch{status.textContent='Kayıt başarısız. Görseli kaldırıp tekrar dene.';}
  }
  function render(write=true){
    for(const [k,n] of Object.entries(controls)){
      if(k==='preset')n.value=Object.keys(palettes).find(name=>colors.every((v,i)=>palettes[name][i]===c[v]))||'Özel';
      else if(n.type==='checkbox')n.checked=c[k];
      else if(n.value!==String(c[k]))n.value=c[k];
      if(ranges[k])n.nextSibling.value=c[k]+' px';
    }
    clear.hidden=!c.image;
    preview.style.background=c.image?`${c.chat} url("${c.image}") center / cover`:c.chat;
    for(const [node,color] of [[a,c.left],[b,c.right]]){
      Object.assign(node.style,{background:color,color:contrast(color),borderRadius:c.bubble+'px',fontSize:c.size+'px',fontFamily:fonts[c.font]});
    }
    apply();
    if(write){
      clearTimeout(timer);status.textContent='Kaydediliyor…';timer=setTimeout(save,180);
    }
  }
  window.addEventListener('pagehide',()=>{if(timer)save();});
  window.addEventListener('keydown',e=>{
    if((e.altKey&&e.shiftKey&&e.code==='KeyI')||(!panel.hidden&&e.key==='Escape')){
      syncProfileUI();
      if(launch.hidden)return;
      e.preventDefault();e.stopPropagation();if(!e.repeat)toggle();
    }
  },true);
  render(false);
  syncProfileUI();
  // SPA geçişlerinde URL değişir fakat sayfa yeniden yüklenmez.
  // Mevcut MutationObserver'a ek olarak yalnızca gerektiğinde tekrar kontrol et.
  window.setInterval(()=>{
    if(profilePath!==location.pathname || (launch.hidden&&profileUsername(location.pathname)))syncProfileUI();
  },650);
})();

