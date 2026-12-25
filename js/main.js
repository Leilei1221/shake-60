/* 搖晃 60 秒：旅館房間地震（Quest 3 試作）
 * 眼鏡：WebXR immersive-vr。電腦／iPad：預覽，流程相同。不登入、不連線、不存任何資料。
 * 防暈：只有物品晃，視角絕不晃；移動一律淡出後定點換位置。 */
import * as THREE from 'three';
import {makeRoom,ROOM,HALL} from './room.js';
import {loadModels} from './models.js';
import {makePanel} from './panel.js';
import {makeHand} from './hands.js';
import {Q,END,DO,FOUND,SHOE,LOOK,REVIEW} from './content.js';

const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.xr.enabled=true;$('view').appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#0b1016');
const rig=new THREE.Group(),camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.03,40);camera.rotation.order='YXZ';camera.position.set(0,1.6,0);rig.add(camera);scene.add(rig);
const hemi=new THREE.HemisphereLight('#fff1dc','#8a7258',1.5);scene.add(hemi);
const spot=new THREE.SpotLight('#fff3d0',0,12,.5,.55,1.2);spot.target.position.set(0,0,-1);const beam=new THREE.Group();beam.add(spot,spot.target);camera.add(beam);  /* 一開始就放好，燈的數量不變，眼鏡不用中途重編著色器 */
const room=makeRoom(),panel=makePanel();scene.add(room.g,panel.g);loadModels(room.slots);
const veil=new THREE.Mesh(new THREE.SphereGeometry(.2,16,12),new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:0,side:THREE.BackSide,depthTest:false,depthWrite:false,fog:false}));veil.renderOrder=99;veil.visible=false;camera.add(veil);
/* 頭在煙裡變灰；快要踏出窗外變暗 */
const dim=new THREE.Mesh(veil.geometry,veil.material.clone());dim.renderOrder=98;dim.visible=false;dim.scale.setScalar(1.1);camera.add(dim);
const imgs={};for(const k of ['end_out','end_in']){imgs[k]=new Image();imgs[k].src=`assets/${k}.webp`;}

/* ---------- 聲音 ---------- */
let ac=null,rum=null,alarmOn=true,alarming=false,nextBeep=0;
function audio(){if(ac){ac.resume();return;}try{ac=new AudioContext();const n=ac.sampleRate*3,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=(v+(Math.random()*2-1)*.03)/1.012;d[i]=v*3;}const s=ac.createBufferSource(),f=ac.createBiquadFilter();s.buffer=b;s.loop=true;f.type='lowpass';f.frequency.value=170;rum=ac.createGain();rum.gain.value=0;s.connect(f).connect(rum).connect(ac.destination);s.start();}catch(e){ac=null;}}
function tone(f,t0=0,len=.12,vol=.15,type='sine'){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+t0;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+len+.02);}
const good=()=>{tone(660);tone(880,.12,.2);},bad=()=>tone(220,0,.3),rumble=v=>{if(rum)rum.gain.setTargetAtTime(v,ac.currentTime,.4);};

/* ---------- 動畫 ---------- */
const anims=new Set();let gen=0;
function anim(sec,fn,end){const a={t:0,sec,fn,end};anims.add(a);return a;}
const wait=(sec,end)=>anim(sec,()=>{},end);

/* ---------- 狀態 ---------- */
let active=false,mode='idle',cur=null,side=1,door='safe',wrongs=0,started=0,noCrouch=false,standH=1.6,timer=0,late=false,forced=null,opts={},retry=0,hold=null,stepT=0,freeT=0;
let seen={},back=null,noted='',lookT=0,slipT=0,slipDone=false,skipHigh=false,outSmoke=false,E=null,endKind='out';
let has={shoes:false,torch:false},holdT=0,touchT=0,rigY=0,under=false,where='mid';
const xr=()=>renderer.xr.isPresenting,headPos=()=>camera.getWorldPosition(V()),crouched=()=>noCrouch?crouchBtn:camera.position.y<standH*.7;
let crouchBtn=false;
const SPOT={mid:[-.1,.5],desk:[-.42,-.25],items:[-.3,.15],under:[-1.2,-.42],door:[-.5,-1.55],window:[-1.2,1.5],bathdoor:[1.1,1.45],out:[-2.36,1.5],hall:[ROOM.doorX,-2.72],bath:[1.1,3.25],end:[0,-3.26]};
function place(name){where=name;room.sign.visible=name!=='hall';room.ext.out.visible=name!=='hall'&&name!=='end';room.hall.visible=name!=='window'&&name!=='out';  /* 從窗戶斜看出去，不能看到走廊飄在外面 */const p=SPOT[name].slice();if(name==='end')p[0]=opts.endSide*(HALL.x-.85);under=name==='under';rig.position.set(p[0]-camera.position.x,0,p[1]-camera.position.z);if(!xr()){rig.position.set(p[0],0,p[1]);camera.position.x=camera.position.z=0;}rigY=under?.56-(noCrouch?camera.position.y:Math.min(camera.position.y,standH*.7)):0;rig.position.y=rigY;panelAt=null;scene.fog=name==='hall'?new THREE.Fog('#05070a',.8,5.2):null;}
/* 淡出 → 換位置 → 淡入 */
function go(name,look,then){const my=gen;veil.visible=true;anim(.28,k=>{veil.material.opacity=k;},()=>{if(my!==gen)return;place(name);if(!xr()&&look!==undefined){camera.rotation.set(look[1]||0,look[0],0);}then&&then(true);anim(.35,k=>{veil.material.opacity=1-k;},()=>{veil.visible=false;});});}
const lookAt=(x,z)=>Math.atan2(-x,-z);
const touch=k=>((xr()&&!noCrouch)||!DO[k+'touch']?DO[k]:DO[k+'touch']);

/* ---------- 說明板內容 ---------- */
const tagOf=q=>`${q.no}　${q.name}`;
function ask(id){cur=id;mode='ask';const q=Q[id];late=false;timer=id==='q1'?q.limit:0;holdT=touchT=0;showAsk();}
function showAsk(){const q=Q[cur],d={tag:tagOf(q),body:q.scene,stem:q.stem+(q.limit&&!late?`（限時 ${q.limit} 秒）`:'')};
  if(cur==='q7a'){d.act=touch(seen.map?'q7a':'side');d.btns=[{id:'o2',t:q.opts[2].t}];}else d.btns=q.opts.map((o,i)=>({id:'o'+i,k:'ABC'[i],t:o.t}));panel.set(d);}
/* 請學生動手做 */
function act(text,id=cur,extra={}){mode='do';const q=Q[id];panel.set({tag:q?tagOf(q):'',body:extra.body,act:text,btns:extra.btns});}
function choose(i){const q=Q[cur],o=q.opts[i];if(o.ok){good();mode='do';doStep();return;}
  wrongs++;bad();mode='wrong';room.stopShake();rumble(0);const sev=!!o.sev;
  const show=()=>panel.set({tag:sev?'這個選擇很危險':'再想一下',tagColor:'#ff9d7a',result:o.r,ex:q.ex,btns:[{id:sev?'again':'cont',t:sev?'從這一題重來':cur==='q7a'&&i===1?'折返，往另一邊走':'知道了，繼續',main:1},...(sev||(cur==='q7a'&&i===1)?[RELOOK]:[])]});
  if(cur==='q6'&&i===0&&door==='safe')door='smoke';
  if(cur==='q6'&&i===0){room.S.wisp=0;anim(.4,k=>{room.door.rotation.y=k*1.45;});room.S.smoke=1;room.S.leak=1;}
  if(cur==='q7a'&&i===1){opts.endSide=-side;go('end',[lookAt(-side,0),-.2],show);return;}
  if(cur==='q7a'&&i===2)room.S.smoke=.22;
  show();}
