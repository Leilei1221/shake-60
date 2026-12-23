/* 搖晃 60 秒：旅館房間地震（Quest 3 試作）
 * 眼鏡：WebXR immersive-vr。電腦／iPad：預覽，流程相同。不登入、不連線、不存任何資料。
 * 防暈：只有物品晃，視角絕不晃；移動一律淡出後定點換位置。 */
import * as THREE from 'three';
import {makeRoom,ROOM,HALL} from './room.js';
import {makePanel} from './panel.js';
import {Q,END,DO,FOUND} from './content.js';

const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.xr.enabled=true;$('view').appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#0b1016');
const rig=new THREE.Group(),camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.03,40);camera.rotation.order='YXZ';camera.position.set(0,1.6,0);rig.add(camera);scene.add(rig);
const hemi=new THREE.HemisphereLight('#fff1dc','#8a7258',1.5);scene.add(hemi);
const spot=new THREE.SpotLight('#fff3d0',0,12,.5,.55,1.2);spot.target.position.set(0,0,-1);const beam=new THREE.Group();beam.add(spot,spot.target);camera.add(beam);  /* 一開始就放好，燈的數量不變，眼鏡不用中途重編著色器 */
const room=makeRoom(),panel=makePanel();scene.add(room.g,panel.g);
const veil=new THREE.Mesh(new THREE.SphereGeometry(.2,16,12),new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:0,side:THREE.BackSide,depthTest:false,depthWrite:false,fog:false}));veil.renderOrder=99;veil.visible=false;camera.add(veil);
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
let has={shoes:false,torch:false},holdT=0,touchT=0,rigY=0,under=false,where='mid';
const xr=()=>renderer.xr.isPresenting,headPos=()=>camera.getWorldPosition(V()),crouched=()=>noCrouch?crouchBtn:camera.position.y<standH*.7;
let crouchBtn=false;
const SPOT={mid:[-.1,.5],desk:[-.42,-.25],items:[.4,.1],under:[-1.2,-.3],door:[ROOM.doorX,-1.45],window:[-.95,1.25],hall:[ROOM.doorX,-2.72],bath:[1.1,3.25],end:[0,-3.26]};
function place(name){where=name;const p=SPOT[name].slice();if(name==='end')p[0]=opts.endSide*(HALL.x-1.25);under=name==='under';rig.position.set(p[0]-camera.position.x,0,p[1]-camera.position.z);if(!xr()){rig.position.set(p[0],0,p[1]);camera.position.x=camera.position.z=0;}rigY=under?.56-(noCrouch?camera.position.y:Math.min(camera.position.y,standH*.7)):0;rig.position.y=rigY;panelYaw=null;scene.fog=name==='hall'?new THREE.Fog('#05070a',.8,5.2):null;}
/* 淡出 → 換位置 → 淡入 */
function go(name,look,then){const my=gen;veil.visible=true;anim(.28,k=>{veil.material.opacity=k;},()=>{if(my!==gen)return;place(name);if(!xr()&&look!==undefined){camera.rotation.set(look[1]||0,look[0],0);}then&&then(true);anim(.35,k=>{veil.material.opacity=1-k;},()=>{veil.visible=false;});});}
const lookAt=(x,z)=>Math.atan2(-x,-z);
const touch=k=>(xr()||!DO[k+'touch']?DO[k]:DO[k+'touch']);

/* ---------- 說明板內容 ---------- */
const tagOf=q=>`${q.no}　${q.name}`;
function ask(id){cur=id;mode='ask';const q=Q[id];late=false;timer=id==='q1'?q.limit:0;holdT=touchT=0;showAsk();}
function showAsk(){const q=Q[cur],d={tag:tagOf(q),body:q.scene,stem:q.stem+(q.limit&&!late?`（限時 ${q.limit} 秒）`:'')};
  if(cur==='q7a'){d.act=DO.q7a;d.btns=[{id:'o2',t:q.opts[2].t}];}else d.btns=q.opts.map((o,i)=>({id:'o'+i,k:'ABC'[i],t:o.t}));panel.set(d);}
