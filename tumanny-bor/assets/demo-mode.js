/* Owner-only static preview. Never sends or stores contact data. */
(()=>{
  const catalog=structuredClone(window.REFERENCE_CATALOG);
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:catalog.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  catalog.object_today=today();catalog.booking_enabled=true;
  const api=globalThis.TB.api;
  api.catalog=async()=>structuredClone(catalog);
  api.now=()=>Date.now();
  api.availability=async(house,from,to)=>({nightly_minor:catalog.houses.find(h=>h.id===house).nightly_minor,occupied_nights:[]});
  api.quote=async stay=>{
    const h=catalog.houses.find(h=>h.id===stay.house_id),nights=Math.round((Date.parse(stay.check_out)-Date.parse(stay.check_in))/86400000),items=[],requests=[];
    if(!h||nights<1||stay.guests<1||stay.guests>h.max_guests)throw new TB.ApiError(422,{code:'INVALID_INPUT',message:'Проверьте даты и число гостей.'});
    items.push({kind:'night',label:h.name,quantity:nights,unit_minor:h.nightly_minor,amount_minor:nights*h.nightly_minor});
    if(stay.guests>h.base_guests)items.push({kind:'extra_guest',label:'Дополнительные гости',quantity:nights*(stay.guests-h.base_guests),unit_minor:h.extra_guest_minor,amount_minor:nights*(stay.guests-h.base_guests)*h.extra_guest_minor});
    for(const [code,count]of Object.entries(stay.extras||{})){
      if(!count)continue;const ex=h.extras.find(e=>e.code===code);if(!ex)continue;
      if(ex.unit==='request'){requests.push({kind:'request',label:ex.title,quantity:1,unit_minor:null,amount_minor:null});continue;}
      const quantity=ex.unit==='per_evening'?count:ex.unit==='per_guest_night'?stay.guests*nights:1;
      items.push({kind:'extra',label:ex.title+(ex.requires_confirmation?' — время подтверждает менеджер':''),quantity,unit_minor:ex.price_minor,amount_minor:quantity*ex.price_minor});
    }
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([stay,items])));
    return {items,requests,total_minor:items.reduce((s,i)=>s+i.amount_minor,0),catalog_version:catalog.catalog_version,quote_hash:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),currency:'RUB',min_nights:1};
  };
  api.createRequest=async()=>{throw new TB.ApiError(422,{code:'INVALID_INPUT',message:'В демонстрации заявки не отправляются.'});};
  api.requestResult=api.requestStatus=async()=>{throw new TB.ApiError(404,{code:'NOT_FOUND',message:'Это демонстрационный сайт.'});};
  document.addEventListener('submit',event=>{
    if(event.target.id!=='reqForm')return;
    event.preventDefault();event.stopImmediatePropagation();
    let notice=event.target.querySelector('[role="alert"]');
    if(!notice){notice=document.createElement('p');notice.setAttribute('role','alert');event.target.append(notice);}
    notice.textContent='Это демонстрация формы. Данные не отправляются. В рабочей версии заявка сохраняется в кабинете и поступает менеджеру в Telegram.';
  },true);
})();
