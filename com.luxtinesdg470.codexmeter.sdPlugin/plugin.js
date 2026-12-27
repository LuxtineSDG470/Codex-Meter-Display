const {spawn,execFile}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const {promisify}=require('node:util');
const run=promisify(execFile);
const opts={windowsHide:true,timeout:5000,encoding:'utf8'};
// Only known installation roots; never execute a PATH lookup or shell wrapper.
function npmCandidates(env,arch=process.arch){
 if(!env.APPDATA||!path.win32.isAbsolute(env.APPDATA))return [];
 const target={x64:'x86_64',arm64:'aarch64'}[arch];if(!target)return [];
 const base=path.win32.join(env.APPDATA,'npm','node_modules','@openai','codex');
 const vendor=path.win32.join('vendor',target+'-pc-windows-msvc','codex','codex.exe');
 return [path.win32.join(base,'node_modules','@openai','codex-win32-'+arch,vendor),path.win32.join(base,vendor)];
}
function packageIds(keys){return [...new Set(keys.match(/OpenAI\.Codex_[\d.]+_\w+__2p2nqsd0c76g0/gi)||[])].sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));}
function desktopCandidates(keys,roots){return packageIds(keys).flatMap(id=>roots.filter(r=>r&&path.win32.isAbsolute(r)).map(r=>path.win32.join(r,'WindowsApps',id,'app','resources','codex.exe')));}
async function locate(){
 const env=process.env;
 if(process.platform!=='win32')throw Error('Windows required');
 const reg=env.SystemRoot&&path.win32.isAbsolute(env.SystemRoot)&&path.join(env.SystemRoot,'System32','reg.exe');
 const candidates=[];
 if(reg)try{
 const {stdout:keys}=await run(reg,['query','HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\Repository\\Packages'],{...opts,maxBuffer:4*1024*1024});
 candidates.push(...desktopCandidates(keys,[...new Set([env.ProgramW6432,env.ProgramFiles])]));
 }catch{}
 candidates.push(...npmCandidates(env));
 for(const exe of candidates)try{if(fs.statSync(exe).isFile())return exe}catch{}
 throw Error('No Codex');
}
function validateLimits(raw){
 if(!raw||typeof raw!=='object')throw Error('Quota unavailable');
 const out={};for(const key of ['primary','secondary']){const w=raw[key];if(w&&[300,10080].includes(w.windowDurationMins)&&Number.isFinite(w.usedPercent)&&w.usedPercent>=0&&w.usedPercent<=100){out[key]={windowDurationMins:w.windowDurationMins,usedPercent:w.usedPercent,resetsAt:Number.isFinite(w.resetsAt)&&w.resetsAt>0&&w.resetsAt<253402300800?w.resetsAt:null}}}
 if(!Object.keys(out).length)throw Error('Quota unavailable');return out;
}
function quotaError(error){
 const message=typeof error?.message==='string'?error.message:'';
 if(/unauthenticated|unauthorized|not logged in|sign.in|log.in|authentication|401/i.test(message))return 'Sign in to Codex';
 if(/timeout|network|connection|offline/i.test(message))return 'Codex network error';
 return 'Codex quota request failed';
}
async function read(){
 const child=spawn(await locate(),['app-server'],{windowsHide:true,shell:false,stdio:['pipe','pipe','ignore']});
 return new Promise((resolve,reject)=>{
 let done=false,initialized=false,buffer='',bytes=0;
 function finish(data,error){if(done)return;done=true;clearTimeout(timer);child.stdin.destroy();child.stdout.destroy();child.kill();data?resolve(data):reject(Error(error||'Offline'))}
 const timer=setTimeout(()=>finish(null,'Timeout'),20000);
 child.on('error',()=>finish(null,'Cannot start Codex'));child.on('close',()=>finish(null,'Codex closed before quota reply'));child.stdin.on('error',()=>finish());child.stdout.on('error',()=>finish());
 const send=o=>child.stdin.write(JSON.stringify(o)+'\n');
 child.stdout.setEncoding('utf8');child.stdout.on('data',chunk=>{
 if(done)return;bytes+=Buffer.byteLength(chunk);buffer+=chunk;if(bytes>4194304||buffer.length>1048576)return finish(null,'Response too large');
 let i;while(!done&&(i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);let m;try{m=JSON.parse(line)}catch{continue}if(!m||typeof m!=='object')continue;
 if(m.id===1&&!initialized){if(m.error||!m.result)return finish(null,'Codex initialization failed');initialized=true;send({method:'initialized'});send({id:2,method:'account/rateLimits/read',params:{}})}
 if(m.id===2&&initialized){if(m.error)return finish(null,quotaError(m.error));try{finish({limits:validateLimits(m.result?.rateLimitsByLimitId?.codex??m.result?.rateLimits)})}catch{finish(null,'Quota unavailable')}}
 }});
 send({id:1,method:'initialize',params:{clientInfo:{name:'codex_meter',version:'2.2.4'}}});
 });
}
const modes=['quota','countdown','reset'];
const layouts=['bars','vertical','ring','text'];
const ACTION='com.luxtinesdg470.codexmeter.remaining';
function stamp(ts,s){
 if(!ts)return ['--','--'];
 const d=new Date(ts*1000),timeZone=s.zone||undefined;
 const fmt=o=>d.toLocaleString('en-US',{timeZone,...o});
 const date=fmt({month:'short',day:'numeric'});
 return [s.date==='numeric'?fmt({month:'2-digit',day:'2-digit'}):s.date==='day'?date.split(' ').reverse().join(' '):date,fmt({hour:'numeric',minute:'2-digit',hourCycle:s.clock==='24'?'h23':'h12'})]
}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function clean(s={}){
 if(!s||typeof s!=='object')s={};
 const out={}; const choices={preset:['custom','ocean','night','mint'],mode:modes,layout:['bars','vertical','ring','text'],orientation:['rows','columns'],background:['solid','gradient','clear','image'],border:['none','round','square'],font:['Arial','Segoe UI','Verdana','Consolas'],clock:['12','24'],date:['month','day','numeric'],single:['cycle','layout','refresh','none'],double:['cycle','layout','refresh','none'],hold:['cycle','layout','refresh','none']};
 for(const [k,v] of Object.entries(choices))if(v.includes(s[k]))out[k]=s[k];
 for(const k of ['bg','end','fg','accent','red','orange','yellow','blue'])if(typeof s[k]==='string'&&/^#[0-9a-f]{6}$/i.test(s[k]))out[k]=s[k];
 for(const k of ['hide','fixed'])out[k]=s[k]===true;
 for(const k of ['session','week'])if(typeof s[k]==='string')out[k]=s[k].slice(0,6);
 for(const [k,min,max] of [['size',.85,1.3],['refresh',15,300],['rotate',0,30],['low',0,100],['warn',0,100],['mid',0,100],['high',0,100]])if(s[k]!=null&&Number.isFinite(Number(s[k])))out[k]=Math.max(min,Math.min(max,Number(s[k])));
 if(typeof s.zone==='string'&&s.zone.length<80)try{new Intl.DateTimeFormat('en-US',{timeZone:s.zone});out.zone=s.zone}catch{}
 const thresholds=['low','warn','mid','high']; let previous=0; for(const [i,k] of thresholds.entries()){out[k]=Math.max(previous,out[k]??[10,25,50,75][i]);previous=out[k]}
 if(typeof s.image==='string'&&s.image.length<=262144&&/^data:image\/(png|jpeg);base64,[a-z0-9+/=]+$/i.test(s.image))out.image=s.image;
 return out;
}
function countdown(seconds){
 if(!Number.isFinite(seconds))return '--';
 if(seconds<=0)return '0m';
 if(seconds<60)return '<1m';
 const minutes=Math.floor(seconds/60),days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24;
 return (days?days+'d ':'')+(hours||days?hours+'h ':'')+(minutes%60)+'m';
}
function render(d,s={},now){return renderClean(d,clean(s),now)}
function renderClean(d,s,now=Math.floor(Date.now()/1000)){
 const mode=s.mode||'quota',layout=s.layout||'bars',bg=s.bg||'#091524',fg=s.fg||'#eef6ff',accent=s.accent||'#4ce4b6';
 let v='<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><defs><linearGradient id="g" x2="0%" y2="100%"><stop stop-color="'+bg+'"/><stop offset="1" stop-color="'+(s.end||'#243974')+'"/></linearGradient></defs>';
 if(s.background==='image'&&/^data:image\/(png|jpeg);base64,[a-z0-9+/=]+$/i.test(s.image))v+='<image width="144" height="144" href="'+s.image+'"/>';
 else if(s.background!=='clear')v+='<rect width="144" height="144" fill="'+(s.background==='gradient'?'url(#g)':bg)+'"/>';
 if(s.border&&s.border!=='none')v+='<rect x="2" y="2" width="140" height="140" rx="'+(s.border==='round'?16:0)+'" fill="none" stroke="'+accent+'" stroke-width="4"/>';
 function txt(x,y,str,size,color=fg,width=128){
 const n=Math.min(size*(Number(s.size)||1),width/(Math.max(1,String(str).length)*.61));
 v+='<text x="'+x+'" y="'+(y+n*.34)+'" text-anchor="middle" font-family="'+esc(s.font||'Arial')+'" font-weight="bold" font-size="'+n+'" fill="'+color+'">'+esc(str)+'</text>'
 }
 if(d.error||!d.limits)txt(72,72,d.error||'No quota',24);
 else [300,10080].forEach((span,i)=>{
 
 const w=[d.limits.primary,d.limits.secondary].find(q=>q?.windowDurationMins===span);
 const seconds=Number.isFinite(w?.resetsAt)?Math.max(0,w.resetsAt-now):null;
 const n=Number.isFinite(w?.usedPercent)&&(seconds===null||seconds>0)?Math.max(0,Math.min(100,100-w.usedPercent)):null;
 const c=n===null?'#90a2b6':s.fixed?accent:n<=Number(s.low??10)?s.red||'#ff6177':n<=Number(s.warn??25)?s.orange||'#ff984e':n<=Number(s.mid??50)?s.yellow||'#ffda65':n<=Number(s.high??75)?s.blue||'#53b4ff':accent;
 const label=s.hide?'':i?s.week||'7D':s.session||'5H',value=n===null?'--':Math.floor(n)+'%', y=36+72*i;
 const [date,clock]=stamp(w?.resetsAt,s);
 if(mode==='reset'){if(label)txt(26,y,label,18,c,38);txt(label?91:72,y-15,date,20,fg,label?90:124);txt(label?91:72,y+13,seconds===0?'Due':clock,20,fg,label?90:124);return}
 if(mode==='countdown'){

 const remaining=countdown(seconds);
 if(label)txt(72,y-19,label,18,c,124);
 txt(72,label?y+10:y,remaining,28,fg,124);
 return}
 const vertical=s.orientation==='columns',x=vertical?37+i*70:72,cy=vertical?72:y;
 if(layout==='ring'){
 const r=29,cx=vertical?x:label?38:72;
 for(const [stroke,len] of [['#39475c',100],[c,n||0]])v+='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+stroke+'" stroke-width="6" pathLength="100" stroke-dasharray="'+len+' 100" transform="rotate(-90 '+cx+' '+cy+')"/>';
 txt(cx,cy,value,17,fg,47);if(label)txt(vertical?cx:103,vertical?23:cy,label,18,c,57)
 }else{
 const col=vertical||layout==='vertical',cx=col?37+i*70:72,yy=col?72:y;
 if(label)txt(cx,yy-(col?49:18),label,16,c,col?56:100);
 txt(cx,yy+(col?44:5),value,col?22:27,fg,col?60:126);
 if(layout!=='text')for(const [color,k] of [['#39475c',1],[c,(n||0)/100]])v+='<rect x="'+(col?cx-9:12)+'" y="'+(col?92-54*k:yy+24)+'" width="'+(col?18:120*k)+'" height="'+(col?54*k:6)+'" rx="3" fill="'+color+'"/>'
 }
 });
 if(d.stale){v+='<rect x="45" y="0" width="54" height="12" rx="3" fill="#202020"/>';txt(72,6,'STALE',9,'#ffda65');}
 return v+'</svg>'
}

function start(streamDeck, SingletonAction, action){
 const keys=new Map();
 let next=0,busy=false,failures=0,data={error:'Loading'},info={message:'Waiting for first reading'};
 function report(context){if(streamDeck.ui.current?.action.id===context)streamDeck.ui.sendToPropertyInspector(info).catch(()=>{})}
 function draw(context,k){
 const s={...k.s,mode:k.mode,layout:k.layout};
 const svg=renderClean(data,s);
 if(k.last===svg)return;k.last=svg;
 k.action.setImage('data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')).catch(()=>{k.last=undefined})
 }
 async function update(){
 if(busy||!keys.size||Date.now()<next)return;
 busy=true;const settings=[...keys.values()].map(k=>k.s);
 next=Date.now()+1000*Math.min(...settings.map(s=>Math.max(15,Number(s.refresh)||60)));
 try{data=await read();failures=0;info.message=data.limits?'Quota connected':'Quota unavailable';if(data.limits)info.last=new Date().toLocaleString()}
 catch(e){failures++;info.message=e.message;next=Math.max(next,Date.now()+Math.min(300000,15000*2**Math.min(failures-1,5)));data=data.limits?{...data,stale:true}:{error:e.message==='No Codex'?'No Codex':e.message==='Sign in to Codex'?'Sign in':'Offline'}}
 busy=false;
 for(const [c,k] of keys){draw(c,k);report(c)}
 }
 function tap(c,k,action){
 if(keys.get(c)!==k)return;
 if(action==='refresh'){next=0;update()}
 if(action==='cycle'){const list=modes;k.mode=list[(list.indexOf(k.mode)+1)%list.length]}
 if(action==='layout'){k.layout=layouts[(layouts.indexOf(k.layout)+1)%layouts.length]}
 draw(c,k)
 }
 function receive(e,ev){
 const c=ev.action.id,p=ev.payload||{},k=keys.get(c);
 if(e==='willDisappear'){clearTimeout(k?.timer);keys.delete(c);return}
 if(e==='propertyInspectorDidAppear'||e==='sendToPlugin'){report(c);return}
 if(e==='willAppear'||e==='didReceiveSettings'&&k){
 clearTimeout(k?.timer);
 const s=clean(p.settings||{}),item={s,action:ev.action,mode:modes.includes(s.mode)?s.mode:'quota',layout:s.layout||'bars',since:Date.now()};
 keys.set(c,item);draw(c,item);if(!k||s.refresh!==k.s.refresh)next=0;update();return
 }
 if(!k)return;
 if(e==='keyDown')k.down=Date.now();
 if(e==='keyUp'&&Number.isFinite(k.down)){
 const held=Date.now()-k.down; k.down=undefined;
 k.since=Date.now();
 if(held>=650){clearTimeout(k.timer);k.timer=null;tap(c,k,k.s.hold||'refresh')}
 else if(k.timer){clearTimeout(k.timer);k.timer=null;tap(c,k,k.s.double||'layout')}
 else k.timer=setTimeout(()=>{k.timer=null;tap(c,k,k.s.single||'cycle')},300)
 }
 }
 class Meter extends SingletonAction {
 onWillAppear(ev){receive('willAppear',ev)}
 onWillDisappear(ev){receive('willDisappear',ev)}
 onDidReceiveSettings(ev){receive('didReceiveSettings',ev)}
 onKeyDown(ev){receive('keyDown',ev)}
 onKeyUp(ev){receive('keyUp',ev)}
 onPropertyInspectorDidAppear(ev){receive('propertyInspectorDidAppear',ev)}
 onSendToPlugin(ev){receive('sendToPlugin',ev)}
 }
 const RegisteredMeter=action({UUID:ACTION})(Meter, {kind:"class",name:"Meter"}) ?? Meter;
 streamDeck.actions.registerAction(new RegisteredMeter());
 streamDeck.connect();
 setInterval(()=>{update();for(const [c,k] of keys){
 if(+k.s.rotate&&Date.now()-k.since>=1000*k.s.rotate){k.since=Date.now();tap(c,k,'cycle')}
 else if(modes.includes(k.mode)){
 const now=Math.floor(Date.now()/1000);
 const tick=k.mode==='countdown'?now:[data.limits?.primary,data.limits?.secondary].map(w=>!!w?.resetsAt&&w.resetsAt<=now).join(',');
 if(k.tick!==tick){k.tick=tick;draw(c,k)}
 }
 }},1000)
}
module.exports={start,render,read,modes,clean,validateLimits,quotaError,countdown,stamp,npmCandidates,packageIds,desktopCandidates};