/* 請學生動手做 */
function act(text,id=cur,extra={}){mode='do';const q=Q[id];panel.set({tag:q?tagOf(q):'',body:extra.body,act:text,btns:extra.btns});}
function choose(i){const q=Q[cur],o=q.opts[i];if(o.ok){good();mode='do';doStep();return;}
  wrongs++;bad();mode='wrong';room.stopShake();rumble(0);const sev=!!o.sev;
  const show=()=>panel.set({tag:sev?'這個選擇很危險':'再想一下',tagColor:'#ff9d7a',result:o.r,ex:q.ex,btns:[{id:sev?'again':'cont',t:sev?'從這一題重來':cur==='q7a'&&i===1?'折返，往另一邊走':'知道了，繼續',main:1}]});
  if(cur==='q6'&&i===0&&door==='safe')door='smoke';
  if(cur==='q6'&&i===0){room.S.wisp=0;anim(.4,k=>{room.door.rotation.y=k*1.45;});room.S.smoke=1;room.S.leak=1;}
  if(cur==='q7a'&&i===1){opts.endSide=-side;go('end',[lookAt(-side,0),-.05],show);return;}
  if(cur==='q7a'&&i===2)room.S.smoke=.22;
  show();}
function onWrongDone(id){
  if(id==='again'){setup(cur);return;}
  if(cur==='q1'){room.startShake();rumble(.5);}if(cur==='q2'){room.startShake();rumble(.5);}
  if(cur==='q7a'){room.S.smoke=0;if(where==='end')go('hall',[0,-.6],()=>doStep());else doStep();return;}
  doStep();}
function doStep(){holdT=touchT=0;mode='do';
  if(cur==='q1'){if(noCrouch){underDesk();return;}act(xr()?DO.q1:DO.q1touch);}
  if(cur==='q2')act(touch('q2'));
  if(cur==='q4')act(DO.q4);
  if(cur==='q6')act(touch('q6'));
  if(cur==='q7a')act(DO.q7a);
  if(cur==='q7b')go('door',[0,-.35],free);}

/* ---------- 每一題的場景：每次都從頭把世界擺好，重來也用同一套 ---------- */
function reset(){pointers.forEach(p=>{p.held=null;});room.S.smoke=room.S.wisp=room.S.leak=room.S.hot=room.S.fill=0;room.bath.visible=false;hold=null;room.S.sm=0;room.stopShake();room.S.amp=0;rumble(0);alarming=false;room.home();room.door.rotation.y=0;room.stairDoor.position.z=0;has={shoes:false,torch:false};spot.intensity=0;setLight(false);room.setAfter(false);room.arrows.forEach(a=>{a.o.visible=false;});room.legM.emissive.set('#000');room.mapG.visible=false;retry=0;}
function setLight(dark){room.setDark(dark);hemi.intensity=dark?.95:1.5;hemi.color.set(dark?'#8fb0dd':'#fff1dc');}
function giveTorch(){has.torch=true;room.torch.visible=true;spot.intensity=11;room.torchLens.material.color.set('#fff6d8');const h=xr()&&pointers.find(p=>p.kind==='xr'&&p.on&&p.src?.handedness==='left')||pointers.find(p=>p.kind==='xr'&&p.on);
  if(xr()&&h){h.obj.add(beam);beam.position.set(0,0,-.1);h.obj.add(room.torch);room.torch.position.set(0,-.01,-.02);}else{camera.add(beam);beam.position.set(.15,-.1,0);room.torch.visible=false;}beam.rotation.set(0,0,0);room.torch.rotation.set(0,0,0);}