const RELOOK={id:'look',t:'回到剛入住，再看一次房間'};
function onWrongDone(id){
  if(id==='look'){back=cur;setup('checkin');return;}
  if(id==='again'){setup(cur);return;}
  if(cur==='q1'){room.startShake();rumble(.5);}if(cur==='q2'){room.startShake();rumble(.5);}
  if(cur==='q7a'){room.S.smoke=0;if(where==='end')go('hall',[0,-.6],()=>doStep());else doStep();return;}
  doStep();}
function doStep(){holdT=touchT=0;mode='do';
  if(cur==='q1'){if(noCrouch){underDesk();return;}act(xr()?DO.q1:DO.q1touch);}
  if(cur==='q2')act(touch('q2'));
  if(cur==='q4')act(touch('q4'));
  if(cur==='q6')act(touch('q6'));
  if(cur==='q7a')act(touch(seen.map?'q7a':'side'));
  if(cur==='q7b')go('door',[0,-.35],free);}

/* ---------- 每一題的場景：每次都從頭把世界擺好，重來也用同一套 ---------- */
function reset(){pointers.forEach(p=>{p.held=null;});room.S.smoke=room.S.wisp=room.S.leak=room.S.hot=room.S.fill=0;room.bath.visible=false;hold=null;room.S.sm=0;room.stopShake();room.S.amp=0;rumble(0);alarming=false;room.home();room.door.rotation.y=0;room.stairDoor.position.z=0;has={shoes:false,torch:false};camera.add(beam);beam.position.set(.15,-.1,0);beam.rotation.set(0,0,0);spot.intensity=0;setLight(false);room.setAfter(false);room.arrows.forEach(a=>{a.o.visible=false;});room.legM.emissive.set('#000');room.mapG.visible=false;zoomMap(1);retry=0;E=null;dim.visible=cap.visible=false;noted='';lookT=slipT=0;}
function setLight(dark){room.setDark(dark);hemi.intensity=dark?.5:1.5;hemi.color.set(dark?'#8fb0dd':'#fff1dc');}
function giveTorch(ptr){has.torch=true;if(ptr?.kind==='xr'&&ptr.src?.handedness)torchHand=ptr.src.handedness;spot.intensity=11;room.torchLens.material.color.set('#fff6d8');room.torch.visible=xr();if(!xr()){camera.add(beam);beam.position.set(.15,-.1,0);beam.rotation.set(0,0,0);}}
function setup(id){
  gen++;anims.clear();mode='move';cur=id;const my=gen,o0=veil.visible?veil.material.opacity:0;veil.visible=true;
  anim(.3*(1-o0)+.02,k=>{veil.material.opacity=o0+(1-o0)*k;},()=>{if(my!==gen)return;reset();build(id);anim(.35,k=>{veil.material.opacity=1-k;},()=>{veil.visible=false;});});
}
function build(id){
  const my=gen;crouchBtn=id==='q2';if(!xr())camera.position.y=id==='q2'?.95:1.6;
  const go=(name,look,then)=>{place(name);if(!xr())camera.rotation.set(look[1]||0,look[0],0);then();};const after=()=>{setLight(true);room.setAfter(true);room.lighter.visible=true;};
  const equipped=()=>{after();has.shoes=true;room.shoes.visible=false;giveTorch();alarming=true;};
  if(id==='checkin'){room.mapG.visible=true;room.bag.position.set(-1.3,0,-1.72);room.bag.rotation.y=.5;go('door',[Math.PI,-.12],()=>{mode='checkin';panel.set({tag:'入住',title:'搖晃 60 秒',body:DO.checkin,act:byHand()?DO.walktouch:DO.walk,btns:[BAG]});});return;}
  if(id==='q1'){mode='calm';standH=xr()?Math.max(1.0,camera.position.y):1.6;go('desk',[lookAt(-.7,-.75),-.3],()=>{panel.set({tag:'晚上 9 點',body:DO.calm});wait(3,()=>{if(my!==gen)return;room.startShake();rumble(.5);shakePulse();ask('q1');});});return;}
  if(id==='q2'){go('under',[lookAt(.75,-.75),-.12],()=>{room.startShake();rumble(.5);room.S.ts=4;room.legM.emissive.set('#8a6500');ask('q2');});return;}
  if(id==='q4'){mode='calm';go('items',[lookAt(-.5,-.2),-.95],()=>{after();ask('q4');});return;}
  if(id==='q6'){mode='calm';go('door',[0,-.35],()=>{equipped();if(door==='smoke')room.S.wisp=1;ask('q6');});return;}
  if(id==='q7a'){go('hall',[0,-.6],()=>{equipped();hallLight();room.arrows.forEach(a=>{a.o.visible=true;});ask('q7a');});return;}
  if(id==='qw'){go('end',[lookAt(side,0),-.3],()=>{equipped();hallLight();tempt();});return;}
  if(id==='q7b'){go('door',[0,-.05],()=>{equipped();showFound();free();});return;}
  if(id==='q8'){go('window',[Math.PI/2,-.12],()=>{equipped();startWindow();});return;}
}
function hallLight(){hemi.intensity=.5;room.setMoon(false);}
function shakePulse(){const my=gen;(function p(){if(my!==gen||!room.S.shake)return;pointers.forEach(q=>pulse(q,.35,120));wait(.25,p);})();}

/* ---------- 動作完成 ---------- */
function underDesk(){if(!(cur==='q1'&&(mode==='ask'||mode==='do')))return;good();mode='move';setup('q2');}
function heldEnough(){good();mode='move';const my=gen;room.stopShake();rumble(0);setLight(true);room.legM.emissive.set('#000');panel.set({tag:'搖晃停了',body:Q.q2.ex});wait(3.2,()=>{if(my===gen)setup('q4');});}
function takeItem(k,ptr){
  if(cur!=='q4'||(mode!=='ask'&&mode!=='do'))return;
  if(k==='lighter'){if(mode==='ask')choose(1);return;}
  if(mode==='ask')mode='do';
  if(k==='slip'){slipT=performance.now();if(!slipDone){slipDone=true;wrongs++;}bad();bob(room.slip);panel.set({tag:tagOf(Q.q4),result:SHOE.slip,act:has.torch?'還差鞋子。':touch('q4')});return;}
  has[k]=true;good();if(k==='shoes')room.shoes.visible=false;else giveTorch(ptr);
  if(has.shoes&&has.torch){mode='move';const my=gen;wait(.8,()=>{if(my!==gen)return;alarming=true;panel.set({tag:'火警！',tagColor:'#ff9d7a',body:Q.q4.ex,act:DO.alarm});wait(5,()=>{if(my===gen)setup('q6');});});}
  else act(has.shoes?'還差手電筒。':'還差鞋子。','q4',{body:has.shoes?SHOE.ok:undefined});}
function showFound(){if(door==='smoke')room.S.wisp=1;if(door==='hot')room.S.hot=1;}
function doorTouched(){if(cur!=='q6')return;good();
  if(door!=='safe'){mode='move';showFound();if(door==='hot')pointers.forEach(p=>pulse(p,1,500));const my=gen;panel.set({tag:tagOf(Q.q6),tagColor:'#ff9d7a',result:FOUND[door],ex:Q.q6.ex});wait(4.5,()=>{if(my===gen)free();});return;}
  mode='open';panel.set({tag:tagOf(Q.q6),body:Q.q6.ex,act:touch('q6ok')});}
