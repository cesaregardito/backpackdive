const $=s=>document.getElementById(s);
for(let i=0;i<32;i++){
 const a=document.createElement('i'),d=1+Math.pow(Math.random(),2)*3;
 a.style.cssText='left:'+Math.random()*100+'%;width:'+d+'px;height:'+d+'px;animation-duration:'+(8+Math.random()*14)+'s;animation-delay:-'+Math.random()*24+'s;opacity:'+(0.35+Math.random()*.5);$('foam').appendChild(a)
}
import {makeAudio} from './sound.js'
import {makeInput,tapToSwim} from './input.js'
import {names,hints} from './dive.js'
import {MathUtils,Vector3} from './three.module.js'
import {locations,chart,zone} from './atlas.js'
import {makeBay} from './bay.js'
const {clamp}=MathUtils
let player=''
let mode='home',modal='',closed=null,bay,age=0,last=0,notice=0,score=0,underway=0,rescues=0,
    rescueAngle=0,warned=false,surfaced=false,saved=null,playing=false,first=0,silent=false,advice=0
const savekey='lia-baia-v1'
const art=i=>'item'+i+'.png'
const canDownload=!document.documentElement.hasAttribute('data-offline')
function download(){
 const file=document.createElement('a')
 file.href='Backpack-Dive.html'
 file.download='Backpack-Dive.html'
 document.body.appendChild(file);file.click();file.remove()
}
const audio=makeAudio(),touch=()=>document.body.classList.contains('touch')
const show=(id,b=true)=>$(id).hidden=!b
const label=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str}
const icon=(id,what)=>$(id).querySelector('use').setAttribute('href','#'+what)
const btn=(id,cb)=>$(id).onclick=e=>{e.currentTarget.blur();audio.click();cb(e)}
const getPlaying=()=>mode==='swim'&&!modal
const input=makeInput(getPlaying,act)
function act(type,e){
 if(type==='map'&&modal==='map'){resume();return true}
 if(type==='skip'&&mode==='intro'&&!modal){startDive();return true}
 if(type==='enter'&&mode==='home'&&!modal){$('go').click();return true}
 if(type==='pause'){
  if(modal){closed?.();return true}
  if(mode==='swim')pause()
  if(mode==='intro')startDive()
  return true
 }
 if(!getPlaying())return false
 if(type==='bag')inventory()
 if(type==='map')atlas()
 if(type==='tap'){tapToSwim(bay,e)}
 return false
}
function remember(){
 try{localStorage.setItem(savekey,JSON.stringify({found:bay.hunt.items.filter(i=>i.found).map(i=>i.i),secs:Math.round(underway),rescues}))}catch{}
}
function readProgress(){
 try{
  let d=JSON.parse(localStorage.getItem(savekey))
  saved=d&&Array.isArray(d.found)&&d.found.length>0&&d.found.length<10&&d.found.every(i=>Number.isInteger(i)&&i>=0&&i<10)?d:null
 }catch{saved=null}
 labelGo()
}
function labelGo(){ $('go').querySelector('span').textContent=saved?'Continua':'Gioca' }
function clearSave(){try{localStorage.removeItem(savekey)}catch{}saved=null;labelGo()}
readProgress()
function lockBehind(active){
 for(const el of $('stage').children)if(el.id!=='dialog')el.inert=active
}
function panel(type,title,body,buttons,x=null){
 audio.pause(true);$('dialog').setAttribute('data-panel',type);lockBehind(true)
 input.release();modal=type;closed=x;show('dialog');show('close',!!x)
 document.querySelector('.card').classList.toggle('wide',type==='inventory'||type==='map')
 label('heading',title);$('copy').innerHTML=body;$('actions').replaceChildren()
 for(const [text,fn,cls='glass'] of buttons){
  const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=()=>{audio.click();fn()};$('actions').appendChild(b)
 }
 if(canDownload&&type==='help'){
  const b=document.createElement('button');b.textContent='Scarica il gioco offline';b.className='textBtn';b.onclick=download
  b.style.display='flex';b.style.width='100%';$('actions').appendChild(b)
 }
 $('actions').querySelector('button').focus({preventScroll:true});document.querySelector('.card').scrollTop=0
}
function resume(){
 audio.pause(false);lockBehind(false);modal='';closed=null;show('dialog',false);last=performance.now()
 if(mode==='swim')$('ocean').focus({preventScroll:true})
}
// The name stays in this tab. The progress record contains only item IDs and counters.
function fitKeyboard(){
 const v=window.visualViewport
 if(!v||modal!=='name')return
 const box=$('dialog')
 box.style.setProperty('--screenY',v.offsetTop+'px')
 box.style.setProperty('--screenH',v.height+'px')
 box.classList.toggle('compact',v.height<260)
}
function askName(next,cancel=resume){
 function submit(){
  const name=field.value.replace(/\s+/gu,' ').trim()
  if(!name){field.focus();return}
  player=name
  if(bay){bay.dive.player=player;show('toast',false);notice=0}
  next()
 }
 panel('name','Come ti chiami?',
  '<input id="playerName" aria-labelledby="heading" placeholder="Il tuo nome" maxlength="22" type="text" enterkeyhint="go" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false">',
  [[player?'Salva':saved?'Continua':'Inizia',submit,'sun']],cancel)
 const field=$('playerName'),button=$('actions').querySelector('button')
 field.value=player
 field.oninput=()=>{button.disabled=!field.value.trim()}
 field.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();if(!button.disabled)button.click()}
 }
 fitKeyboard();field.oninput();field.focus();field.select()
}
function help(fromPause=false){
 const key=s=>'<kbd>'+s+'</kbd>'
 const map=touch()?[['Levetta a sinistra','Nuota e gira'],['Trascina sul mare','Guardati intorno'],['Tasti a destra','Sali e scendi'],['Tocca un oggetto','Nuota fino a lì']]:
  [[key('W')+key('S')+' o '+key('↑')+key('↓'),'Avanti e indietro'],[key('A')+key('D')+' o '+key('←')+key('→'),'Gira'],[key('Spazio')+' / '+key('C'),'Sali e scendi'],[key('Shift'),'Nuota veloce'],['Trascina il mouse','Guardati intorno'],['Clic su un oggetto','Nuota fino a lì'],[key('M')+' / '+key('Z'),'Mappa e zaino']]
 const txt='<p>Ritrova i <strong>10 oggetti</strong> caduti dallo zaino. Per raccoglierli, basta avvicinarsi.</p><div class="controls">'+map.map(a=>'<div>'+a[0]+'</div><div>'+a[1]+'</div>').join('')+'</div><p>Lo zaino contiene gli indizi. Nella mappa puoi scegliere una grotta o un altro punto della baia. Un riflesso dorato segnala gli oggetti in vista. Tocca «Nuota qui» sulla mappa per raggiungere un luogo.</p><p>In superficie l’ossigeno si ricarica. Puoi nuotare a pelo d’acqua finché decidi di scendere. Se manca l’aria, la mamma ti riporta alla barca.</p>'
 panel('help','Come si gioca',txt,[[fromPause?'Riprendi':saved?'Continua':'Gioca',fromPause?resume:play,'sun']],fromPause?pause:resume)
}
function pause(){
 if(mode!=='swim')return
 panel('pause','Pausa','<p>Oggetti nello zaino &nbsp; <strong>'+score+' / 10</strong></p>',[
  ['Riprendi',resume,'sun'],['Come si gioca',()=>help(true)],['Zaino',inventory],['Mappa',atlas],['Rivedi la storia',()=>{remember();readProgress();play(true)},'textBtn'],
  [audio.music?'Disattiva musica':'Attiva musica',()=>{audio.toggleMusic();if(silent&&audio.music)toggleAudio();pause()},'textBtn'],
  [silent?'Attiva suoni':'Disattiva suoni',()=>{toggleAudio();pause()},'textBtn'],['Cambia nome',()=>askName(pause,pause),'textBtn'],['Menù',home,'textBtn'],['Ricomincia',askReset,'textBtn']],resume)
}
function askReset(){
 panel('reset','Nuova partita?','<p>Rivedrai la storia e ricomincerai la ricerca dei dieci oggetti.</p>',[
  ['Ricomincia',()=>{askName(()=>{clearSave();play()},askReset)},'sun'],['Annulla',pause]],pause)
}
function inventory(){
 const items=bay.hunt.items
 let sel=Math.max(0,items.findIndex(i=>!i.found))
 panel('inventory','Lo zaino di '+player,'<div class="stash">'+items.map(i=>'<button data-idx="'+i.i+'" class="'+(i.found?'found':'')+'" aria-label="'+names[i.i]+(i.found?', trovato':'')+'"><img alt="" src="'+art(i.i)+'">'+names[i.i]+'</button>').join('')+'</div><p id="detail"></p>',[
  ['Riprendi',resume,'sun'],['Mappa',atlas]],resume)
 const buttons=[...document.querySelectorAll('.stash button')]
 function choose(i){
  sel=i;buttons.forEach((b,j)=>b.classList.toggle('sel',i===j))
  let found=items[i].found
  $('detail').innerHTML='<strong>'+names[i]+'</strong><br>'+(found?'È già nello zaino!':hints[i])
 }
 buttons.forEach((b,i)=>b.onclick=()=>{audio.click();choose(i)});choose(sel)
}
function atlas(){
 const d=bay.dive
 let sel=Math.max(0,locations.findIndex(a=>a.name===d.guide?.name)),pick
 const opts=locations.map((l,i)=>'<option value="'+i+'">'+(i+1)+' · '+l.name+' &nbsp; '+Math.round(-l.y)+' m</option>').join('')
 const body='<canvas id="chart" aria-label="Carta dei fondali"></canvas><div id="legend"><span id="mapName"></span><span>Meta</span><span>Ingressi</span></div><select aria-label="Destinazione" id="place">'+opts+'</select>'
 panel('map','Mappa della baia',body,[
  ['Nuota qui',()=>{
    const {name,x,y,z}=locations[sel]
    d.track({poi:true,name,obj:{position:new Vector3(x,y,z)}},true);resume();message('In viaggio verso '+name+'. Muoviti per interrompere.',2.6)
  },'sun'],['Risali',()=>{toSurface();resume()}],['Riprendi',resume]],resume)
 label('mapName',player)
 const c=$('chart'),p=$('place')
 function draw(i){sel=i;p.value=String(sel);pick=chart(c,d,sel)}
 c.onclick=e=>{const i=pick(e);if(i>=0&&i<locations.length)draw(i)}
 p.onchange=()=>draw(Number(p.value));draw(sel)
}
function toSurface(){
 const d=bay.dive
 if(d.surface){message(touch()?'Sei in superficie. Tieni premuto ↓ per immergerti.':'Sei in superficie. Premi C per immergerti.',2.5);return}
 d.track({poi:true,escape:true,name:'Superficie',obj:{position:d.pos.clone()}},true)
 message(player+' segue la via di risalita.',2.5)
}
function message(text,seconds=3,item=-1){
 $('toast').className=item>=0?'prize':''
 const toast=$('toast')
 toast.textContent=text
 if(item>=0){const img=document.createElement('img');img.alt='';img.src=art(item);toast.prepend(img)}
 show('toast',!!text);notice=seconds
}
function hud(){
 const val=Math.ceil(bay.dive.air),pos=bay.dive.pos,loc=bay.dive.surface?'Superficie':zone(pos)
 label('depthNum',bay.dive.surface?'0 m':(-pos.y).toFixed(1).replace('.',',')+' m')
 label('location',loc);show('location',!!loc);show('alarm',mode==='swim'&&val<=10)
 $('gauge').style.width=val+'%';$('air').classList.toggle('low',val<=20);label('pct',val+'%')
 label('score',score+'/10')
}
function scene(modeTo){
 show("alarm",false);mode=modeTo;audio.scene(mode);age=0;notice=0;input.release();show('toast',false);show('caption',false)
 show('home',mode==='home');show('skip',mode==='intro')
 show('hud',mode==='swim');show('status',mode==='swim');show('stop',mode==='swim')
 document.body.classList.toggle('dive',mode==='swim')
}
function home(){
 if(mode==='swim')remember()
 player='';if(bay)bay.dive.player=''
 resume();scene('home');readProgress();audio.depth(false)
}
function flash(){
 $('whiteout').style.transition='none';$('whiteout').style.opacity='.78'
 requestAnimationFrame(()=>requestAnimationFrame(()=>{$('whiteout').style.transition='opacity .52s';$('whiteout').style.opacity='0'}))
}
async function play(replay=false){
 replay=(replay===true)
 if(playing)return
 if(!player){askName(()=>play(replay));return}
 playing=true;resume();audio.init()
 if(!bay){
  $('explain').disabled=$('go').disabled=true;$('go').querySelector('span').textContent='Carico…'
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  try{
   bay=await makeBay($('ocean'),audio,p=>{$('go').querySelector('span').textContent='Carico '+p+'%'})
  }catch(err){
   console.error(err);labelGo();playing=false
   panel('error','Un momento…','<p>Il mare non si è caricato. Riapri il gioco per riprovare.</p>',[['Ricarica',()=>location.reload(),'sun']],resume);return
  }finally{$('explain').disabled=$('go').disabled=false}
 }
 labelGo();bay.dive.player=player;bay.start();rescues=saved?.rescues||0;underway=saved?.secs||0;score=saved?.found.length||0;
 for(const i of bay.hunt.items)i.found=!!saved?.found.includes(i.i)
 last=performance.now();playing=false
 if(saved&&!replay)startDive()
 else {scene('intro');flash()}
}
function startDive(){
 resume();scene('swim');bay.dive.reset();warned=surfaced=false
 bay.swim(.016,true);bay.render(.016)
 hud();flash();first=0;advice=0
 if(score===0)message(touch()?'Spingi la levetta in avanti o tocca il diario.':'Tieni premuta la freccia su o fai clic sul diario.',7)
 else message(score===1?'Un oggetto è già nello zaino. Rituffiamoci!':'Hai già recuperato '+score+' oggetti. Riparti dalla barca!',3)
 $('ocean').focus({preventScroll:true})
}
function rescue(){
 rescues++;remember();scene('rescue');rescueAngle=bay.beginRescue()
}
function onBoard(){
 scene('boat');bay.deck(0);bay.render(.016)
 const line=score===0?'Sei al sicuro sulla barca. Il diario ti aspetta sul fondo.':score===1?'Sei sulla barca. L’oggetto che hai trovato è al sicuro nello zaino.':'Sei sulla barca. Gli oggetti che hai trovato sono al sicuro nello zaino.'
 panel('refill','Di nuovo a bordo', '<p>'+line+' La mamma ha preparato una bombola piena.</p>',[['Rituffati',startDive,'sun'],['Menù',home]])
}
function won(){
 scene('end');clearSave();flash();bay.deck(0);bay.render(.016)
 let pics=names.map((n,i)=>'<img alt="'+n+'" src="'+art(i)+'">').join('')
 panel('win','Tutto ritrovato!','<p>Dieci oggetti su dieci! <span id="winner"></span> chiude bene lo zaino e torna a casa con la mamma.</p><div class="prizes">'+pics+'</div><p>Immersioni &nbsp; <strong>'+(rescues+1)+'</strong></p>',[
  ['Gioca ancora',()=>askName(play,won),'sun'],['Menù',home]])
 label('winner',player)
}
function playFrame(dt){
 const d=bay.dive,ctrl=input.read(dt)
 const n=Math.ceil(dt/.025)||1
 for(let j=0;j<n;j++){
   const found=d.step(dt/n,ctrl)
   ctrl.pan=ctrl.tilt=0
   if(found){
    score++;audio.get();bay.view.spark(found.obj.position);message(names[found.i]+' nello zaino!',2.25,found.i);first=age;advice=0;remember()
    if(score===10){scene('finish');message('10 su 10! Ce l’hai fatta!',2.3,found.i);audio.splash();break}
   }
   if(d.air<=0){hud();rescue();return}
 }
 bay.swim(dt);audio.motion(dt,d.stroke,d.surface);hud()
 if(d.arrived){if(!d.surface)message('Destinazione raggiunta · '+d.arrived,2.4);d.arrived=null}
 if(d.started)underway+=dt
 if(mode==='swim'&&d.surface&&!surfaced){warned=false;show('toast',false);notice=0}
 surfaced=d.surface
 if(mode==='swim'&&!d.surface&&!warned&&d.air<20){warned=true;audio.warning();message('Poco ossigeno! È ora di risalire.',5)}
 else if(mode==='swim'&&!d.surface&&d.started&&!d.guide&&age-first>11&&!advice&&notice<=0){advice=1;message('Cerca un riflesso dorato tra le rocce o vicino ai pesci.',4)}
 else if(mode==='swim'&&score===1&&age-first>2.6&&age-first<2.8&&!d.guide&&notice<=0)message('Apri lo zaino per vedere cosa manca.',3.5)
}
function frame(now){
 requestAnimationFrame(frame)
 const dt=clamp((now-last)/1000,0,bay?.view.cpu ? (mode==='swim'?.19:.36) : .113);last=now
 if(dt<=0||modal||mode==='home'||document.hidden||!bay)return
 age+=dt;bay.tick(dt)
 if(notice>0){notice-=dt;if(notice<=0)show('toast',false)}
 if(mode==='swim')playFrame(dt)
 else if(mode==='intro'){
  if(age>11.38){startDive();return}
  show('caption');label('caption',bay.intro(age))
 }else if(mode==='rescue'){
  show('alarm',age<4.4)
  if(age>15.5){onBoard();return}
  show('caption');label('caption',bay.rescue(age,rescueAngle))
 }else if(mode==='finish'){
  bay.dive.velocity.set(0,0,0);bay.dive.stroke=0;bay.swim(dt)
  if(age>2.3){won();return}
 }
 bay.render(dt)
}
function toggleAudio(){
 silent=!audio.toggle();icon('audio',silent?'mute':'sound')
 $('audio').setAttribute('aria-label',silent?'Attiva suoni':'Disattiva suoni')
}
btn('air',toSurface);btn('atlas',atlas);btn('go',play);btn('explain',()=>help());btn('skip',startDive);btn('stop',pause);btn('bagBtn',inventory)
btn('close',()=>closed?.());btn('audio',toggleAudio)
$('dialog').onclick=e=>{if(e.target===$('dialog'))closed?.()}
show('full',!!document.fullscreenEnabled)
btn('full',async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{show('full',false)}
})
document.addEventListener('fullscreenchange',()=>{
 let full=!!document.fullscreenElement;icon('full',full?'shrink':'expand');$('full').setAttribute('aria-label',full?'Esci da schermo intero':'Schermo intero')
})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&getPlaying())pause()
 audio.rest(document.hidden);input.release()
})
let pendingResize=false
function viewport(){
 if(!bay||pendingResize)return
 pendingResize=true
 requestAnimationFrame(()=>{
  pendingResize=false;bay.view.resize()
  if(mode==='swim'){bay.swim(0,true)}
  if(mode!=='home')bay.render(.01)
 })
}
addEventListener('resize',viewport)
window.visualViewport?.addEventListener('resize',viewport)
window.visualViewport?.addEventListener('resize',fitKeyboard)
window.visualViewport?.addEventListener('scroll',fitKeyboard)
addEventListener('pageshow',viewport)
$('ocean').addEventListener('webglcontextlost',event=>{
 event.preventDefault()
 if(!bay)return
 if(mode==='swim')remember()
 panel('context','Grafica sospesa','<p>Riapri il gioco per tornare alla barca.</p>',[['Riapri',()=>location.reload(),'sun']])
})
window.addEventListener('contextmenu',e=>{if(e.target.tagName==='CANVAS')e.preventDefault()})
requestAnimationFrame(frame)