function setup(id){
  gen++;anims.clear();mode='move';cur=id;const my=gen,o0=veil.visible?veil.material.opacity:0;veil.visible=true;
  anim(.3*(1-o0)+.02,k=>{veil.material.opacity=o0+(1-o0)*k;},()=>{if(my!==gen)return;reset();build(id);anim(.35,k=>{veil.material.opacity=1-k;},()=>{veil.visible=false;});});
}
function build(id){
  const my=gen;crouchBtn=id==='q2';if(!xr())camera.position.y=id==='q2'?.95:1.6;
  const go=(name,look,then)=>{place(name);if(!xr())camera.rotation.set(look[1]||0,look[0],0);then();};const after=()=>{setLight(true);room.setAfter(true);room.lighter.visible=true;};
  const equipped=()=>{after();has.shoes=true;room.shoes.visible=false;giveTorch();alarming=true;};
  if(id==='checkin'){mode='checkin';room.mapG.visible=true;go('door',[0,-.03],()=>{panel.set({tag:'入住',title:'搖晃 60 秒',body:DO.checkin,btns:[{id:'ready',t:'行李放好了',main:1}]});timer=20;});return;}
  if(id==='q1'){mode='calm';standH=xr()?Math.max(1.0,camera.position.y):1.6;go('desk',[lookAt(-.7,-.75),-.3],()=>{panel.set({tag:'晚上 9 點',body:DO.calm});wait(3,()=>{if(my!==gen)return;room.startShake();rumble(.5);shakePulse();ask('q1');});});return;}
  if(id==='q2'){go('under',[lookAt(.75,-.75),-.12],()=>{room.startShake();rumble(.5);room.S.ts=4;room.legM.emissive.set('#8a6500');ask('q2');});return;}
  if(id==='q4'){mode='calm';go('items',[lookAt(-1.4,-.22),-.55],()=>{after();ask('q4');});return;}
  if(id==='q6'){mode='calm';go('door',[0,-.35],()=>{equipped();if(door==='smoke')room.S.wisp=1;ask('q6');});return;}
  if(id==='q7a'){go('hall',[0,-.6],()=>{equipped();hallLight();room.arrows.forEach(a=>{a.o.visible=true;});ask('q7a');});return;}
  if(id==='q7b'){go('door',[0,-.05],()=>{equipped();showFound();free();});return;}
}
function hallLight(){hemi.intensity=.5;}
function shakePulse(){const my=gen;(function p(){if(my!==gen||!room.S.shake)return;pointers.forEach(q=>pulse(q,.35,120));wait(.25,p);})();}

/* ---------- 動作完成 ---------- */
function underDesk(){if(!(cur==='q1'&&(mode==='ask'||mode==='do')))return;good();mode='move';setup('q2');}
function heldEnough(){good();mode='move';const my=gen;room.stopShake();rumble(0);setLight(true);room.legM.emissive.set('#000');panel.set({tag:'搖晃停了',body:Q.q2.ex});wait(3.2,()=>{if(my===gen)setup('q4');});}
function takeItem(k){
  if(cur!=='q4'||(mode!=='ask'&&mode!=='do'))return;
  if(k==='lighter'){if(mode==='ask')choose(1);return;}
  if(mode==='ask'){mode='do';}has[k]=true;good();if(k==='shoes')room.shoes.visible=false;else giveTorch();
  if(has.shoes&&has.torch){mode='move';const my=gen;wait(.8,()=>{if(my!==gen)return;alarming=true;panel.set({tag:'火警！',tagColor:'#ff9d7a',body:Q.q4.ex,act:DO.alarm});wait(5,()=>{if(my===gen)setup('q6');});});}
  else act(has.shoes?'還差手電筒。':'還差鞋子。');}
function showFound(){if(door==='smoke')room.S.wisp=1;if(door==='hot')room.S.hot=1;}
function doorTouched(){if(cur!=='q6')return;good();
  if(door!=='safe'){mode='move';showFound();if(door==='hot')pointers.forEach(p=>pulse(p,1,500));const my=gen;panel.set({tag:tagOf(Q.q6),tagColor:'#ff9d7a',result:FOUND[door],ex:Q.q6.ex});wait(4.5,()=>{if(my===gen)free();});return;}
  mode='open';panel.set({tag:tagOf(Q.q6),body:Q.q6.ex,act:DO.q6ok});}