function openDoor(){mode='move';const my=gen;tone(180,0,.5,.05,'triangle');anim(1.8,k=>{room.door.rotation.y=k*1.45;},()=>{if(my!==gen)return;wait(.9,()=>{if(my===gen)setup('q7a');});});}
/* ---------- 第 7 題（門燙／門縫有煙）：沒有選項卡，用動作決定 ---------- */
function free(){cur='q7b';stepT=freeT=0;mode='do';const q=Q.q7b;panel.set({tag:tagOf(q),body:retry?undefined:FOUND[door],stem:retry?undefined:q.stem,act:byHand()?DO[retry?'sealedtouch':'freetouch']:DO[retry?'sealed':'free']});}
/* 可以用點的去別的地方：螢幕預覽、不方便蹲下或走動；戴眼鏡時 15 秒沒踏步也開放，免得空間不夠而卡住 */
const byHand=()=>!xr()||noCrouch,canPoint=()=>doing('q7b')&&where==='door'&&(byHand()||freeT>15);
function takeTowel(ptr){tone(520,0,.08,.1);if(ptr.kind!=='xr'||noCrouch){seal();return;}hold={k:'towel',ptr,o:room.towel};act(DO.towel);}
function seal(){hold=null;retry=1;good();mode='move';const t=room.towel;room.g.attach(t);const a=t.position.clone(),r=t.quaternion.clone(),b=V(ROOM.doorX,.06,ROOM.n+.1),o=new THREE.Quaternion(),s=t.scale.x,my=gen;anim(.5,k=>{t.position.lerpVectors(a,b,k);t.quaternion.slerpQuaternions(r,o,k);t.scale.set(s+(1.02-s)*k,1,1);},()=>{room.S.wisp=0;if(my===gen)free();});}
function goWindow(){mode='move';if(hold){hold=null;room.rackTowel();}go('window',[lookAt(-.8,0),-.6],()=>{if(retry){good();act(DO.phone);return;}
  tone(330,0,.2,.1);mode='wrong';panel.set({tag:'再想一下',tagColor:'#ff9d7a',result:Q.q7b.early,ex:Q.q7b.ex,btns:[{id:'cont',t:'回到門邊，塞住門縫',main:1}]});});}
function fail7(k){const my=gen;wrongs++;mode='move';if(hold){hold=null;room.rackTowel();}
  const show=()=>{if(my!==gen)return;mode='wrong';panel.set({tag:'逃生失敗',tagColor:'#ff9d7a',result:Q.q7b.bad[k],ex:Q.q7b.ex,btns:[{id:'again',t:'從這一題重來',main:1},RELOOK]});};
  if(k==='door'){bad();room.S.wisp=0;room.S.smoke=room.S.leak=1;anim(.5,q=>{room.door.rotation.y=q*1.45;},()=>wait(1,show));return;}
  go('bath',[0,-.8],()=>{room.bath.visible=true;room.S.wisp=0;panel.set({tag:tagOf(Q.q7b),act:DO.bath});tone(120,0,.25,.15,'triangle');wait(1.2,()=>{if(my!==gen)return;bad();anim(4,q=>{room.S.fill=.05+q*.95;hemi.intensity=.95-q*.6;},show);});});}
function takePhone(ptr){tone(520,0,.08,.1);if(ptr.kind!=='xr'){call119();return;}hold={k:'phone',ptr,o:room.phone};act(DO.ear);}
function call119(){hold=null;good();mode='move';room.screen.material.color.set('#5dffa5');[0,.5,1].forEach(t=>tone(440,t,.3,.08));const my=gen;panel.set({tag:'119',tagColor:'#ff9d7a',title:'「我在 606 號房，在 6 樓！」',body:Q.q7b.ex});wait(5,()=>{if(my!==gen)return;if(skipHigh)finish('in');else setup('q8');});}
/* 頭朝向的目標（窗邊或浴室），並且真的往那邊踏出約一步 */
function gazeGoal(list){const h=headPos(),d=camera.getWorldDirection(V()).setY(0);if(d.lengthSq()<1e-4)return null;d.normalize();let best=null,bc=Math.cos(.42);for(const [hit,run] of list){const u=hit.getWorldPosition(V()).sub(h).setY(0).normalize(),c=u.dot(d);if(c>bc){bc=c;best={hit,run,u};}}return best;}
function stepTo(list,dt){if(noCrouch)return null;const g=gazeGoal(list);if(!g){stepT=0;return null;}const h=headPos(),s=where==='end'?[opts.endSide*(HALL.x-.85),SPOT.end[1]]:SPOT[where],m=V(h.x-s[0],0,h.z-s[1]);if(m.length()>.4&&m.dot(g.u)>.34){stepT+=dt;if(stepT>.35){stepT=0;g.run();return null;}}else stepT=0;return g.hit;}
function bodyTick(dt){freeT+=dt;
  if(hold){const w=graspOf(hold.ptr);if(ready(hold.ptr)){hold.o.position.copy(w);if(!isHand(hold.ptr))hold.o.quaternion.setFromRotationMatrix(hold.ptr.obj.matrixWorld);}if(hold.k==='towel'&&w.y<.45&&Math.abs(w.z-ROOM.n)<.5&&Math.abs(w.x-ROOM.doorX)<.7){pulse(hold.ptr,.6,120);seal();return null;}if(hold.k==='phone'&&w.distanceTo(headPos())<.22){call119();return null;}}
  return where==='door'?stepTo([[room.winHit,goWindow],[room.bathHit,()=>fail7('bath')]],dt):null;}
/* 走廊：轉身看左或右，往那邊踏出一步 */
function hallTick(dt){if(noCrouch)return null;const d=camera.getWorldDirection(V()).setY(0).normalize(),s=Math.abs(d.x)>.8?Math.sign(d.x):0;if(!s){stepT=0;return null;}const a=room.arrows.find(q=>q.s===s);if((headPos().x-SPOT.hall[0])*s>.35){stepT+=dt;if(stepT>.35){stepT=0;goSide(s);return null;}}else stepT=0;return a.hit;}
function goSide(s){if(cur!=='q7a'||(mode!=='ask'&&mode!=='do'))return;if(s!==side){choose(1);return;}good();mode='move';opts.endSide=side;room.arrows.forEach(a=>{a.o.visible=false;});go('end',[lookAt(side,0),-.3],()=>{const my=gen;panel.set({tag:tagOf(Q.q7a),body:Q.q7a.ex,act:DO.stairs});wait(4,()=>{if(my===gen)tempt();});});}
/* 第 8 題（安全梯門口）：回頭拿東西，還是推門離開 */
function tempt(){cur='qw';mode='stairs';stepT=0;tone(330,0,.15,.1);const q=Q.qw;panel.set({tag:tagOf(q),body:q.scene,stem:q.stem,act:touch('qw'),btns:byHand()?[{id:'back',t:'回去拿錢包和手機'},{id:'exit',t:'推開安全梯的門'}]:undefined});}
function goBack(){if(mode!=='stairs')return;wrongs++;mode='move';go('hall',[lookAt(side,0),-.1],()=>{bad();room.S.smoke=1;mode='wrong';panel.set({tag:'這個選擇很危險',tagColor:'#ff9d7a',result:Q.qw.back,ex:Q.qw.ex,btns:[{id:'again',t:'從這一題重來',main:1}]});});}
function exit(){if(mode!=='stairs')return;mode='move';good();const my=gen;tone(180,0,.4,.05,'triangle');panel.set({tag:tagOf(Q.qw),body:Q.qw.ex,act:Q.qw.go});wait(5,()=>{if(my===gen)finish('out');});}

