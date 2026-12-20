/* Existing photographic layout; all bookable data and deadlines come from the API. */
(() => {
  'use strict';
  const {api,Attempt}=TB, attempt=new Attempt();
  const $=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rub=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
  const date=k=>new Date(k+'T00:00:00Z');
  const key=d=>d.toISOString().slice(0,10);
  const add=(k,n)=>key(new Date(+date(k)+n*86400000));
  const days=(a,b)=>Math.round((+date(b)-+date(a))/86400000);
  const month=(k,offset=0)=>{const d=date(k);return key(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+offset,1)));};
  const fmt=k=>date(k).toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'short',weekday:'short'}).replace('.','');
  const labelDate=k=>date(k).toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'long'});
  const S={catalog:null,house:null,start:null,end:null,guests:2,extras:{},offset:0,step:'calc',q:null,proposed:null,quoteLoading:false,
    error:'',availability:new Map(),availabilityLoading:false,availabilityError:false,booking:null,original:null,statusError:'',
    contact:{name:'',phone:'',via:'Звонок',note:''}};
  let quoteSequence=0,availabilitySequence=0,catalogSequence=0,statusSequence=0;
  let quoteController,availabilityController,catalogController,refreshing=false,zeroChecked=null;
  const house=()=>S.catalog?.houses.find(h=>h.id===S.house);
  const locked=()=>attempt.unknown||attempt.busy;
  const today=()=>S.catalog.object_today;
  const maxOffset=()=>Math.max(0,(date(add(today(),S.catalog.limits.horizon_days)).getUTCFullYear()-date(today()).getUTCFullYear())*12+date(add(today(),S.catalog.limits.horizon_days)).getUTCMonth()-date(today()).getUTCMonth());
  const snapshot=()=>S.availability.get(S.house);
  function night(k){const a=snapshot();return !S.availabilityLoading&&!S.availabilityError&&a&&a.ranges.some(([from,to])=>k>=from&&k<to)?a:null;}
  function rangeFree(a,b){for(let k=a;k<b;k=add(k,1)){const n=night(k);if(!n||n.busy.has(k))return false;}return true;}
  const canSubmit=()=>S.q&&!S.proposed&&!S.quoteLoading&&S.start&&S.end&&rangeFree(S.start,S.end)&&S.catalog.booking_enabled&&!locked();
  function stay(){return {house_id:S.house,check_in:S.start,check_out:S.end,guests:S.guests,extras:{...S.extras}};}
  function capture(){
    if(!$('reqForm'))return;
    for(const [id,field] of [['fName','name'],['fPhone','phone'],['fNote','note']])S.contact[field]=$(id).value;
    S.contact.via=document.querySelector('input[name="via"]:checked')?.value||'Звонок';
  }
  function remembered(root){
    const a=document.activeElement;if(!a||!root.contains(a))return null;
    const selector=a.id?'#'+CSS.escape(a.id):a.name==='via'?`input[name="via"][value="${CSS.escape(a.value)}"]`:a.dataset.day?`[data-day="${a.dataset.day}"]`:a.dataset.house?`[data-house="${a.dataset.house}"]`:a.dataset.step?`[data-step="${a.dataset.step}"][data-d="${a.dataset.d}"]`:null;
    return {selector,start:a.selectionStart,end:a.selectionEnd};
  }
  function restore(root,f){if(!f?.selector)return;const a=root.querySelector(f.selector);if(a&&!a.disabled){a.focus({preventScroll:true});if(typeof f.start==='number')a.setSelectionRange(f.start,f.end);}}
  function focusPanel(){const h=$('panel').querySelector('h3');if(h){h.tabIndex=-1;h.focus({preventScroll:true});$('panel').scrollIntoView({block:'start'});}}
  function focusCalendar(){const a=$('months').querySelector(S.start?`[data-day="${S.start}"]`:'.day:not([disabled]):not(.is-busy)');a?.focus({preventScroll:true});a?.scrollIntoView({block:'center'});}
  function safeImage(value){return typeof value==='string'&&/^img\/(hero|interior|shalash|barn|prichal|lake|banya|chan|winter)\.jpg$/.test(value)?value:'img/interior.jpg';}
  const extraNote=ex=>ex.unit==='request'?'По согласованию · без цены в итоге':rub(ex.price_minor)+({per_evening:' за вечер',per_stay:' за проживание',per_guest_night:' за гостя за ночь'}[ex.unit]||'')+(ex.requires_confirmation?' · время подтверждает менеджер':'');
  function renderCatalog(){
    const hs=S.catalog.houses,h=house(),n=hs.length;
    $('heroCount').textContent=n+' '+(n===1?'дом':n>=2&&n<=4?'дома':'домов');$('houseCount').textContent='Дома · '+n;
    $('catalogNotice').textContent=!S.catalog.booking_enabled?'Приём новых заявок временно недоступен.':n?'':'В каталоге пока нет доступных домов.';
    $('houseList').innerHTML=hs.map((h,i)=>`<article class="house${i%2?' flip':''}"><div class="ph"><img src="${safeImage(h.content.images?.[0])}" alt="${esc(h.name)} — демонстрационная фотография" loading="lazy"></div><div class="body"><div><p class="house-index">Дом ${String(i+1).padStart(2,'0')}</p><h3>«${esc(h.name)}»</h3><p class="kind">До ${h.max_guests} гостей</p></div><p>${esc(h.content.description||'Описание дома ещё не добавлено.')}</p><dl class="specs"><div><dt>В цене</dt><dd>${h.base_guests} гостей</dd></div><div><dt>Заезд</dt><dd>${esc(h.check_in_time.slice(0,5))}</dd></div><div><dt>Выезд</dt><dd>${esc(h.check_out_time.slice(0,5))}</dd></div></dl><ul>${(h.content.amenities||[]).map(v=>`<li>${esc(v)}</li>`).join('')}</ul><div class="foot"><div><div class="price num">от ${rub(h.nightly_minor)} <small>за ночь</small></div><div class="weekend">Свободные даты — в календаре</div></div><button class="btn btn-line" data-pick="${h.id}">Выбрать даты</button></div></div></article>`).join('');
    $('houseList').querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{selectHouse(+b.dataset.pick);$('booking').scrollIntoView();});
    $('ctaPrice').textContent=n?'от '+rub(Math.min(...hs.map(h=>h.nightly_minor))):'—';
    $('aHouse').innerHTML=hs.map(h=>`<option value="${h.id}" ${h.id===S.house?'selected':''}>«${esc(h.name)}», до ${h.max_guests} гостей</option>`).join('');
    $('aGuests').innerHTML=h?Array.from({length:h.max_guests},(_,i)=>`<option value="${i+1}" ${i+1===S.guests?'selected':''}>${i+1}</option>`).join(''):'';
    $('aPrice').textContent=h?rub(h.nightly_minor):'—';
    $('aHouse').disabled=$('aGuests').disabled=locked()||!h;
    const f=remembered($('houseTabs'));
    $('houseTabs').innerHTML=hs.map(h=>`<button class="tab" data-house="${h.id}" aria-pressed="${h.id===S.house}" ${locked()?'disabled':''}>«${esc(h.name)}»<small>до ${h.max_guests}</small></button>`).join('');
    $('houseTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>selectHouse(+b.dataset.house));restore($('houseTabs'),f);
    for(const [id,code] of [['banyaPrice','banya'],['chanPrice','chan'],['petPrice','pet']]){const ex=h?.extras.find(e=>e.code===code);$(id).textContent=ex?extraNote(ex):(code==='pet'?'Возможность проживания с питомцем уточните у менеджера до бронирования.':'');}
    if($('introCheckIn')){
      $('introCheckIn').textContent=h?'с '+h.check_in_time.slice(0,5):'По условиям дома';
      $('introCheckOut').textContent=h?'до '+h.check_out_time.slice(0,5):'По условиям дома';
      $('introGuests').textContent=h?'до '+h.max_guests+' гостей':'По выбранному дому';
      let serviceCount=0;
      for(const code of ['banya','chan']){const ex=h?.extras.find(e=>e.code===code);const figure=document.querySelector('[data-experience="'+code+'"]');if(figure)figure.hidden=!ex;if(ex){serviceCount++;$(code+'Title').textContent=ex.title;}}
      $('experience').hidden=serviceCount===0;document.querySelectorAll('a[href="#experience"]').forEach(a=>a.hidden=serviceCount===0);
    }
    const p=S.catalog.policy;
    $('workingHours').textContent=`Часы связи (${p.timezone==='Asia/Yekaterinburg'?'Екатеринбург':p.timezone}): `+Object.entries(p.weekly_hours).map(([d,r])=>`${['','пн','вт','ср','чт','пт','сб','вс'][d]||d} ${r.map(v=>v.join('–')).join(', ')||'выходной'}`).join('; ');
    $('barFree').textContent='Свободные даты — в календаре';
  }
  function renderCalendar(){
    if(!S.catalog||!house()){$('months').textContent='Нет доступного каталога.';return;}
    const root=$('months'),f=remembered(root),base=month(today(),S.offset),h=house();
    root.innerHTML=[base,month(base,1)].map(first=>{
      const start=date(first),shift=(start.getUTCDay()+6)%7,end=month(first,1);let cells='<span></span>'.repeat(shift);
      for(let k=first;k<end;k=add(k,1)){
        const a=night(k),past=k<today(),beyond=k>add(today(),S.catalog.limits.horizon_days),busy=a?.busy.has(k),unknown=!a;
        const checkout=S.start&&k>S.start&&rangeFree(S.start,k);
        const disabled=past||beyond||unknown||locked()||(busy&&!checkout);
        const cls=['day',busy?'is-busy':'',k===today()?'is-today':'',k===S.start?'is-start':'',k===S.end?'is-end':'',S.start&&S.end&&k>S.start&&k<S.end?'in-range':''].join(' ');
        const price=a?.price??h.nightly_minor;
        cells+=`<button class="${cls}" data-day="${k}" ${disabled?'disabled':''} aria-label="${esc(labelDate(k))}, ${unknown?'доступность не проверена':busy?'занято':'свободно, '+rub(price)}"><span class="d">${date(k).getUTCDate()}</span><span class="p">${unknown?'—':(price/100000).toLocaleString('ru-RU',{maximumFractionDigits:1})+'к'}</span></button>`;
      }
      return `<div class="month"><h4>${start.toLocaleDateString('ru-RU',{timeZone:'UTC',month:'long',year:'numeric'})}</h4><div class="wd">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w=>`<span>${w}</span>`).join('')}</div><div class="days">${cells}</div></div>`;
    }).join('');
    root.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>onDay(b.dataset.day));
    $('prevM').disabled=locked()||S.offset<=0;$('nextM').disabled=locked()||S.offset>=maxOffset();
    $('hint').textContent=S.availabilityError?'Не удалось обновить доступность. Даты не подтверждены. Повторите проверку.':S.availabilityLoading?'Проверяем свободные даты…':S.start&&S.end?'Даты выбраны. Решение о резерве — после отправки заявки.':'Выберите день заезда, затем день выезда.';
    restore(root,f);
  }
  function stepper(code,value,min,max){return `<div class="stepper" role="group" aria-label="${esc(code==='guests'?'Гостей':house().extras.find(e=>e.code===code)?.title)}"><button type="button" data-step="${esc(code)}" data-d="-1" aria-label="Меньше" ${value<=min||locked()?'disabled':''}>−</button><output class="num">${value}</output><button type="button" data-step="${esc(code)}" data-d="1" aria-label="Больше" ${value>=max||locked()?'disabled':''}>+</button></div>`;}
  const datesBox=()=>`<div class="dates"><div><small>Заезд</small><b>${S.start?fmt(S.start):'—'}</b></div><div><small>Выезд</small><b>${S.end?fmt(S.end):'—'}</b></div></div>`;
  function receipt(q){return `<div class="receipt">${q.items.map(i=>`<div class="row"><span>${esc(i.kind==='extra_guest'?'Дополнительные гости':i.label)}${i.service_date?' · '+fmt(i.service_date):''} × ${i.quantity}</span><span class="num">${rub(i.amount_minor)}</span></div>`).join('')}${q.requests.map(i=>`<div class="row"><span>${esc(i.label)}</span><span>По согласованию</span></div>`).join('')}<div class="row total"><span>Итого</span><b class="num" data-total="${q.total_minor}">${rub(q.total_minor)}</b></div></div>`;}
  function deadline(value){return value?new Date(value).toLocaleString('ru-RU',{timeZone:S.catalog?.timezone||'Asia/Yekaterinburg',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+' ('+(S.catalog?.timezone||'Asia/Yekaterinburg')+')':'—';}
  const statuses={held:'Резерв на время связи',awaiting_payment:'Ожидаем оплату по договорённости',confirmed:'Бронь подтверждена',expired:'Срок резерва истёк',cancelled:'Заявка отменена',blocked:'Даты закрыты'};
  function renderPanel(){
    capture();const root=$('panel'),f=remembered(root),h=house();
    if(S.booking){
      const b=S.booking;
      root.innerHTML=`<div class="success"><h3>Заявка ${esc(b.display_number ? '№'+b.display_number : b.public_number)}</h3><p data-status="${esc(b.status)}">${esc(statuses[b.status]||b.status)}</p><p>${esc(fmt(b.check_in))} — ${esc(fmt(b.check_out))}</p><p>Итого: ${rub(b.total_minor)}</p><p>Срок резерва: ${esc(deadline(b.expires_at))}</p><p>Связь: ${esc(deadline(b.contact_at))}</p><p class="small" id="countdown"></p>${S.original?`<p class="small">Первоначальный результат: ${esc(statuses[S.original.status]||S.original.status)}, версия ${S.original.version}. Сейчас: ${esc(statuses[b.status]||b.status)}, версия ${b.version}.</p>`:''}<p class="hint" role="status">${esc(S.statusError)}</p><button type="button" class="btn btn-line" id="checkStatus">Обновить статус</button><button type="button" class="btn btn-ink" id="again">Посчитать другие даты</button><p class="small">Локальная тестовая заявка. Оплата на сайте не принимается.</p></div>`;
      $('checkStatus').onclick=refresh;$('again').onclick=()=>{attempt.clear();S.booking=S.original=null;S.step='calc';S.start=S.end=null;S.extras={};S.contact={name:'',phone:'',via:'Звонок',note:''};S.error='';renderAll();focusCalendar();};tick();restore(root,f);return;
    }
    if(locked()){
      root.innerHTML=`<h3>Проверяем результат заявки</h3><p role="status">${attempt.busy?'Ожидаем ответ сервера…':'Результат пока неизвестен. Это не подтверждение брони. Новую заявку создавать нельзя: первоначальный запрос ещё может завершиться.'}</p><p class="hint">${esc(S.error)}</p><button class="btn btn-ink" id="recover" ${attempt.busy?'disabled':''}>Проверить результат</button>${attempt.payload?`<button class="btn btn-line" id="retry" ${attempt.busy?'disabled':''}>Повторить ту же заявку</button>`:''}<p class="small">Контакты остаются в памяти этой страницы. После перезагрузки они не сохраняются; проверка идёт по ключу предыдущей попытки.</p>`;
      $('recover').onclick=recover;if($('retry'))$('retry').onclick=retry;restore(root,f);return;
    }
    if(!h){root.innerHTML='<h3>Ваша поездка</h3><p>В каталоге пока нет домов. Приём заявок недоступен.</p><button class="btn btn-line" id="reloadCatalog">Обновить каталог</button>';$('reloadCatalog').onclick=refresh;return;}
    const info=`<p class="small">Даты закрепляются за вами на ${S.catalog.policy.hold_work_minutes} рабочих минут. Вне часов работы срок переносится на следующий рабочий период. Точный срок появится после отправки заявки. Подтверждение и оплату согласует менеджер.</p>`;
    const conflict=S.proposed?`<p class="hint" role="alert">Расчёт изменился. Примите актуальную стоимость.</p>${receipt(S.proposed)}<button type="button" class="btn btn-line" id="acceptQuote">Принять новую стоимость</button>`:'';
    const notice=`${conflict}<p class="hint" id="formErr" role="alert">${esc(S.error)}</p>${S.quoteLoading?'<p class="small">Обновляем расчёт…</p>':''}${!S.catalog.booking_enabled?'<p class="hint">Приём заявок отключён.</p>':''}`;
    if(S.step==='form'){
      root.innerHTML=`<h3>Заявка на бронь</h3>${datesBox()}<p class="small">«${esc(h.name)}», гостей: ${S.guests}${S.q?', итого '+rub(S.q.total_minor):''}</p>${info}<form class="form" id="reqForm" novalidate><div class="field"><label for="fName">Как к вам обращаться</label><input id="fName" autocomplete="name" maxlength="120" required></div><div class="field"><label for="fPhone">Телефон</label><input id="fPhone" type="tel" autocomplete="tel" required></div><fieldset class="field"><legend>Куда ответить</legend><div class="radios">${['Звонок','MAX','Telegram','WhatsApp'].map(v=>`<label><input type="radio" name="via" value="${v}" ${S.contact.via===v?'checked':''}><span>${v}</span></label>`).join('')}</div></fieldset><div class="field"><label for="fNote">Пожелания</label><textarea id="fNote" rows="2" maxlength="2000"></textarea></div>${notice}<button class="btn btn-ink" type="submit" ${!canSubmit()?'disabled':''}>Отправить заявку</button><button class="btn btn-line" type="button" id="backBtn">Изменить даты</button><button class="btn btn-line" type="button" id="refreshDates">Обновить доступность</button></form>`;
      for(const [id,field] of [['fName','name'],['fPhone','phone'],['fNote','note']])$(id).value=S.contact[field];
      $('reqForm').onsubmit=submit;$('backBtn').onclick=()=>{capture();S.step='calc';renderPanel();focusCalendar();};$('refreshDates').onclick=refresh;
    }else{
      const count=S.start&&S.end?days(S.start,S.end):1;
      root.innerHTML=`<h3>Ваша поездка</h3>${datesBox()}<div class="row"><span>Гостей<br><span class="small">в цене ${h.base_guests}, максимум ${h.max_guests}</span></span>${stepper('guests',S.guests,1,h.max_guests)}</div><div class="extras">${h.extras.map(ex=>ex.unit==='per_evening'?`<div class="extra"><span>${esc(ex.title)}<small>${esc(extraNote(ex))}</small></span>${stepper(ex.code,S.extras[ex.code]||0,0,count)}</div>`:`<div class="extra"><label for="x-${esc(ex.code)}"><input type="checkbox" id="x-${esc(ex.code)}" data-toggle="${esc(ex.code)}" ${S.extras[ex.code]?'checked':''}><span>${esc(ex.title)}<small>${esc(extraNote(ex))}</small></span></label></div>`).join('')}</div>${S.q?receipt(S.q):'<p class="small">Выберите даты в календаре, и здесь появится стоимость.</p>'}${notice}<button class="btn btn-ink" id="toForm" ${!canSubmit()?'disabled':''}>Оставить заявку</button><button class="btn btn-line" id="refreshDates">Обновить доступность</button>${info}`;
      root.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{const c=b.dataset.step,d=+b.dataset.d;if(c==='guests')S.guests+=d;else S.extras[c]=(S.extras[c]||0)+d;changeStay();});
      root.querySelectorAll('[data-toggle]').forEach(b=>b.onchange=()=>{S.extras[b.dataset.toggle]=b.checked?1:0;changeStay();});
      $('toForm').onclick=()=>{if(canSubmit()){S.step='form';renderPanel();focusPanel();}};$('refreshDates').onclick=refresh;
    }
    if($('acceptQuote'))$('acceptQuote').onclick=()=>{S.q=S.proposed;S.proposed=null;S.error='';renderPanel();};
    restore(root,f);
  }
  function renderAll(){if(S.catalog){renderCatalog();renderCalendar();}renderPanel();}
  function changeStay(){
    if(locked())return;S.error='';S.proposed=null;
    const count=S.start&&S.end?days(S.start,S.end):1;
    for(const ex of house().extras){if(ex.unit==='per_evening')S.extras[ex.code]=Math.min(S.extras[ex.code]||0,count);}
    requestQuote();renderCatalog();renderCalendar();
  }
  function onDay(k){
    if(locked())return;
    if(!S.start||S.end||k<=S.start){S.start=k;S.end=null;}
    else if(rangeFree(S.start,k)){S.end=k;}
    else{S.error='В выбранном интервале есть занятые или непроверенные ночи.';renderPanel();return;}
    S.step='calc';changeStay();
  }
  function selectHouse(id){
    if(locked()||!S.catalog.houses.some(h=>h.id===id))return;
    capture();S.house=id;S.start=S.end=null;S.extras={};S.guests=Math.min(S.guests,house().max_guests);S.step='calc';changeStay();loadAvailability();
  }
  async function requestQuote(requireAcceptance=false){
    const sequence=++quoteSequence;quoteController?.abort();quoteController=new AbortController();
    const old=S.q;S.q=null;S.quoteLoading=!!(S.start&&S.end);
    renderPanel();if(!S.quoteLoading)return;
    const input=stay();
    try{const q=await api.quote(input,quoteController.signal);if(sequence!==quoteSequence)return;
      if(requireAcceptance&&old&&q.quote_hash!==old.quote_hash){S.proposed=q;S.q=old;}else S.q=q;
    }catch(e){if(sequence!==quoteSequence)return;S.error='Не удалось обновить расчёт. Повторите проверку.';}
    finally{if(sequence===quoteSequence){S.quoteLoading=false;renderPanel();}}
  }
  async function loadAvailability(){
    if(!house())return;const sequence=++availabilitySequence;availabilityController?.abort();availabilityController=new AbortController();
    const id=S.house,from=month(today(),S.offset),to=month(from,2),requested=[[from,to]];
    // Mobile shows one month. Retain fresh coverage of a selected start in the previous
    // month, without assuming a cached night is still free or spanning an unbounded gap.
    if(S.start&&S.start<from)requested.push([S.start,[from,S.end||add(S.start,S.catalog.limits.max_nights)].sort()[0]]);
    if(S.end&&S.end>to)requested.push([to,S.end]);
    const ranges=[];
    for(const [a,b] of requested.filter(([a,b])=>a<b).sort((a,b)=>a[0].localeCompare(b[0]))){const previous=ranges.at(-1);if(previous&&a<=previous[1])previous[1]=previous[1]>b?previous[1]:b;else ranges.push([a,b]);}
    S.availabilityLoading=true;S.availabilityError=false;renderCalendar();renderPanel();
    try{
      const busy=new Set();let price;
      for(const [a,b] of ranges){for(let cursor=a;cursor<b;){const end=[add(cursor,62),b].sort()[0],value=await api.availability(id,cursor,end,availabilityController.signal);if(sequence!==availabilitySequence)return;value.occupied_nights.forEach(k=>busy.add(k));price=value.nightly_minor;cursor=end;}}
      if(sequence!==availabilitySequence)return;
      S.availability.set(id,{ranges,busy,price});
    }catch(e){if(sequence===availabilitySequence)S.availabilityError=true;}
    finally{if(sequence===availabilitySequence){S.availabilityLoading=false;renderCalendar();renderPanel();}}
  }
  function result(data){
    ++statusSequence;S.booking=data.booking;S.original=data.original||null;S.statusError='';S.error='';S.step='done';zeroChecked=null;renderAll();focusPanel();
  }
  function failure(e){
    if(attempt.unknown)S.error='Не удалось получить достоверный результат. Проверьте его или повторите ту же заявку.';
    else if(e.code==='QUOTE_CHANGED'&&e.details?.quote){S.proposed=e.details.quote;S.error='';}
    else S.error=({DATES_UNAVAILABLE:'Выбранные даты уже заняты. Контакты сохранены: измените даты.',BOOKING_DISABLED:'Приём заявок отключён.',RATE_LIMITED:'Слишком много запросов. Повторите позже.',INVALID_INPUT:'Проверьте введённые данные.'})[e.code]||'Заявка не принята. Контакты сохранены. Повторите проверку.';
    renderAll();if(!attempt.unknown)loadAvailability();
  }
  async function submit(event){
    event.preventDefault();capture();if(!canSubmit())return;
    const name=S.contact.name.trim(),raw=S.contact.phone.trim(),digits=raw.replace(/\D/g,'');
    const phone=/^\+?[\d\s()-]+$/.test(raw)&&(digits.length===10&&!raw.startsWith('+')?'+7'+digits:digits.length===11&&/^[78]/.test(digits)&&(!raw.startsWith('+')||digits[0]==='7')?'+7'+digits.slice(1):null);
    if(!name||!phone){S.error='Укажите имя и российский номер телефона.';renderPanel();const field=$(!name?'fName':'fPhone');field.setAttribute('aria-invalid','true');field.focus();return;}
    const payload={...stay(),contact:{...S.contact,name,phone},accepted_quote_hash:S.q.quote_hash,catalog_version:S.q.catalog_version,website:''};
    try{const pending=attempt.send(payload);renderAll();result(await pending);}catch(e){failure(e);}
  }
  async function recover(){try{const pending=attempt.recover();renderPanel();result(await pending);}catch(e){failure(e);}}
  async function retry(){try{const pending=attempt.retry();renderPanel();result(await pending);}catch(e){failure(e);}}
  async function loadCatalog(){
    const seq=++catalogSequence;catalogController?.abort();catalogController=new AbortController();
    const c=await api.catalog(catalogController.signal);if(seq!==catalogSequence)return false;
    const old=S.catalog;S.catalog=c;
    if(!house()){S.house=c.houses[0]?.id||null;S.start=S.end=null;S.extras={};S.q=null;}
    if(house())S.guests=Math.min(S.guests,house().max_guests);
    if(old&&old.object_today!==c.object_today){S.offset=0;if(S.start&&S.start<c.object_today){S.start=S.end=null;S.q=null;}}
    renderCatalog();return !!(old&&old.catalog_version!==c.catalog_version);
  }
  async function refreshStatus(){
    if(!attempt.token||!S.booking)return;const seq=++statusSequence,token=attempt.token,number=S.booking.public_number;
    const current=()=>seq===statusSequence&&attempt.token===token&&S.booking?.public_number===number;
    try{const b=await api.requestStatus(token);if(!current())return;if(b.version>=S.booking.version)S.booking=b;S.statusError='';}
    catch{if(current())S.statusError='Не удалось обновить статус. Последнее состояние может быть устаревшим.';}
    if(current())renderPanel();
  }
  async function refresh(){
    if(refreshing||document.hidden)return;refreshing=true;
    try{
      if(attempt.unknown&&!attempt.busy)await recover();
      await refreshStatus();
      const changed=await loadCatalog();
      if(!locked()&&!S.booking&&(changed||(!S.q&&S.start&&S.end)))await requestQuote(changed);
      await loadAvailability();
    }catch{S.availabilityError=true;$('catalogNotice').textContent='Не удалось обновить каталог. Проверьте соединение.';renderCalendar();renderPanel();}
    finally{refreshing=false;}
  }
  function tick(){
    const b=S.booking,out=$('countdown');if(!b||!out)return;
    if(!['held','awaiting_payment'].includes(b.status)){out.textContent='';return;}
    const remaining=Math.max(0,Date.parse(b.expires_at)-(api.now()??Date.parse(b.expires_at)));
    out.textContent=remaining>0?'Резерв действует ещё: '+Math.ceil(remaining/60000)+' мин.':'Проверяем актуальность резерва…';
    const stamp=b.public_number+':'+b.version;
    if(!remaining&&zeroChecked!==stamp){zeroChecked=stamp;refreshStatus();loadAvailability();}
  }
  $('aHouse').onchange=e=>selectHouse(+e.target.value);
  $('aGuests').onchange=e=>{if(!locked()&&house()){S.guests=+e.target.value;changeStay();}};
  $('availForm').onsubmit=e=>{e.preventDefault();$('booking').scrollIntoView();};
  for(const [id,d] of [['prevM',-1],['nextM',1]])$(id).onclick=()=>{if(locked()||!S.catalog)return;S.offset=Math.max(0,Math.min(maxOffset(),S.offset+d));loadAvailability();};
  $('copyPhone').onclick=()=>navigator.clipboard?.writeText($('phone').textContent).catch(()=>{});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});window.addEventListener('focus',refresh);
  setInterval(()=>{if(!document.hidden)refresh();},30000);setInterval(tick,1000);
  if('IntersectionObserver' in window){
    const bar=$('bar'),cta=$('mobileCta');
    new IntersectionObserver(es=>es.forEach(en=>{bar.classList.toggle('show',!en.isIntersecting);bar.setAttribute('aria-hidden',en.isIntersecting);bar.querySelectorAll('a').forEach(a=>a.tabIndex=en.isIntersecting?-1:0);})).observe(document.querySelector('.hero'));
    new IntersectionObserver(es=>es.forEach(en=>cta.classList.toggle('hide',en.isIntersecting))).observe($('booking'));
  }
  (async()=>{
    // Recovery is the first API call after reload, even if a token was also saved.
    if(attempt.key)await recover();
    try{await loadCatalog();renderAll();await loadAvailability();}
    catch{$('catalogNotice').textContent='Не удалось загрузить каталог.';if(!locked()&&!S.booking){$('panel').innerHTML='<h3>Ваша поездка</h3><p>Не удалось загрузить каталог. Проверьте соединение.</p><button class="btn btn-line" id="reloadCatalog">Повторить загрузку</button>';$('reloadCatalog').onclick=refresh;}}
  })();
})();