function openDoor(){mode='move';const my=gen;tone(180,0,.5,.05,'triangle');anim(1.8,k=>{room.door.rotation.y=k*1.45;},()=>{if(my!==gen)return;wait(.9,()=>{if(my===gen)setup('q7a');});});}
/* ---------- 第 7 題（門燙／門縫有煙）：沒有選項卡，用動作決定 ---------- */
function free(){cur='q7b';stepT=freeT=0;mode='do';const q=Q.q7b;panel.set({tag:tagOf(q),body:retry?undefined:FOUND[door],stem:retry?undefined:q.stem,act:byHand()?DO[retry?'sealedtouch':'freetouch']:DO[retry?'sealed':'free']});}
/* 可以用點的去別的地方：螢幕預覽、不方便蹲下或走動；戴眼鏡時 15 秒沒踏步也開放，免得空間不夠而卡住 */
const byHand=()=>!xr()||noCrouch,canPoint=()=>doing('q7b')&&where==='door'&&(byHand()||freeT>15);
function takeTowel(ptr){tone(520,0,.08,.1);if(ptr.kind!=='xr'||noCrouch){seal();return;}hold={k:'towel',ptr};ptr.obj.add(room.towel);room.towel.position.set(0,-.03,-.06);room.towel.rotation.set(0,0,0);act(DO.towel);}
function seal(){hold=null;retry=1;good();mode='move';const t=room.towel;room.g.attach(t);const a=t.position.clone(),r=t.quaternion.clone(),b=V(ROOM.doorX,.06,ROOM.n+.1),o=new THREE.Quaternion(),s=t.scale.x,my=gen;anim(.5,k=>{t.position.lerpVectors(a,b,k);t.quaternion.slerpQuaternions(r,o,k);t.scale.set(s+(1.02-s)*k,1,1);},()=>{room.S.wisp=0;if(my===gen)free();});}
function goWindow(){mode='move';if(hold){hold=null;room.rackTowel();}go('window',[lookAt(-.8,0),-.25],()=>{if(retry){good();act(DO.phone);return;}
  tone(330,0,.2,.1);mode='wrong';panel.set({tag:'再想一下',tagColor:'#ff9d7a',result:Q.q7b.early,ex:Q.q7b.ex,btns:[{id:'cont',t:'回到門邊，塞住門縫',main:1}]});});}
function fail7(k){const my=gen;wrongs++;mode='move';if(hold){hold=null;room.rackTowel();}
  const show=()=>{if(my!==gen)return;mode='wrong';panel.set({tag:'逃生失敗',tagColor:'#ff9d7a',result:Q.q7b.bad[k],ex:Q.q7b.ex,btns:[{id:'again',t:'從這一題重來',main:1}]});};
  if(k==='door'){bad();room.S.wisp=0;room.S.smoke=room.S.leak=1;anim(.5,q=>{room.door.rotation.y=q*1.45;},()=>wait(1,show));return;}
  go('bath',[0,-.8],()=>{room.bath.visible=true;room.S.wisp=0;panel.set({tag:tagOf(Q.q7b),act:DO.bath});tone(120,0,.25,.15,'triangle');wait(1.2,()=>{if(my!==gen)return;bad();anim(4,q=>{room.S.fill=.05+q*.95;hemi.intensity=.95-q*.6;},show);});});}
function takePhone(ptr){tone(520,0,.08,.1);if(ptr.kind!=='xr'){call119();return;}hold={k:'phone',ptr};ptr.obj.add(room.phone);room.phone.position.set(0,.01,-.03);room.phone.rotation.set(0,0,0);act(DO.ear);}
function call119(){hold=null;good();mode='move';room.screen.material.color.set('#5dffa5');[0,.5,1].forEach(t=>tone(440,t,.3,.08));const my=gen;panel.set({tag:'119',tagColor:'#ff9d7a',title:'「我在 606 號房，在 6 樓！」',body:Q.q7b.ex});wait(5,()=>{if(my===gen)finish('in');});}
/* 頭朝向的目標（窗邊或浴室），並且真的往那邊踏出約一步 */
function gazeGoal(){const h=headPos(),d=camera.getWorldDirection(V()).setY(0);if(d.lengthSq()<1e-4)return null;d.normalize();let best=null,bc=Math.cos(.42);for(const [hit,run] of [[room.winHit,goWindow],[room.bathHit,()=>fail7('bath')]]){const u=hit.getWorldPosition(V()).sub(h).setY(0).normalize(),c=u.dot(d);if(c>bc){bc=c;best={hit,run,u};}}return best;}
function bodyTick(dt){freeT+=dt;
  if(hold){const w=V().setFromMatrixPosition(hold.ptr.obj.matrixWorld);if(hold.k==='towel'&&w.y<.45&&Math.abs(w.z-ROOM.n)<.5&&Math.abs(w.x-ROOM.doorX)<.7){pulse(hold.ptr,.6,120);seal();return null;}if(hold.k==='phone'&&w.distanceTo(headPos())<.22){call119();return null;}}
  if(where!=='door'||noCrouch)return null;const g=gazeGoal();if(!g){stepT=0;return null;}
  const h=headPos(),m=V(h.x-SPOT.door[0],0,h.z-SPOT.door[1]);if(m.length()>.4&&m.dot(g.u)>.34){stepT+=dt;if(stepT>.35){g.run();return null;}}else stepT=0;return g.hit;}