/* ---------- 入住：自由觀察。看過什麼默默記下來，當下不評分 ---------- */
const BAG={id:'ready',t:'把行李放到床邊',main:1},X=room.ext,WX=-ROOM.w/2;
const SEE={map:{spot:'door',look:[0,-.03],at:V(-.37,1.5,-2.27)},desk:{spot:'desk',look:[lookAt(-.85,-.05),-.5],at:V(-1.27,.7,-.3)},win:{spot:'window',look:[Math.PI/2,-.1],at:V(-1.7,1.45,1.3)},gear:{spot:'window',look:[lookAt(-.25,.6),-.55],at:V(-1.5,.5,2.1)},bath:{spot:'bathdoor',look:[Math.PI,-.72],at:V(1.1,.5,2.25)}};
function zoomMap(k){room.mapG.scale.setScalar(k);room.mapG.position.set(.48*(1-k),1.5*(1-k),0);}
function visit(k){const s=SEE[k];if(where===s.spot){if(!xr())camera.rotation.set(s.look[1],s.look[0],0);note(k);return;}mode='move';stepT=lookT=0;noted='';cap.visible=false;zoomMap(1);go(s.spot,s.look,()=>{mode='checkin';if(!xr())note(k);});}
function note(k){if(noted===k)return;noted=k;seen[k]=1;tone(520,0,.08,.08);if(k==='map'){cap.visible=false;anim(.4,q=>zoomMap(1+.3*q));setPanel({tag:'606 號房',btns:[BAG]});epoch++;return;}setPanel({tag:'606 號房',body:LOOK[k].t,btns:[BAG]});epoch++;caption(k);}
/* 眼鏡裡：說明浮在東西旁邊，選單留在原地不動 */
const capC=document.createElement('canvas');capC.width=1024;capC.height=130;const capT=new THREE.CanvasTexture(capC);capT.colorSpace=THREE.SRGBColorSpace;const cap=new THREE.Mesh(new THREE.PlaneGeometry(.72,.0914),new THREE.MeshBasicMaterial({map:capT,transparent:true,depthTest:false,fog:false,toneMapped:false}));cap.renderOrder=19;cap.visible=false;scene.add(cap);
function caption(k){if(!xr())return;const c=capC.getContext('2d'),t=LOOK[k].t;c.clearRect(0,0,1024,130);c.font='700 56px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';const w=Math.min(1024,c.measureText(t).width+70);c.fillStyle='rgba(16,27,38,.93)';c.beginPath();c.roundRect((1024-w)/2,0,w,130,34);c.fill();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.fillText(t,512,68,990);capT.needsUpdate=true;
  const h=headPos(),d=SEE[k].at.clone().sub(h),l=d.length();cap.position.copy(h).addScaledVector(d.normalize(),Math.min(.85,l*.8));cap.position.y+=.16;cap.lookAt(h);const u=panelAt?panelAt.clone().sub(h).normalize():null;cap.visible=!u||u.angleTo(d)>.75;  /* 選單就在旁邊時不重複顯示 */}
function bob(o){const y=o.position.y;anim(.9,k=>{o.position.y=y+Math.sin(k*Math.PI)*.16;});}
function peek(k,o){if(performance.now()-slipT<1500)return;slipT=performance.now();seen[k]=1;tone(520,0,.08,.08);bob(o);}
function putBag(){if(mode!=='checkin')return;mode='move';good();const b=room.bag,a=b.position.clone(),r=b.rotation.y,my=gen;anim(.7,k=>{b.position.lerpVectors(a,V(.3,0,.95),k);b.rotation.y=r+(-Math.PI/2-r)*k;},()=>{if(my!==gen)return;const to=back||'q1';back=null;setup(to);});}
function exploreTick(dt){const d=camera.getWorldDirection(V()),h=headPos();let b=null,bc=Math.cos(.3);for(const k in SEE)if(SEE[k].spot===where){const c=SEE[k].at.clone().sub(h).normalize().dot(d);if(c>bc){bc=c;b=k;}}
  lookT=b&&b!==noted?lookT+dt:0;if(lookT>.8){lookT=0;note(b);}
  return xr()?stepTo(['map','desk','win','bath'].filter(k=>SEE[k].spot!==where).map(k=>[HIT[k],()=>visit(k)]),dt):null;}
const HIT={map:room.doorHit,desk:room.deskHit,win:room.winHit,bath:room.bathHit};

/* ---------- 第 8 題：窗邊抉擇。等待求救、用緩降機，或跳下去，都用身體做 ---------- */
const q8=()=>cur==='q8'&&mode==='do'&&!!E,W8=Q.q8;
function startWindow(){retry=1;const t=room.towel;room.g.attach(t);t.position.set(ROOM.doorX,.06,ROOM.n+.1);t.rotation.set(0,0,0);t.scale.set(1.02,1,1);room.lighter.visible=false;
  E={t:0,hz:0,openT:0,wave:0,sig:0,truck:-1,stage:'in',box:0,arm:0,hung:0,lock:0,reel:0,worn:0,tight:0,looked:0,wx:null,tog:0};X.winS.out=outSmoke?1:0;mode='do';say({body:W8.scene,act:touch('q8')});}
function say(d){panel.set({tag:tagOf(W8),...d,btns:byHand()?btns8():undefined});}
/* 不方便走動或在螢幕上玩：同樣的動作用按鈕做 */
function btns8(){if(E.stage==='out')return [{id:'a_go',t:'面向牆壁，開始下降',main:1}];if(E.stage!=='in')return undefined;const b=[],p=(id,t)=>b.push({id:'a_'+id,t});
  if(E.ready){p('help','打開窗戶，伸手給消防員');return b;}
  if(!E.hung)p('sash',X.winS.openTo?'把窗戶關上':'推開窗戶');if(!E.sig)p('wave','朝窗外揮手電筒');
  if(!E.box)p('box','打開角落的箱子');else if(!E.arm)p('arm','把支架拉出去');else if(!E.hung)p('hang','掛上掛勾');
  else{if(!E.lock)p('lock','鎖緊接口');if(!E.reel)p('reel','往下看，丟下繩盤');if(!E.worn)p('loop','套上安全索');else{if(!E.tight)p('tight','束緊安全索');p('exit','爬出窗外');}}
  if(!E.worn)p('jump','直接往下跳');return b;}
function do8(k,ptr){if(!q8())return;const S=X.winS;
  if(k==='sash'){if(performance.now()-E.tog<1200)return;E.tog=performance.now();S.openTo=S.openTo?0:1;tone(S.openTo?300:240,0,.25,.06,'triangle');if(!S.openTo)E.openT=0;say(S.openTo&&S.out>.5?{result:W8.bad.smoke}:{act:touch('q8')});return;}
  if(k==='wave'){E.sig=E.t+.01;good();say({result:W8.seen});return;}
  if(k==='box'){E.box=1;X.openBox();tone(260,0,.2,.08,'triangle');say({act:W8.steps[S.openTo?1:0]});return;}
  if(k==='arm'){if(!S.openTo){say({act:W8.steps[0]});return;}
    if(S.out>.5){wrongs++;bad();X.gearHome();S.out=1;S.openTo=S.open=1;E.box=0;E.openT=0;E.tog=0;say({result:W8.bad.down});return;}
    E.arm=1;S.armTo=1;tone(300,0,.3,.06,'triangle');say({act:W8.steps[1]});return;}
  if(k==='hang'){E.hung=1;good();const a=X.dev.position.clone();anim(.5,q=>{X.dev.position.lerpVectors(a,X.tip,q);});say({act:W8.steps[1]});return;}
  if(k==='lock'){E.lock=1;tone(900,0,.05,.12,'square');tone(700,.1,.05,.12,'square');anim(.4,q=>{X.nut.rotation.y=q*6;X.nut.position.y=-.015-.02*q;});say({act:W8.steps[E.reel?3:2]});return;}
  if(k==='reel'){if(xr()&&!noCrouch&&!E.looked){say({act:W8.steps[2]});E.tog=performance.now();return;}E.reel=1;X.drop();tone(200,0,.5,.08,'triangle');say({act:W8.steps[3]});return;}
  if(k==='loop'){if(ptr&&ptr.kind==='xr'&&!noCrouch){hold={k:'loop',ptr,o:X.loop};tone(520,0,.08,.1);say({act:DO.loop});return;}wear();return;}
  if(k==='tight'){E.tight=1;tone(900,0,.05,.12,'square');X.loop.scale.set(.82,1,.82);say({act:DO.step});return;}
  if(k==='exit'){goOut();return;}if(k==='go'){descend(0);return;}
  if(k==='help'){good();S.openTo=1;finish('in');return;}
  if(k==='jump')fail8(S.truck>.2?'mat':'jump');}
