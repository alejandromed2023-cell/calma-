'use strict';
const $=id=>document.getElementById(id), K='calma2.v1', minute=60000;
const initial={end:0,pass:0,duration:25,strict:false,bridge:false,night:false,from:'22:30',to:'07:30',history:[],attempts:[],vibrate:true,reduce:false,theme:false};
const read=()=>({...initial,...JSON.parse(localStorage.getItem(K)||'{}')});
let s=read(), toastId, challengeId;
const save=()=>localStorage.setItem(K,JSON.stringify(s));
function note(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>$('toast').hidden=true,4200)}
const pad=n=>String(n).padStart(2,'0');
function day(d){return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())}
function stamp(t){if(!t)return '0';const d=new Date(t);return day(d)+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds())}
function payload(){return [stamp(s.end),stamp(s.pass),s.night?s.from.replace(':',''):'0',s.night?s.to.replace(':',''):'0'].join('\n')}
function send(){
 if(!s.bridge)return note('Solo temporizador web. Activa el enlace tras crear el atajo.');
 location.href='shortcuts://run-shortcut?name=Calma%20Guardar&input=text&text='+encodeURIComponent(payload())
}
function state(now){
 const d=new Date(now),hm=pad(d.getHours())+':'+pad(d.getMinutes());
 const night=s.night&&(hm>=s.from||hm<s.to),running=s.end>now,pass=!night&&running&&s.pass>now;
 return {night,running,pass,locked:night||(running&&!pass)}
}
function tick(){
 const now=Date.now();
 if(s.end&&s.end<=now){
  s.history=[...s.history,{end:s.end,duration:s.duration,clean:!s.used}].slice(-1500);
  s.end=s.pass=0;save();$('gate').close();stats();note('Sesión completada. Ya está en tu historial.')
 }
 const {night,running,pass,locked}=state(now);
 const secs=Math.max(0,Math.ceil(((pass?s.pass:s.end)-now)/1000));
 $('status').textContent=night?'Horario nocturno':pass?'Pase temporal':running?s.strict?'Enfoque estricto':'Sesión en curso':'Tiempo para ti';
 $('timer').textContent=running?pad(Math.floor(secs/60))+':'+pad(secs%60):night?s.to:s.duration;
 $('detail').textContent=running?pass?'para volver al enfoque':'restantes':night?'fin de la noche':'minutos';
 $('arc').style.strokeDashoffset=running?100-100*secs/(60*(pass?s.passLength:s.duration)):night?0:100-100*s.duration/180;
 $('setup').hidden=running||night;$('active').hidden=!running&&!night;
 $('challenge').hidden=night||s.strict||pass;$('cancel').hidden=night||s.strict;
 $('reason').textContent=night?'Descansa hasta las '+s.to+'. Sin pases nocturnos.':pass?'El pase cubre todas las apps elegidas. Atajos vuelve a comprobar al abrirlas.':s.strict?'Sin salida anticipada desde Calma.':'Si necesitas entrar, completa los dos retos.';
 $('send').hidden=!s.bridge;
 $('sync').textContent=s.bridge?'Atajos recibe el estado al guardar. Calma no puede confirmar la escritura. Reenvía si cancelaste.':'Solo web. Activa esta opción después de configurar Calma Guardar.';
 if(!locked||night||s.strict)$('gate').close();
}
function update(){save();tick();if(s.vibrate)navigator.vibrate?.(18);if(s.bridge)send()}
function refresh(){
 s=read();for(const k of ['strict','bridge','night','vibrate','reduce'])$(k).checked=s[k];
 for(const k of ['from','to','duration'])$(k).value=s[k];
 document.body.classList.toggle('still',s.reduce);
 document.body.style.backgroundColor=s.theme?'#26163e':'';
 for(const b of $('presets').children)b.classList.toggle('selected',+b.value===s.duration);
 tick();stats()
}
for(const v of [15,25,45,90]){
 const b=document.createElement('button');b.value=v;b.textContent=v+'′';b.onclick=()=>{$('duration').value=v;$('duration').oninput()};$('presets').append(b)
}
$('duration').oninput=()=>{if(s.end)return;s.duration=+$('duration').value;save();for(const b of $('presets').children)b.classList.toggle('selected',+b.value===s.duration);tick()};
for(const k of ['strict','bridge','vibrate','reduce'])$(k).onchange=()=>{
 if(k==='bridge'&&!$(k).checked&&(s.end||s.night)){note('Primero termina la sesión y desactiva el horario para actualizar Atajos.');$(k).checked=true;return}
 s[k]=$(k).checked;save();document.body.classList.toggle('still',s.reduce);tick();if(k==='bridge'&&s.bridge)send()
};
$('start').onclick=()=>{if(state(Date.now()).locked||s.end)return;s.end=Date.now()+s.duration*minute;s.used=false;s.pass=0;update()};
$('send').onclick=send;
$('cancel').onclick=()=>{if(!s.strict&&!state(Date.now()).night&&confirm('¿Terminar sin sumar minutos ni puntos?')){s.end=s.pass=0;update()}};
$('schedule').onclick=()=>{
 const a=$('from').value,b=$('to').value;
 if($('night').checked&&(!a||!b||a<=b))return note('El inicio debe ser posterior al fin, por ejemplo 22:30 a 07:30.');
 if(a&&b){s.from=a;s.to=b}s.night=$('night').checked;update()
};
function challenge(){
 const session=s.end,a=11+Math.floor(Math.random()*14),b=3+Math.floor(Math.random()*7);
 let target=String(a*b),memory=false;
 const q=$('question'),input=$('answer'),choices=$('passes');
 $('gate').showModal();input.value='';input.disabled=false;choices.replaceChildren();
 q.textContent='1 / 2 · ¿Cuánto es '+a+' × '+b+'?';
 function option(label,fn){const btn=document.createElement('button');btn.textContent=label;btn.onclick=fn;choices.append(btn)}
 option('Comprobar',()=>{
  if(input.value!==target){input.value='';input.placeholder='Inténtalo otra vez';return}
  choices.replaceChildren();input.value='';input.disabled=true;
  if(!memory){
   memory=true;target=String(10000+Math.floor(Math.random()*90000));q.textContent='2 / 2 · Memoriza '+target;
   challengeId=setTimeout(()=>{q.textContent='Escribe los cinco dígitos';input.disabled=false;input.placeholder='Código';choices.append(check)},3300)
  }else{
   q.textContent='Elige la duración. El pase termina como máximo al acabar la sesión.';input.hidden=true;
   for(const n of [5,10,15])option(n+' min',()=>{
    const now=Date.now(),st=state(now);
    if(session!==s.end||!st.running||st.night||s.strict||st.pass)return $('gate').close();
    s.pass=Math.min(s.end,now+n*minute);s.passLength=(s.pass-now)/minute;s.used=true;$('gate').close();update()
   })
  }
 });const check=choices.firstChild
}
$('challenge').onclick=challenge;$('back').onclick=()=>$('gate').close();
$('gate').onclose=()=>{clearTimeout(challengeId);$('answer').hidden=false};
function stats(){
 const dates=new Map();let total=0,xp=0;
 for(const h of s.history){const k=day(new Date(h.end));dates.set(k,(dates.get(k)||0)+h.duration);total+=h.duration;xp+=h.duration+(h.clean?5:0)}
 const d=new Date();if(!dates.has(day(d)))d.setDate(d.getDate()-1);
 let streak=0;while(dates.has(day(d))){streak++;d.setDate(d.getDate()-1)}
 $('metrics').innerHTML=[[total,'minutos'],[streak,'días de racha'],[s.attempts.length,'intentos']].map(([n,l])=>'<div><b>'+n+'</b>'+l+'</div>').join('');
 const week=Array.from({length:7},(_,i)=>{const t=new Date();t.setDate(t.getDate()+i-6);return [t.toLocaleDateString('es',{weekday:'short'}),dates.get(day(t))||0]});
 $('chart').innerHTML=week.map(([l,n])=>'<div>'+n+'<i style="height:'+(4+90*n/Math.max(1,...week.map(x=>x[1])))+'px"></i>'+l+'</div>').join('');
 $('prizes').innerHTML='<h2>'+xp+' XP · Recompensas</h2><p>1 XP por minuto completado y 5 extra sin pases.</p>'+[[25,'Primer impulso'],[100,'Fondo amatista'],[300,'Ritmo constante'],[900,'Dominio']].map(([n,l])=>'<p>'+(xp>=n?'✓ ':'○ ')+l+' · '+n+' XP</p>').join('');
 if(xp>=100){const b=document.createElement('button');b.textContent='Cambiar fondo';b.onclick=()=>{s.theme=!s.theme;save();refresh()};$('prizes').append(b)}
 $('attempts').textContent=s.attempts.slice(-8).reverse().map(t=>new Date(t).toLocaleString('es')).join(' · ')||'Sin intentos registrados.'
}
function tab(id){for(const b of document.querySelectorAll('nav button')){const on=b.dataset.tab===id;$(b.dataset.tab).hidden=!on;b.classList.toggle('selected',on)}window.scrollTo(0,0);stats()}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>tab(b.dataset.tab);
function entry(){refresh();if(location.hash==='#intento'){history.replaceState(null,'',location.pathname);s.attempts=[...s.attempts,Date.now()].slice(-3000);save();tab('home');note(state(Date.now()).locked?'Has vuelto a Calma. Respira.':'Atajos te ha redirigido. Comprueba el estado enviado desde Safari.')}}
window.addEventListener('hashchange',entry);window.addEventListener('storage',e=>{if(e.key===K){$('gate').close();refresh()}});
window.addEventListener('pageshow',refresh);
tab('home');entry();setInterval(()=>{if(!document.hidden)tick()},1000);
async function firebase(up){
 const out=$('cloud'),url=$('db').value.trim().replace(/\/$/,''),key=$('key').value.trim();
 if(!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebaseio\.com|firebasedatabase\.app)$/.test(url)||!key)return out.textContent='Revisa la URL y la clave web.';
 if(!confirm(up?'¿Reemplazar la copia de Firebase con el historial local?':'¿Sustituir el historial local por la copia?'))return;
 out.textContent='Conectando…';$('download').disabled=$('upload').disabled=true;
 try{
  const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('email').value.trim(),password:$('password').value,returnSecureToken:true})});
  if(!res.ok)throw Error('Revisa el usuario, la contraseña y la configuración de Authentication.');
  const {localId,idToken}=await res.json();
  const data=await fetch(url+'/calma2/'+encodeURIComponent(localId)+'.json?auth='+encodeURIComponent(idToken),{redirect:'error',cache:'no-store',...(up?{method:'PUT',body:JSON.stringify({version:1,history:s.history,attempts:s.attempts})}:{})});
  if(!data.ok)throw Error('Revisa la base de datos y los permisos.');
  if(!up){
   const copy=await data.json(),h=copy?.history??[],a=copy?.attempts??[];
   const date=t=>Number.isSafeInteger(t)&&t>0&&t<=Date.now()+60000;
   if(copy?.version!==1||!Array.isArray(h)||h.length>1500||!h.every(x=>x&&date(x.end)&&Number.isInteger(x.duration)&&x.duration>=5&&x.duration<=180&&typeof x.clean==='boolean')||!Array.isArray(a)||a.length>3000||!a.every(date))throw Error('Copia ausente o incompatible.');
   s.history=h;s.attempts=a;save();stats()
  }
  out.textContent=up?'Copia subida.':'Historial restaurado.'
 }catch(e){out.textContent='Sin sincronizar. '+e.message}
 finally{$('password').value='';$('download').disabled=$('upload').disabled=false}
}
$('upload').onclick=()=>firebase(true);$('download').onclick=()=>firebase(false);