function goSide(s){if(cur!=='q7a'||(mode!=='ask'&&mode!=='do'))return;if(s!==side){choose(1);return;}good();mode='move';opts.endSide=side;room.arrows.forEach(a=>{a.o.visible=false;});go('end',[lookAt(side,0),0],()=>{mode='stairs';panel.set({tag:tagOf(Q.q7a),body:Q.q7a.ex,act:DO.stairs});});}
function finish(k){const e=END[k],my=gen;mode='move';veil.visible=true;anim(.5,q=>{veil.material.opacity=q;},()=>{if(my!==gen)return;reset();place('mid');mode='end';const s=Math.round((performance.now()-started)/1000),n=Math.max(1,3-wrongs);
  panel.set({img:imgs[e.img],title:`${e.title}　${'★'.repeat(n)}${'☆'.repeat(3-n)}`,body:e.text,ex:END.more,tag:`用時 ${Math.floor(s/60)} 分 ${s%60} 秒，選錯 ${wrongs} 次`,btns:[{id:'replay',t:'再玩一次（逃生圖會換）',main:1}],stop:true});good();if(!xr())camera.rotation.set(0,0,0);const g2=gen;anim(.5,q=>{if(g2===gen)veil.material.opacity=1-q;},()=>{veil.visible=false;});});}
function newRound(){wrongs=0;started=performance.now();side=forced?.side||(Math.random()<.5?-1:1);door=forced?.door||['safe','hot','smoke'][Math.floor(Math.random()*3)];room.setSide(side);setup('checkin');}

/* ---------- 可以點的東西 ---------- */
const doing=q=>cur===q&&mode==='do',asking=q=>cur===q&&(mode==='ask'||mode==='do');
const items=[
  {hit:room.shoeHit,on:()=>asking('q4')&&!has.shoes,act:()=>takeItem('shoes')},
  {hit:room.torchHit,on:()=>asking('q4')&&!has.torch,act:()=>takeItem('torch')},
  {hit:room.lighterHit,on:()=>asking('q4')&&mode==='ask',act:()=>takeItem('lighter')},
  {hit:room.doorHit,on:()=>doing('q6')&&!xr(),act:doorTouched},
  {hit:room.doorHit,on:()=>mode==='open',act:openDoor},
  {hit:room.towelHit,on:()=>doing('q7b')&&where==='door'&&!retry&&!hold,act:takeTowel},
  {hit:room.handleHit,on:()=>doing('q7b')&&where==='door'&&!hold,act:()=>fail7('door')},
  {hit:room.winHit,on:canPoint,act:goWindow},
  {hit:room.bathHit,on:canPoint,act:()=>fail7('bath')},
  {hit:room.phoneHit,on:()=>doing('q7b')&&where==='window'&&!!retry&&!hold,act:takePhone},
  {hit:room.stairHit,on:()=>mode==='stairs',act(){mode='move';tone(180,0,.4,.05,'triangle');anim(.6,()=>{},()=>finish('out'));}},
  ...room.arrows.map(a=>({hit:a.hit,on:()=>asking('q7a'),act:()=>goSide(a.s)}))
];
function button(id){tone(520,0,.06,.1);
  if(id==='stop'){leave();return;}if(id==='ready'){setup('q1');return;}if(id==='replay'){newRound();return;}
  if(id==='again'||id==='cont'){if(mode==='wrong')onWrongDone(id);return;}
  if(id[0]==='o'&&mode==='ask')choose(+id[1]);}