function wear(){hold=null;E.worn=1;good();say({act:W8.steps[3]});}
function goOut(){if(!E.lock||!E.tight||!E.reel){bad();say(!E.lock?{result:W8.lock,act:W8.steps[1]}:!E.reel?{act:W8.steps[2]}:{result:W8.tight,act:W8.steps[3]});return;}
  mode='move';good();go('out',[-Math.PI/2,-.1],()=>{E.stage='out';dim.visible=false;mode='do';say({act:DO.wall});});}
/* 下降：淡出換樓層，不做連續下墜 */
const FLOORS=[-5.3,-10.2,X.GROUND];
function descend(i){const my=gen;mode='move';E.stage='down';veil.visible=true;anim(.4,k=>{veil.material.opacity=k;},()=>{if(my!==gen)return;rig.position.y=rigY=FLOORS[i];panelAt=null;const last=i===2;if(last){good();E.stage='ground';panel.set({tag:tagOf(W8),body:END.down.text});}else say({act:W8.steps[4]});
  anim(.4,k=>{veil.material.opacity=1-k;},()=>{veil.visible=false;if(my!==gen)return;mode='do';E.hop=i;E.hopT=0;E.up=0;});});}
/* 腳離開窗台之前就變暗，不做墜落畫面 */
function fail8(k){const my=gen;wrongs++;bad();mode='move';hold=null;veil.visible=true;anim(k==='smoke'?.8:.35,q=>{veil.material.opacity=q;},()=>{if(my!==gen)return;X.gearHome();dim.visible=false;E=null;place('window');if(!xr())camera.rotation.set(-.12,Math.PI/2,0);mode='wrong';panel.set({tag:'這個選擇很危險',tagColor:'#ff9d7a',result:W8.bad[k],ex:W8.ex,btns:[{id:'again',t:'從這一題重來',main:1},RELOOK]});anim(.6,q=>{veil.material.opacity=1-q;},()=>{veil.visible=false;});});}
function shade(c,o){dim.visible=o>.01;dim.material.color.set(c);dim.material.opacity=o;}
let siren=0,fog8=0;
function windowTick(dt,now){const S=X.winS,h=headPos(),d=camera.getWorldDirection(V()),body=xr()&&!noCrouch;
  if(E.worn){const f=V(d.x,0,d.z).normalize();X.loop.position.set(h.x,h.y-.42,h.z);X.loop.rotation.y=Math.atan2(-f.x,-f.z);X.chestHit.position.set(h.x+f.x*.24,h.y-.42,h.z+f.z*.24);}else X.chestHit.position.y=-50;
  X.tether(!!E.hung&&E.stage!=='ground');
  if(E.stage==='out'){if(body&&d.x>.6&&pointers.some(p=>ready(p)&&Math.max(tipOf(p).x,graspOf(p).x)>WX-.13-.15))descend(0);return;}
  if(E.stage==='down'){const up=body&&pointers.some(p=>ready(p)&&tipOf(p).y>h.y+.12);if(up!==!!E.up){E.up=up;if(up)bad();say(up?{result:W8.hands}:{act:W8.steps[4]});}if(!up){E.hopT+=dt;if(E.hopT>2.4)descend(E.hop+1);}return;}
  if(E.stage==='ground'){E.hopT+=dt;if(E.hopT>4){mode='move';finish('down');}return;}
  /* 房間裡的煙慢慢往下積；正在操作緩降機時先停住 */
  const busy=E.hung;if(!busy)E.t+=dt;const inn=S.out>.5&&S.open>.3;if(inn&&!busy)E.hz+=dt/14;const top=body&&!busy?1:.5;S.haze+=(Math.min(top,E.t/48+E.hz)-S.haze)*Math.min(1,dt*1.5);
  const deep=body&&h.y>2.5-S.haze*1.1+.05&&h.x>WX;fog8+=((deep?.5:0)-fog8)*Math.min(1,dt*2);if(deep){E.lowT=(E.lowT||0)+dt;if(E.lowT>1.2&&!E.lowSaid){E.lowSaid=1;say({act:DO.low});}}else{E.lowT=0;if(E.lowSaid===1){E.lowSaid=2;}}
  if(inn){E.openT+=dt;if(E.openT>15){fail8('smoke');return;}}
  /* 拿著手電筒朝窗外揮 */
  if(body&&!E.sig){const p=pointers.find(q=>q.kind==='xr'&&q.src?.handedness===torchHand)||pointers[0];if(ready(p)){const w=graspOf(p),b=V(0,0,-1).applyQuaternion(beam.quaternion);if(E.wx&&b.x<-.35){const v=w.distanceTo(E.wx);if(v/dt>.35&&v<.4)E.wave+=v;}E.wx=w;E.wave=Math.max(0,E.wave-dt*.15);if(E.wave>1.3)do8('wave');if(!q8())return;}else E.wx=null;}
  const thru=h.y+d.y/Math.min(-.01,d.x)*(WX-.1-h.x);  /* 視線要穿過窗口，低頭看繩盤不算 */
  if(d.y<-.5&&d.x<-.25&&S.open>.5&&(h.x<WX+.25||(thru>.9&&d.y<-.62))){E.lk=(E.lk||0)+dt;if(E.lk>.4)E.looked=1;}else E.lk=0;
  if(hold&&hold.k==='loop'){const w=graspOf(hold.ptr);if(ready(hold.ptr))hold.o.position.copy(w);if(w.y>h.y+.02&&Math.hypot(w.x-h.x,w.z-h.z)<.4)wear();}
  /* 消防隊：揮手電筒會早一點被看見；一直等也會到 */
  if(S.truck===0&&!busy&&((E.sig&&E.t-E.sig>4)||E.t>50)){S.truck=.001;say({result:`消防隊到了！擴音器喊：「${W8.shout}」`});}
  if(S.truck>0&&S.truck<1&&!busy){S.truck=Math.min(1,S.truck+dt/22);if(S.truck>.6&&S.out>.15)S.out=Math.max(.15,S.out-dt*.12);if(alarmOn&&S.truck<.35&&now>siren){siren=now+1000;tone(960,0,.45,.05,'triangle');tone(720,.5,.45,.05,'triangle');}if(S.truck>=1){E.ready=1;good();say({act:DO.ladder});}}
  /* 往窗外踏出去 */
  let dark=0;if(body&&S.open>.5&&!E.ready){if(E.worn){if(h.x<WX+.02&&!E.block){E.block=1;goOut();if(!q8())return;}else if(h.x>WX+.15)E.block=0;}else{dark=Math.min(1,Math.max(0,(WX-.02-h.x)/.23));if(dark>=1){do8('jump');return;}}}
  dark>.01?shade('#000',dark*.95):shade('#6d6d6d',fog8);}
function finish(k){endKind=k;const e=END[k],my=gen;mode='move';veil.visible=true;anim(.5,q=>{veil.material.opacity=q;},()=>{if(my!==gen)return;reset();place('mid');mode='end';const s=Math.round((performance.now()-started)/1000),n=Math.max(1,3-wrongs);
  panel.set({img:imgs[e.img],title:`${e.title}　${'★'.repeat(n)}${'☆'.repeat(3-n)}`,body:e.text,ex:END.more,tag:`用時 ${Math.floor(s/60)} 分 ${s%60} 秒，選錯 ${wrongs} 次`,btns:[{id:'review',t:'看看你入住時注意到什麼',main:1},{id:'replay',t:'再玩一次（逃生圖會換）'}],stop:true});good();if(!xr())camera.rotation.set(0,0,0);const g2=gen;anim(.5,q=>{if(g2===gen)veil.material.opacity=1-q;},()=>{veil.visible=false;});});}
