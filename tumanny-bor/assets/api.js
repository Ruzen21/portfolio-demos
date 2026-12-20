/* Guest transport. Credentials never enter URLs, console or persistent contact storage. */
(() => {
  'use strict';
  class ApiError extends Error {
    constructor(status, error) { super(error?.message || 'Не удалось связаться с сервером.'); this.status=status; this.code=error?.code || 'NETWORK_ERROR'; this.details=error?.details; }
  }
  let anchor=null;
  async function request(path, {body,headers={},signal}={}) {
    const options={method:body===undefined?'GET':'POST',credentials:'omit',cache:'no-store',headers:{...headers},signal};
    if(body!==undefined){options.headers['Content-Type']='application/json';options.headers['X-Requested-With']='TumannyBor';options.body=JSON.stringify(body);}
    const response=await fetch('/api/'+path,options);
    let envelope;try{envelope=await response.json();}catch{throw new ApiError(0);}
    const time=Date.parse(envelope.server_now);
    if(Number.isFinite(time)){
      const at=performance.now(),previous=anchor?anchor.time+Math.max(0,at-anchor.at):time;
      anchor={time:Math.max(time,previous),at};
    }
    if(!response.ok)throw new ApiError(response.status,envelope.error);
    if(!envelope.data || !Number.isFinite(time))throw new ApiError(0);
    return envelope.data;
  }
  const api={
    catalog:signal=>request('catalog',{signal}),
    availability:(house,from,to,signal)=>request('availability?'+new URLSearchParams({house_id:house,from,to}),{signal}),
    quote:(stay,signal)=>request('quote',{body:stay,signal}),
    createRequest:(payload,key)=>request('requests',{body:payload,headers:{'Idempotency-Key':key}}),
    requestResult:key=>request('request-result',{headers:{Authorization:'RequestKey '+key}}),
    requestStatus:token=>request('request-status',{headers:{Authorization:'Bearer '+token}}),
    now:()=>anchor?anchor.time+Math.max(0,performance.now()-anchor.at):null
  };
  const storageKey='tb-api-attempt-v1';
  const hex=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
  const instant=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
  const day=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&instant(value);
  function bookingValid(b){
    return b&&typeof b.public_number==='string'&&b.public_number.length>0
      &&['held','awaiting_payment','confirmed','expired','cancelled','blocked'].includes(b.status)
      &&day(b.check_in)&&day(b.check_out)&&b.check_out>b.check_in
      &&Number.isSafeInteger(b.total_minor)&&b.total_minor>=0&&Number.isSafeInteger(b.version)&&b.version>0
      &&(b.contact_at===null||instant(b.contact_at))&&(b.expires_at===null||instant(b.expires_at))
      &&(!['held','awaiting_payment'].includes(b.status)||instant(b.expires_at));
  }
  class Attempt {
    constructor(){
      this.key=null;this.token=null;this.payload=null;this.unknown=false;this.busy=false;
      try{const row=JSON.parse(sessionStorage.getItem(storageKey));if(/^[a-f0-9]{64}$/.test(row?.key)){this.key=row.key;this.token=/^[a-f0-9]{64}$/.test(row.token)?row.token:null;this.unknown=true;}}catch{}
    }
    persist(){sessionStorage.setItem(storageKey,JSON.stringify({key:this.key,token:this.token}));}
    clear(){if(this.busy||this.unknown)throw new Error('Результат предыдущей заявки ещё неизвестен.');sessionStorage.removeItem(storageKey);this.key=this.token=this.payload=null;}
    async send(payload){
      if(this.busy||this.unknown||this.token)throw new Error('Сначала проверьте предыдущую заявку.');
      this.key=hex();this.token=null;this.payload=JSON.parse(JSON.stringify(payload));
      // A persistence failure prevents the POST, rather than losing its recovery credential.
      this.persist();this.unknown=true;
      return this.perform(()=>api.createRequest(this.payload,this.key),'new');
    }
    async retry(){if(!this.unknown||!this.payload||this.busy)throw new Error('Проверьте результат заявки.');return this.perform(()=>api.createRequest(this.payload,this.key),'retry');}
    async recover(){if(!this.key||this.busy)throw new Error('Нет доступной попытки.');return this.perform(()=>api.requestResult(this.key),'recovery');}
    async perform(action,mode){
      this.busy=true;
      try{
        const data=await action();
        if(!bookingValid(data.booking)||typeof data.guest_token!=='string'||!/^[a-f0-9]{64}$/.test(data.guest_token)||(data.original!==undefined&&!bookingValid(data.original)))throw new ApiError(0);
        this.token=data.guest_token;this.unknown=false;this.persist();return data;
      }
      catch(error){
        // Transport errors (notably 429) cannot establish the outcome of a previous POST.
        // Recovery 404 can race a POST which has not acquired/committed its receipt yet.
        const definitive=error instanceof ApiError&&(mode==='new'?error.status>=400&&error.status<500:
          error.status===409&&['QUOTE_CHANGED','DATES_UNAVAILABLE','BOOKING_DISABLED'].includes(error.code)
          ||mode==='recovery'&&error.status===422&&['INVALID_INPUT','HONEYPOT_REJECTED'].includes(error.code));
        this.unknown=!definitive;
        throw error;
      }finally{this.busy=false;}
    }
  }
  globalThis.TB={api,Attempt,ApiError};
})();