/* ---------- 手把／手勢／滑鼠／觸控 ---------- */
const pointers=[];
function pulse(p,a,ms){try{p.src?.gamepad?.hapticActuators?.[0]?.pulse(a,ms);}catch(e){/* 徒手沒有震動 */}}
function pick(ptr){
  const ph=ptr.ray.intersectObject(panel.mesh,false)[0];if(ph&&panel.solid(ph.uv))return {panel:panel.hit(ph.uv),dist:ph.distance,isPanel:true};
  if(ptr.kind==='xr'){let b=null,bd=.14;for(const it of items)if(it.on()&&it.hit!==room.doorHit){const d=it.hit.getWorldPosition(V()).distanceTo(ptr.ray.ray.origin);if(d<bd){bd=d;b=it;}}if(b)return {it:b,dist:bd};}
  let best=null;for(const it of items)if(it.on()){const h=ptr.ray.intersectObject(it.hit,false)[0];if(h&&(!best||h.distance<best.dist))best={it,dist:h.distance};}return best;}
const onLeg=ptr=>{const w=room.legHit.getWorldPosition(V()),o=ptr.ray.ray.origin;return ptr.kind==='xr'?Math.hypot(o.x-w.x,o.z-w.z)<.24||!!ptr.ray.intersectObject(room.legHit,false)[0]:!!ptr.ray.intersectObject(room.legHit,false)[0];};
function press(ptr){if(!active)return;audio();aim(ptr);ptr.down=true;const h=pick(ptr);if(h&&h.isPanel){if(h.panel)button(h.panel.id);return;}
  if(asking('q2')&&onLeg(ptr)){if(mode==='ask'){mode='do';doStep();}ptr.leg=true;tone(330,0,.1,.1);return;}
  if(h&&h.it)h.it.act(ptr);}
const lift=ptr=>{ptr.down=false;ptr.leg=false;};
[0,1].forEach(i=>{const c=renderer.xr.getController(i);rig.add(c);const line=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,1,6).rotateX(Math.PI/2).translate(0,0,-.5),new THREE.MeshBasicMaterial({color:'#9dffd0',transparent:true,opacity:.65,fog:false}));line.visible=false;c.add(line);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.022,16,12),new THREE.MeshStandardMaterial({color:'#e8eef0',emissive:'#30383c'}));knob.visible=false;c.add(knob);
  const ptr={kind:'xr',obj:c,ray:new THREE.Raycaster(),line,knob,on:false};pointers.push(ptr);
  c.addEventListener('connected',e=>{ptr.src=e.data;ptr.on=e.data.targetRayMode==='tracked-pointer';knob.visible=ptr.on;});c.addEventListener('disconnected',()=>{lift(ptr);ptr.on=line.visible=knob.visible=false;});
  c.addEventListener('selectstart',()=>press(ptr));c.addEventListener('selectend',()=>lift(ptr));c.addEventListener('squeezestart',()=>{aim(ptr);if(asking('q2')&&onLeg(ptr))press(ptr);});c.addEventListener('squeezeend',()=>lift(ptr));});
const mouse={kind:'mouse',ray:new THREE.Raycaster(),xy:new THREE.Vector2(),on:true};pointers.push(mouse);
function aim(ptr){if(ptr.kind==='mouse'){camera.updateWorldMatrix(true,false);ptr.ray.setFromCamera(ptr.xy,camera);return;}ptr.obj.updateWorldMatrix(true,false);const m=ptr.obj.matrixWorld;ptr.ray.ray.origin.setFromMatrixPosition(m);ptr.ray.ray.direction.set(0,0,-1).transformDirection(m);}
const cv=renderer.domElement;let drag=null;const setXY=e=>mouse.xy.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
cv.addEventListener('pointerdown',e=>{setXY(e);drag={x:e.clientX,y:e.clientY,m:0};cv.setPointerCapture(e.pointerId);if(xr())return;aim(mouse);if(active&&asking('q2')&&!pick(mouse)?.isPanel&&onLeg(mouse)){press(mouse);drag.leg=true;}});
cv.addEventListener('pointermove',e=>{setXY(e);if(drag&&!drag.leg&&!xr()){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;if(drag.m>8){camera.rotation.y+=dx*.004;camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x+dy*.004,-1.3,1.1);}}});
const up=e=>{setXY(e);const d=drag;drag=null;if(xr()||!d)return;if(d.leg){lift(mouse);return;}if(d.m<=8&&e.type==='pointerup'){press(mouse);lift(mouse);}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
function toggleCrouch(){if(!active)return;audio();crouchBtn=!crouchBtn;if(!xr()&&!under)camera.position.y=crouchBtn?.95:1.6;}
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='c'&&!e.repeat)toggleCrouch();});$('crouch').onclick=toggleCrouch;
addEventListener('resize',()=>{if(xr())return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});