function review(){const n=k=>LOOK[k].n,y=Object.keys(LOOK).filter(k=>seen[k]),x=Object.keys(LOOK).filter(k=>!seen[k]);panel.set({tag:'回顧',body:y.length?REVIEW.yes+y.map(n).join('、')+'。':undefined,result:x.length?REVIEW.no+x.map(n).join('、')+'。':undefined,ex:REVIEW.tip,btns:[{id:'replay',t:'再玩一次（逃生圖會換）',main:1}],stop:true});}
function newRound(){seen={};back=null;slipDone=false;outSmoke=forced?.out??Math.random()<.5;wrongs=0;started=performance.now();side=forced?.side||(Math.random()<.5?-1:1);door=forced?.door||['safe','hot','smoke'][Math.floor(Math.random()*3)];room.setSide(side);setup('checkin');}

/* ---------- 可以點的東西 ---------- */
const doing=q=>cur===q&&mode==='do',asking=q=>cur===q&&(mode==='ask'||mode==='do');
const items=[
  {hit:room.shoeHit,on:()=>asking('q4')&&!has.shoes,act:p=>takeItem('shoes',p)},
  {hit:room.slipHit,on:()=>asking('q4')&&!has.shoes&&performance.now()-slipT>2500,act:p=>takeItem('slip',p)},
  {hit:room.torchHit,on:()=>asking('q4')&&!has.torch,act:p=>takeItem('torch',p)},
  {hit:room.lighterHit,on:()=>asking('q4')&&mode==='ask',grip:true,act:()=>takeItem('lighter')},
  {hit:room.doorHit,far:true,on:()=>doing('q6')&&(!xr()||noCrouch),act:doorTouched},
  {hit:room.doorHit,far:true,on:()=>mode==='open',act:openDoor},
  {hit:room.handleHit,on:()=>mode==='open',act:openDoor},
  {hit:room.towelHit,on:()=>doing('q7b')&&where==='door'&&!retry&&!hold,act:takeTowel},
  {hit:room.handleHit,grip:true,on:()=>doing('q7b')&&where==='door'&&!hold,act:()=>fail7('door')},
  {hit:room.winHit,far:true,on:canPoint,act:goWindow},
  {hit:room.bathHit,far:true,on:canPoint,act:()=>fail7('bath')},
  {hit:room.phoneHit,on:()=>doing('q7b')&&where==='window'&&!!retry&&!hold,act:takePhone},
  {hit:room.stairHit,on:()=>mode==='stairs',act:exit},
  /* 入住 */
  ...Object.keys(HIT).map(k=>({hit:HIT[k],far:true,on:()=>mode==='checkin'&&!(where===SEE[k].spot&&(noted===k||k==='desk')),act:()=>visit(k)})),
  {hit:X.boxHit,on:()=>mode==='checkin'&&noted!=='gear',act:()=>visit('gear')},
  {hit:room.torchHit,on:()=>mode==='checkin'&&where==='desk'&&performance.now()-slipT>1500,act:()=>peek('torch',room.torch)},
  {hit:room.shoeHit,on:()=>mode==='checkin'&&where==='desk'&&performance.now()-slipT>1500,act:()=>peek('shoes',room.shoes)},
  {hit:room.slipHit,on:()=>mode==='checkin'&&where==='desk'&&performance.now()-slipT>1500,act:()=>peek('shoes',room.slip)},
  {hit:room.bagHit,grip:true,on:()=>mode==='checkin',act:putBag},
  /* 窗邊 */
  ...[[X.sashHit,'sash',()=>!E.hung&&!E.ready&&performance.now()-E.tog>1500],[X.boxHit,'box',()=>!E.box],[X.armHit,'arm',()=>E.box&&!E.arm],[X.devHit,'hang',()=>E.arm&&!E.hung],[X.nutHit,'lock',()=>E.hung&&!E.lock],[X.reelHit,'reel',()=>E.hung&&!E.reel&&performance.now()-E.tog>1500],[X.loopHit,'loop',()=>E.hung&&!E.worn&&!hold],[X.chestHit,'tight',()=>E.worn&&!E.tight],[X.helpHit,'help',()=>E.ready]].map(([hit,k,on])=>({hit,on:()=>q8()&&E.stage==='in'&&!!on(),act:p=>do8(k,p)})),
  ...room.arrows.map(a=>({hit:a.hit,far:true,on:()=>asking('q7a'),act:()=>goSide(a.s)}))
];
let sureN=0;
function button(id){tone(520,0,.06,.1);
  if(id==='stop'){if(panel.asking){leave();return;}panel.sure(true);epoch++;const s=++sureN;setTimeout(()=>{if(s===sureN&&panel.asking){panel.sure(false);epoch++;}},6000);return;}if(id==='ready'){putBag();return;}if(id==='back'){goBack();return;}if(id==='exit'){exit();return;}if(id==='review'){review();return;}if(id.startsWith('a_')){do8(id.slice(2));return;}if(id==='replay'){newRound();return;}
  if(id==='again'||id==='cont'||id==='look'){if(mode==='wrong')onWrongDone(id);return;}
  if(id[0]==='o'&&mode==='ask')choose(+id[1]);}

/* ---------- 手把／手勢／滑鼠／觸控 ---------- */
const pointers=[];
function pulse(p,a,ms){try{p.src?.gamepad?.hapticActuators?.[0]?.pulse(a,ms);}catch(e){/* 徒手沒有震動 */}}
function pick(ptr){
  const ph=ptr.ray.intersectObject(panel.mesh,false)[0],pb=ph&&panel.hit(ph.uv);if(pb)return {panel:pb,dist:ph.distance,isPanel:true};
  if(ptr.kind==='xr'){let b=null,bd=.14;for(const it of items)if(it.on()&&it.hit!==room.doorHit){const d=it.hit.getWorldPosition(V()).distanceTo(ptr.ray.ray.origin);if(d<bd){bd=d;b=it;}}if(b)return {it:b,dist:bd};}
  let best=null;for(const it of items)if(it.on()){const h=ptr.ray.intersectObject(it.hit,false)[0];if(h&&(!best||h.distance<best.dist))best={it,dist:h.distance};}return best;}
/* 四支桌腳都算，回傳碰到或指到的那一支 */
const legXZ=(o,r)=>room.legHits.find(l=>{const w=l.getWorldPosition(V());return Math.hypot(o.x-w.x,o.z-w.z)<r;});
const onLeg=ptr=>(ptr.kind==='xr'&&legXZ(ptr.ray.ray.origin,.24))||ptr.ray.intersectObjects(room.legHits,false)[0]?.object;
function press(ptr){if(!active)return;audio();if(!rayOK(ptr))return;aim(ptr);ptr.down=true;const h=pick(ptr);if(h&&h.isPanel){if(h.panel)button(h.panel.id);return;}
  if(asking('q2')&&onLeg(ptr)){if(mode==='ask'){mode='do';doStep();}ptr.leg=true;tone(330,0,.1,.1);return;}
  if(h&&h.it)h.it.act(ptr);}