/* ---------- 說明板位置：眼鏡裡在視線右邊，轉頭夠多才跟上；預覽時固定在畫面右側 ---------- */
let panelYaw=null,panelMove=false;
function followPanel(dt){
  if(!xr()){const a=camera.aspect,end=mode==='end',s=end?.62:Math.min(.52,.42*a);camera.updateWorldMatrix(true,false);panel.g.scale.setScalar(s);const hw=Math.tan(camera.fov*Math.PI/360)*.7*a;panel.g.position.copy(camera.localToWorld(V(end?0:Math.max(0,hw-s*.56-.02),end?0:.13,-.7)));camera.getWorldQuaternion(panel.g.quaternion);return;}
  const end=mode==='end',h=headPos(),d=camera.getWorldDirection(V()).setY(0);if(d.lengthSq()<1e-4)d.set(0,0,-1);d.normalize();const yaw=Math.atan2(-d.x,-d.z),off=end?0:mode==='checkin'?-.85:-.5,dist=under?.85:1.2;
  if(panelYaw===null){panelYaw=yaw+off;panel.g.userData.init=false;}else{let e=yaw+off-panelYaw;e=Math.atan2(Math.sin(e),Math.cos(e));if(Math.abs(e)>.6)panelMove=true;if(Math.abs(e)<.05)panelMove=false;if(panelMove)panelYaw+=e*Math.min(1,dt*4);}
  const q=V(-Math.sin(panelYaw),0,-Math.cos(panelYaw)).multiplyScalar(dist).add(h);q.y=h.y+(cur==='q7b'&&where==='door'&&mode==='do'?.42:-.03);panel.g.scale.setScalar(under?.75:end?1.15:.95);
  if(panel.g.userData.init)panel.g.position.lerp(q,Math.min(1,dt*6));else{panel.g.position.copy(q);panel.g.userData.init=true;}panel.g.lookAt(h);}

/* ---------- 每一格 ---------- */
let last=0;
function tick(now){
  const dt=Math.min(.2,(now-last)/1000||0);last=now;if(!active){renderer.render(scene,camera);return;}
  for(const a of [...anims]){if(!anims.has(a))continue;a.t+=dt/a.sec;const k=Math.min(1,a.t);a.fn(k*k*(3-2*k));if(k>=1){anims.delete(a);a.end&&a.end();}}
  room.tick(dt);scene.updateMatrixWorld();
  if(timer>0&&(mode==='checkin'||(cur==='q1'&&mode==='ask'))){timer-=dt;if(timer<=0){if(mode==='checkin')setup('q1');else{late=true;wrongs++;bad();showAsk();}}}
  /* 第 1 題：真的蹲下來，而且在書桌旁 */
  if(cur==='q1'&&(mode==='ask'||mode==='do')&&crouched()){const h=headPos();if(Math.abs(h.z+.3)<1.15&&h.x<.3){holdT+=dt;if(holdT>.35)underDesk();}}else if(cur==='q1')holdT=0;
  /* 第 2 題：握住桌腳 5 秒，要一直蹲低 */
  if(cur==='q2'&&mode==='do'){const low=!xr()||noCrouch||camera.position.y<standH*.85,on=pointers.some(p=>p.leg&&p.down);if(on&&low){holdT+=dt;pointers.forEach(p=>p.leg&&Math.random()<dt*8&&pulse(p,.5,60));if(holdT>5)heldEnough();}
    const msg=!low?DO.q2low:on?'很好，握緊，跟著桌子一起移動……':touch('q2');if(panel.data.act!==msg&&mode==='do')act(msg);}
  /* 第 6 題：手靠近門板停一下 */
  if(xr()&&cur==='q6'&&(mode==='ask'||mode==='do')){const near=pointers.some(p=>{if(!p.on||p.kind!=='xr')return false;p.obj.updateWorldMatrix(true,false);const w=V().setFromMatrixPosition(p.obj.matrixWorld);return Math.abs(w.z-ROOM.n)<.25&&Math.abs(w.x-ROOM.doorX)<.55&&w.y<2.1;});touchT=near?touchT+dt:0;if(door==='hot'){room.S.hot=Math.min(1,touchT);if(near)pointers.forEach(p=>p.kind==='xr'&&Math.random()<dt*12&&pulse(p,.3+touchT*.6,70));}if(touchT>1)doorTouched();}
  const goal=xr()&&cur==='q7b'&&mode==='do'?bodyTick(dt):null;
  if(alarming&&alarmOn&&ac&&now>nextBeep){nextBeep=now+1100;const v=where==='hall'||where==='end'?.12:.06;tone(2350,0,.32,v,'square');tone(1900,.36,.32,v,'square');}
  items.forEach(it=>{it.hit.visible=false;});room.legHit.visible=false;panel.hover(null);
  for(const p of pointers){if(!p.on||(p.kind==='mouse')===xr())continue;aim(p);let len=3;const h=pick(p);if(h){len=h.dist;const key=h.isPanel?h.panel&&h.panel.id:h.it;if(h.isPanel)h.panel&&panel.hover(h.panel);else h.it.hit.visible=true;if(p.over!==key&&key)pulse(p,.2,15);p.over=key;}else{p.over=null;if(asking('q2')&&!p.leg&&onLeg(p))room.legHit.visible=true;}if(p.line){p.line.visible=!p.leg;p.line.scale.z=len;}}
  if(goal)goal.visible=true;
  followPanel(dt);renderer.render(scene,camera);
}
renderer.setAnimationLoop(tick);panel.g.visible=false;

/* ---------- 開始與離開 ---------- */
function begin(){active=true;alarmOn=!$('mute').checked;noCrouch=$('sit').checked;crouchBtn=false;panel.g.visible=true;$('start').hidden=true;$('help').hidden=xr();$('crouch').hidden=xr();newRound();}
function home(){active=false;gen++;anims.clear();veil.visible=false;reset();rig.position.set(0,0,0);camera.position.set(0,1.6,0);camera.rotation.set(0,0,0);panel.g.visible=false;scene.fog=null;$('start').hidden=false;$('help').hidden=$('crouch').hidden=true;}
function leave(){const s=renderer.xr.getSession();if(s)s.end();else home();}
$('desk').onclick=()=>{audio();begin();};$('back').onclick=leave;
$('xr').onclick=async()=>{audio();$('msg').textContent='';try{const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking']});s.addEventListener('end',home);renderer.xr.setReferenceSpaceType('local-floor');await renderer.xr.setSession(s);
  setTimeout(begin,350);  /* 等眼鏡回報頭的位置再開始，換位置才會準 */
}catch(e){$('msg').textContent='沒有成功進入眼鏡模式：'+e.message;}};
(async()=>{let ok=false;try{ok=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr');}catch(e){/* 當作不支援 */}$('xr').disabled=!ok;$('state').textContent=ok?'這副眼鏡可以玩。':'這台裝置沒有 VR。請用 Quest 3 的瀏覽器打開，或先用預覽。';document.body.dataset.ready='1';})();
if(location.hash==='#debug')window.__g={THREE,camera,rig,room,panel,renderer,scene,setup,get mode(){return mode;},get cur(){return cur;},get wrongs(){return wrongs;},get where(){return where;},get has(){return has;},get side(){return side;},get door(){return door;},newRound,get alarming(){return alarming;},force(f){forced=f;}};