/* ---------- 手直接碰：食指點按鈕，手碰到東西就拿，不需要特定手勢 ---------- */
const isHand=p=>!!p.src?.hand,ready=p=>p.kind==='xr'&&p.on&&(!isHand(p)||p.hand.ok);
const tipOf=p=>isHand(p)?p.hand.tip.clone().add(rig.position):V().setFromMatrixPosition(p.obj.matrixWorld),graspOf=p=>isHand(p)?p.hand.grasp.clone().add(rig.position):V().setFromMatrixPosition(p.obj.matrixWorld);
/* 徒手平常不用射線，只有「不方便走動」或停在同一步超過 12 秒才開放遠遠指著捏一下 */
let idleT=0,epoch=0;const rayOK=p=>!isHand(p)||noCrouch||idleT>12||mode==='checkin';
function boxDist(hit,p){hit.updateWorldMatrix(true,false);const q=hit.worldToLocal(p.clone()),b=hit.geometry.parameters,h=V(b.width/2,b.height/2,b.depth/2);return hit.localToWorld(q.clone().clamp(h.clone().negate(),h)).distanceTo(p);}
/* 食指從按鈕前面往前點：碰到板面停一下下就算；從旁邊揮過、板子換內容時手指還插著都不算 */
function poke(p,dt){
  panel.g.updateMatrixWorld(true);const l=panel.mesh.worldToLocal(tipOf(p)),z=l.z*panel.g.scale.x,q=Math.abs(l.x)<.54&&Math.abs(l.y)<.45?panel.hit({x:l.x/1.08+.5,y:l.y/.9+.5}):null;
  if(!q||z>.14||z<-.1){p.arm=null;p.pokeT=0;return false;}
  const key=q.id+'#'+epoch;panel.hover(q);if(z>.02){p.arm=key;p.pokeT=0;return true;}
  if(p.arm===key&&z<.012){p.pokeT+=dt;if(p.pokeT>.07){p.arm=null;p.pokeT=0;pulse(p,.7,40);button(q.id);}}return true;}
function contact(p,dt){
  if(!ready(p)){p.shut=false;return;}const shut=isHand(p)&&p.hand.closed,fresh=shut&&!p.shut;p.shut=shut;if(panel.g.visible&&poke(p,dt)){p.near=null;return;}
  let b=null,bd=9;for(const it of items)if(!it.far&&it.on()){const d=Math.min(boxDist(it.hit,tipOf(p)),boxDist(it.hit,graspOf(p)));if(d<.045&&d<bd){bd=d;b=it;}}
  if(p.near!==b){p.near=b;p.nearT=0;if(b)pulse(p,.2,15);}if(!b)return;b.hit.visible=true;p.nearT+=dt;
  if(fresh||(!b.grip&&p.nearT>.25)){p.near=null;pulse(p,.6,50);b.act(p);}}
/* 扶著桌腳：手在桌腳旁邊就算；手短暫追蹤不到時先不中斷 */
function legNear(p,now){if(p.kind!=='xr')return false;if(ready(p)){const near=[tipOf(p),graspOf(p)].some(o=>o.y<.85&&legXZ(o,.15));p.legAt=near?now:0;return near;}return isHand(p)&&!!p.legAt&&now-p.legAt<1500;}
/* 手電筒跟著拿的那隻手 */
let torchHand='left';
function torchTick(dt){if(!xr()||!has.torch)return;const p=pointers.find(q=>q.kind==='xr'&&q.src?.handedness===torchHand)||pointers[0];if(!ready(p))return;const d=isHand(p)?p.hand.dir.clone():V(0,0,-1).transformDirection(p.obj.matrixWorld),q=new THREE.Quaternion().setFromUnitVectors(V(0,0,-1),d),k=Math.min(1,dt*(isHand(p)?7:30)),fresh=beam.parent!==scene;
  if(fresh)scene.add(beam);beam.position.copy(graspOf(p));fresh?beam.quaternion.copy(q):beam.quaternion.slerp(q,k);room.torch.position.copy(beam.position);room.torch.quaternion.copy(beam.quaternion);beam.position.addScaledVector(d,.1);}
const lift=ptr=>{ptr.down=false;ptr.leg=false;};
[0,1].forEach(i=>{const c=renderer.xr.getController(i);rig.add(c);const line=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,1,6).rotateX(Math.PI/2).translate(0,0,-.5),new THREE.MeshBasicMaterial({color:'#9dffd0',transparent:true,opacity:.65,fog:false}));line.visible=false;c.add(line);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.022,16,12),new THREE.MeshStandardMaterial({color:'#e8eef0',emissive:'#30383c'}));knob.visible=false;c.add(knob);
  const hg=renderer.xr.getHand(i),hand=makeHand(hg.joints);rig.add(hg,hand.g);
  const ptr={kind:'xr',hand,pokeT:0,nearT:0,obj:c,ray:new THREE.Raycaster(),line,knob,on:false};pointers.push(ptr);
  c.addEventListener('connected',e=>{ptr.src=e.data;ptr.on=e.data.targetRayMode==='tracked-pointer';knob.visible=ptr.on&&!isHand(ptr);});c.addEventListener('disconnected',()=>{lift(ptr);ptr.on=line.visible=knob.visible=false;hand.update(false);});
  c.addEventListener('selectstart',()=>press(ptr));c.addEventListener('selectend',()=>lift(ptr));c.addEventListener('squeezestart',()=>{aim(ptr);if(!isHand(ptr)&&asking('q2')&&onLeg(ptr))press(ptr);});c.addEventListener('squeezeend',()=>lift(ptr));});
const mouse={kind:'mouse',ray:new THREE.Raycaster(),xy:new THREE.Vector2(),on:true};pointers.push(mouse);
function aim(ptr){if(ptr.kind==='mouse'){camera.updateWorldMatrix(true,false);ptr.ray.setFromCamera(ptr.xy,camera);return;}ptr.obj.updateWorldMatrix(true,false);const m=ptr.obj.matrixWorld;ptr.ray.ray.origin.setFromMatrixPosition(m);ptr.ray.ray.direction.set(0,0,-1).transformDirection(m);}
const cv=renderer.domElement;let drag=null;const setXY=e=>mouse.xy.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
cv.addEventListener('pointerdown',e=>{setXY(e);drag={x:e.clientX,y:e.clientY,m:0};cv.setPointerCapture(e.pointerId);if(xr())return;aim(mouse);if(active&&asking('q2')&&!pick(mouse)?.isPanel&&onLeg(mouse)){press(mouse);drag.leg=true;}});
cv.addEventListener('pointermove',e=>{setXY(e);if(drag&&!drag.leg&&!xr()){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;if(drag.m>8){camera.rotation.y+=dx*.004;camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x+dy*.004,-1.3,1.1);}}});
const up=e=>{setXY(e);const d=drag;drag=null;if(xr()||!d)return;if(d.leg){lift(mouse);return;}if(d.m<=8&&e.type==='pointerup'){press(mouse);lift(mouse);}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
function toggleCrouch(){if(!active)return;audio();crouchBtn=!crouchBtn;if(!xr()&&!under)camera.position.y=crouchBtn?.95:1.6;}
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='c'&&!e.repeat)toggleCrouch();});$('crouch').onclick=toggleCrouch;
addEventListener('resize',()=>{if(xr())return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});

/* ---------- 說明板位置：眼鏡裡放好就固定不動，伸手點得到；只有換地方，或換新內容而你沒看著它時，才重新放 ---------- */
let panelAt=null,awayT=0;const setPanel=panel.set;
panel.set=d=>{setPanel(d);epoch++;idleT=0;if(panelAt&&xr()&&panelAway()>.85)panelAt=null;};
function panelAway(){const h=headPos(),d=camera.getWorldDirection(V()).setY(0).normalize(),u=panelAt.clone().sub(h).setY(0);if(u.length()>.95)return 9;return Math.acos(Math.min(1,Math.max(-1,u.normalize().dot(d))));}
function followPanel(dt){
  if(!xr()){const a=camera.aspect,end=mode==='end',s=end?.62:Math.min(.52,.42*a);camera.updateWorldMatrix(true,false);panel.g.scale.setScalar(s);const hw=Math.tan(camera.fov*Math.PI/360)*.7*a;panel.g.position.copy(camera.localToWorld(V(end?0:Math.max(0,hw-s*.56-.02),end?0:.13,-.7)));camera.getWorldQuaternion(panel.g.quaternion);return;}
  if(panelAt){awayT=mode!=='do'&&mode!=='stairs'&&cur!=='q7a'&&panelAway()>1.05?awayT+dt:0;if(awayT<2.5)return;}
  awayT=0;const end=mode==='end',h=headPos(),d=camera.getWorldDirection(V()).setY(0);if(d.lengthSq()<1e-4)d.set(0,0,-1);d.normalize();const yaw=Math.atan2(-d.x,-d.z)+(end?0:cur==='checkin'?-1:where==='door'?-.62:-.42),r=under?.46:.52;
  panelAt=V(h.x-Math.sin(yaw)*r,h.y-(under?.06:.16),h.z-Math.cos(yaw)*r);panel.g.position.copy(panelAt);panel.g.scale.setScalar(under?.42:end?.56:.5);panel.g.lookAt(h);}

/* ---------- 每一格 ---------- */
let last=0;
function tick(now){
  const dt=Math.min(.2,(now-last)/1000||0);last=now;if(!active){renderer.render(scene,camera);return;}
  for(const a of [...anims]){if(!anims.has(a))continue;a.t+=dt/a.sec;const k=Math.min(1,a.t);a.fn(k*k*(3-2*k));if(k>=1){anims.delete(a);a.end&&a.end();}}
  room.tick(dt);scene.updateMatrixWorld();idleT+=dt;pointers.forEach(p=>{if(p.kind==='xr')p.hand.update(isHand(p)&&p.on,true);});torchTick(dt);
  if(timer>0&&cur==='q1'&&mode==='ask'){timer-=dt;if(timer<=0){late=true;wrongs++;bad();showAsk();}}
  /* 第 1 題：真的蹲下來，而且在書桌旁 */
  if(cur==='q1'&&(mode==='ask'||mode==='do')&&crouched()){const h=headPos();if(Math.abs(h.z+.3)<1.15&&h.x<.3){holdT+=dt;if(holdT>.35)underDesk();}}else if(cur==='q1')holdT=0;
  /* 第 2 題：握住桌腳 5 秒，要一直蹲低 */
  if(cur==='q2'&&mode==='ask'&&xr()){if(pointers.some(p=>legNear(p,now))){holdT+=dt;if(holdT>.35){tone(330,0,.1,.1);doStep();}}else holdT=0;}
  if(cur==='q2'&&mode==='do'){const low=!xr()||noCrouch||camera.position.y<standH*.85,on=pointers.some(p=>(p.leg&&p.down)||legNear(p,now));if(on&&low){holdT+=dt;pointers.forEach(p=>(p.leg||p.legAt)&&Math.random()<dt*8&&pulse(p,.5,60));if(holdT>5)heldEnough();}
    const msg=!low?DO.q2low:on?'很好，握緊，跟著桌子一起移動……':touch('q2');if(panel.data.act!==msg&&mode==='do')act(msg);}
  /* 第 6 題：手靠近門板停一下 */
  if(xr()&&cur==='q6'&&(mode==='ask'||mode==='do')){const near=pointers.some(p=>{if(!ready(p))return false;const w=tipOf(p);return Math.abs(w.z-ROOM.n)<(isHand(p)?.17:.25)&&Math.abs(w.x-ROOM.doorX)<.55&&w.y<2.1;});touchT=near?touchT+dt:0;if(door==='hot'){room.S.hot=Math.min(1,touchT);if(near)pointers.forEach(p=>p.kind==='xr'&&Math.random()<dt*12&&pulse(p,.3+touchT*.6,70));}if(touchT>1)doorTouched();}
  if(q8())windowTick(dt,now);
  const goal=mode==='checkin'?exploreTick(dt):!xr()?null:cur==='q7b'&&mode==='do'?bodyTick(dt):mode==='stairs'?stepTo([[room.doorHit,goBack]],dt):asking('q7a')&&where==='hall'?hallTick(dt):null;
  if(alarming&&alarmOn&&ac&&now>nextBeep){nextBeep=now+1100;const v=where==='hall'||where==='end'?.12:.06;tone(2350,0,.32,v,'square');tone(1900,.36,.32,v,'square');}
  items.forEach(it=>{it.hit.visible=false;});room.legHits.forEach(l=>{l.visible=false;});panel.hover(null);
  for(const p of pointers){if(!p.on||(p.kind==='mouse')===xr())continue;if(p.kind==='xr'){contact(p,dt);if(!rayOK(p)){p.line.visible=false;p.over=null;continue;}}aim(p);let len=3;const h=pick(p);if(h){len=h.dist;const key=h.isPanel?h.panel&&h.panel.id:h.it;if(h.isPanel)h.panel&&panel.hover(h.panel);else h.it.hit.visible=true;if(p.over!==key&&key)pulse(p,.2,15);p.over=key;}else{p.over=null;if(asking('q2')&&!p.leg){const l=onLeg(p);if(l)l.visible=true;}}if(p.line){p.line.visible=!p.leg;p.line.scale.z=len;}}
  if(goal)goal.visible=true;
  followPanel(dt);renderer.render(scene,camera);
}
renderer.setAnimationLoop(tick);panel.g.visible=false;

/* ---------- 開始與離開 ---------- */
/* 剛走進房門：不管人面向哪裡，一開始都是面向房間裡面，逃生圖在背後 */
function faceRoom(){const d=camera.getWorldDirection(V()),a=Math.atan2(-d.x,-d.z)-Math.PI,s=renderer.xr.getReferenceSpace();if(Math.cos(a)>.95||!s?.getOffsetReferenceSpace)return;renderer.xr.setReferenceSpace(s.getOffsetReferenceSpace(new XRRigidTransform({x:0,y:0,z:0},{x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)})));}
function begin(){$('msg').textContent='';active=true;alarmOn=!$('mute').checked;noCrouch=$('sit').checked;skipHigh=$('high').checked;crouchBtn=false;panel.g.visible=true;$('start').hidden=true;$('help').hidden=xr();$('crouch').hidden=xr();newRound();}
function home(){active=false;gen++;anims.clear();veil.visible=false;reset();rig.position.set(0,0,0);camera.position.set(0,1.6,0);camera.rotation.set(0,0,0);panel.g.visible=false;scene.fog=null;$('start').hidden=false;$('help').hidden=$('crouch').hidden=true;}
function leave(){sureN++;$('msg').textContent='已經離開遊戲。要再玩請按開始，不玩了可以直接關掉這個網頁。';const s=renderer.xr.getSession();if(s)s.end();else home();}
$('desk').onclick=()=>{audio();begin();};$('back').onclick=leave;
$('xr').onclick=async()=>{audio();$('msg').textContent='';try{const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']});s.addEventListener('end',home);renderer.xr.setReferenceSpaceType('local-floor');await renderer.xr.setSession(s);
  setTimeout(()=>{faceRoom();setTimeout(begin,120);},350);  /* 等眼鏡回報頭的位置再開始，換位置才會準 */
}catch(e){$('msg').textContent='沒有成功進入眼鏡模式：'+e.message;}};
(async()=>{let ok=false;try{ok=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr');}catch(e){/* 當作不支援 */}$('xr').disabled=!ok;$('state').textContent=ok?'這副眼鏡可以玩。':'這台裝置沒有 VR。請用 Quest 3 的瀏覽器打開，或先用預覽。';document.body.dataset.ready='1';})();
if(location.hash==='#debug')window.__g={THREE,camera,rig,room,panel,renderer,scene,setup,get mode(){return mode;},get cur(){return cur;},get wrongs(){return wrongs;},get where(){return where;},get has(){return has;},get side(){return side;},get door(){return door;},newRound,get alarming(){return alarming;},pointers,ROOM,get E(){return E;},get seen(){return seen;},do8,visit,force(f){forced=f;}};
