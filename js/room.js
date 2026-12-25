/* 旅館房間與走廊：全部用程式做成立體的，單位公尺。房門在北邊（-z），窗戶和書桌在西邊（-x），床在東邊。 */
import * as THREE from 'three';
import {makeOutside,holedWall} from './outside.js';
const load=new THREE.TextureLoader();
export function tex(n,rx=1,ry=1){const t=load.load(`assets/${n}.webp`);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;return t;}
const M=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...o});
const add=(p,g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;};
const box=(p,w,h,d,m,x,y,z)=>add(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
const plane=(p,w,h,m,x,y,z,ry=0)=>{const o=add(p,new THREE.PlaneGeometry(w,h),m,x,y,z);o.rotation.y=ry;return o;};
export function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
/* 感應範圍：指到時才顯示 */
export function hitBox(p,w,h,d,x=0,y=0,z=0){const o=add(p,new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:'#ffe27a',transparent:true,opacity:.3,depthWrite:false}),x,y,z);o.visible=false;return o;}
export const ROOM={w:3.4,n:-2.3,s:2.3,h:2.6,doorX:-.35},HALL={z0:-2.42,z1:-4.1,x:7.6,h:2.5};
const FONT='"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';

/* 逃生圖：上方是門外走廊，左右和真實方向一致。side＝安全梯在哪邊（-1 左、1 右） */
export function mapTex(side){return canvasTex(1024,720,(g,w,h)=>{
  const T=(s,x,y,size,c,al='center')=>{g.fillStyle=c;g.font=`700 ${size}px ${FONT}`;g.textAlign=al;g.fillText(s,x,y);},R=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b);g.strokeRect(x,y,a,b);},hallC='#eef1ee',ink='#39424a';
  g.textBaseline='middle';g.fillStyle='#fffdf5';g.fillRect(0,0,w,h);g.fillStyle='#148a4a';g.fillRect(0,0,w,84);T('6 樓 逃生避難圖',w/2,44,50,'#fff');
  g.lineWidth=6;g.strokeStyle=ink;R(50,350,924,84,hallC);
  /* 岔路：在電梯那一側、離房間較遠，通到安全梯 B。B 的路線要明顯比 A 長 */
  const bi=side>0?0:4,bx=180+bi*133,bm=bx+66;
  for(const [y,b] of [[232,118],[434,118]])for(let i=0;i<5;i++){if(y===232&&i===bi)continue;R(180+i*133,y,133,b,y===434&&i===2?'#ffe9a8':'#fff');}
  g.fillStyle=hallC;g.fillRect(bx+3,190,127,163);g.beginPath();for(const x of [bx,bx+133]){g.moveTo(x,190);g.lineTo(x,350);}g.stroke();R(bx,104,133,86,'#148a4a');T('安全梯 B',bm,148,30,'#fff');
  const A=side<0?50:844,E=side<0?844:50;R(A,232,130,118,'#148a4a');T('安全梯',A+65,270,36,'#fff');T('A',A+65,314,36,'#fff');R(E,232,130,118,'#d5dadd');T('電梯',E+65,270,36,ink);T('儲藏室',E+65,314,36,ink);
  const red='#c8321f',org='#d9791c',ex=512+side*340;g.fillStyle=red;g.beginPath();g.arc(512,462,14,0,7);g.fill();T('你在這裡',512,498,29,red);T('606',512,530,29,red);
  g.strokeStyle=red;g.lineWidth=14;g.beginPath();g.moveTo(512,455);g.lineTo(512,392);g.lineTo(ex,392);g.stroke();g.beginPath();g.moveTo(ex+side*48,392);g.lineTo(ex,362);g.lineTo(ex,422);g.fill();
  g.strokeStyle=g.fillStyle=org;g.lineWidth=10;g.setLineDash([20,13]);g.beginPath();g.moveTo(512-side*22,392);g.lineTo(bm,392);g.lineTo(bm,232);g.stroke();g.setLineDash([]);g.beginPath();g.moveTo(bm,198);g.lineTo(bm-24,234);g.lineTo(bm+24,234);g.fill();
  g.fillStyle=red;g.fillRect(150,599,60,12);T('最近：安全梯 A',226,606,34,red,'left');g.fillStyle=org;for(const k of [0,1,2])g.fillRect(560+k*22,600,15,10);T('備用：安全梯 B',640,606,34,org,'left');T('火災時不可搭乘電梯',w/2,672,32,ink);
});}
const signTex=()=>canvasTex(512,192,(g,w,h)=>{g.fillStyle='#0c9a50';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font=`700 104px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText('安全梯 A',w/2,h/2+6);});
const smokeTex=()=>canvasTex(256,256,(g)=>{for(let i=0;i<34;i++){const a=i*2.4,r=8+(i*37%62),x=128+Math.cos(a)*r,y=128+Math.sin(a)*r,s=34+(i*13%26),q=g.createRadialGradient(x,y,0,x,y,s),c=52+(i*17%30);q.addColorStop(0,`rgba(${c},${c},${c},.42)`);q.addColorStop(1,`rgba(${c},${c},${c},0)`);g.fillStyle=q;g.fillRect(0,0,256,256);}});

export function makeRoom(){
  const g=new THREE.Group(),wood=M('#ffffff',{map:tex('wood')}),dark=M('#6a4426'),white=M('#f4f1ea'),metal=M('#b9b4a8',{metalness:.5,roughness:.4}),W=ROOM.w,L=ROOM.s-ROOM.n,H=ROOM.h,X=W/2;
  /* 地板、天花板、牆 */
  const fl=add(g,new THREE.PlaneGeometry(W,L),M('#ffffff',{map:tex('floor',1.7,2.3)}));fl.rotation.x=-Math.PI/2;
  const ce=add(g,new THREE.PlaneGeometry(W,L),M('#d9ccb4'),0,H,0);ce.rotation.x=Math.PI/2;
  const wall=(w,h,x,y,z,ry)=>plane(g,w,h,M('#ffffff',{map:tex('wall',w/2,h/2)}),x,y,z,ry);
  {const t=tex('wall',.5,.5),m=add(g,holedWall(ROOM.n,ROOM.s,0,H,1),M('#ffffff',{map:t}),-X,0,0);m.rotation.y=Math.PI/2;}wall(L,H,X,H/2,0,-Math.PI/2);wall(W,H,0,H/2,ROOM.s,Math.PI);
  const dw=1,dh=2.1,dx=ROOM.doorX,a=dx-dw/2,b=dx+dw/2;wall(a+X,H,(a-X)/2,H/2,ROOM.n,0);wall(X-b,H,(X+b)/2,H/2,ROOM.n,0);wall(dw,H-dh,dx,(H+dh)/2,ROOM.n,0);
  for(const [w,x,z,r] of [[L,-X+.02,0,1],[L,X-.02,0,1],[W,0,ROOM.s-.02,0]])for(const y of [.06,H-.04])box(g,r?.03:w,.1,r?w:.03,dark,x,y,z);
  /* 門框與房門（往房間裡開，鉸鏈在左） */
  for(const x of [a-.03,b+.03])box(g,.1,dh+.06,.2,dark,x,dh/2,ROOM.n-.05);box(g,dw+.16,.1,.2,dark,dx,dh+.05,ROOM.n-.05);
  const door=new THREE.Group();door.position.set(a,0,ROOM.n);g.add(door);box(door,dw-.02,dh-.02,.05,wood,dw/2,dh/2+.01,0);
  for(const z of [.05,-.05]){box(door,.05,.2,.015,metal,dw-.1,1.02,z*.6);box(door,.15,.025,.025,metal,dw-.15,1.05,z*1.2);}
  const mapM=new THREE.MeshStandardMaterial({roughness:.6});const mapG=new THREE.Group();door.add(mapG);box(mapG,.58,.43,.012,dark,dw/2-.02,1.5,.03);plane(mapG,.54,.38,mapM,dw/2-.02,1.5,.038);
  const noM=new THREE.MeshStandardMaterial({roughness:.6,map:canvasTex(256,112,(c,w,h)=>{c.fillStyle='#f3ead2';c.fillRect(0,0,w,h);c.strokeStyle='#8a6a3a';c.lineWidth=8;c.strokeRect(4,4,w-8,h-8);c.fillStyle='#3a2615';c.font=`700 78px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.fillText('606',w/2,h/2+5);})});plane(door,.24,.105,noM,dw/2-.02,1.84,.03);plane(door,.24,.105,noM,dw/2-.02,1.7,-.03,Math.PI);
  /* 門燙：門板中央泛紅（眼鏡無法傳熱，用泛紅和手把震動代替） */
  const heatM=new THREE.MeshBasicMaterial({map:canvasTex(256,512,(c,w,h)=>{c.clearRect(0,0,w,h);c.scale(1,2);const q=c.createRadialGradient(128,128,10,128,128,128);q.addColorStop(0,'rgba(255,96,40,1)');q.addColorStop(.55,'rgba(235,50,20,.6)');q.addColorStop(1,'rgba(200,20,10,0)');c.fillStyle=q;c.fillRect(0,0,256,256);}),transparent:true,opacity:0,depthWrite:false,fog:false}),heat=plane(door,dw-.04,dh-.06,heatM,dw/2,dh/2,.045);heat.visible=false;
  const doorHit=hitBox(door,dw,dh,.1,dw/2,dh/2,.02);
  /* 書桌：會滑動，桌下可以躲 */
  const desk=new THREE.Group();desk.position.set(-1.27,0,-.3);g.add(desk);const legM=wood.clone(),legs=[];box(desk,.84,.05,1.5,wood,0,.8,0);box(desk,.76,.08,1.4,dark,0,.74,0);
  for(const x of [-.36,.36])for(const z of [-.69,.69])legs.push(box(desk,.08,.78,.08,legM,x,.39,z));
  const leg=legs[2],legHits=legs.map(l=>hitBox(desk,.2,.78,.2,l.position.x,.39,l.position.z)),legHit=legHits[2];  /* 四支桌腳都可以握 */
  const glass=add(desk,new THREE.CylinderGeometry(.035,.03,.12,12),M('#cfe6ee',{transparent:true,opacity:.55}),-.05,.885,.35),vase=add(desk,new THREE.CylinderGeometry(.03,.05,.18,12),M('#8d8478'),-.2,.915,-.4);
  /* 床、衣櫃、掛畫、吊燈、窗 */
  const bed=new THREE.Group();g.add(bed);box(bed,1.05,.3,2.1,wood,1.15,.2,.05);box(bed,1.0,.2,2.0,white,1.15,.44,.07);box(bed,1.06,.1,1.35,M('#e9e6df'),1.15,.55,.42);box(bed,1.05,1,.08,wood,1.15,.5,-1.02);const pil=add(bed,new THREE.SphereGeometry(.3,18,12),white,1.15,.6,-.68);pil.scale.set(1,.3,.62);
  /* 衣櫃：米白、比房門矮、裡面掛衣服，避免被看成另一扇門 */
  const ward=new THREE.Group(),cream=M('#f6f1e4'),trim=M('#cfc4ab'),inner=M('#b9ad95'),WH=1.65;ward.position.set(1.0,0,-1.98);g.add(ward);box(ward,.76,WH-.04,.03,inner,0,WH/2,-.27);for(const x of [-.38,.38])box(ward,.04,WH,.58,cream,x,WH/2,0);for(const y of [.05,.42])box(ward,.72,.04,.56,cream,0,y,0);box(ward,.86,.05,.66,trim,0,WH,.01);
  const rod=add(ward,new THREE.CylinderGeometry(.012,.012,.72,8),metal,0,1.5,0);rod.rotation.z=Math.PI/2;
  ['#4f7fa8','#d9785f','#f2efe6','#6f9a72','#d8b04a'].forEach((c,i)=>{const h=new THREE.Group();h.position.set(-.2+i*.1,1.5,0);h.rotation.y=1.1;ward.add(h);const len=.55+(i*37%3)*.1,s=new THREE.Shape();[[-.05,-.07],[-.2,-.13],[-.24,-.36],[-.17,-.37],[-.15,-.24],[-.15,-len],[.15,-len],[.15,-.24],[.17,-.37],[.24,-.36],[.2,-.13],[.05,-.07]].forEach(([x,y],k)=>s[k?'lineTo':'moveTo'](x,y));add(h,new THREE.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false}),M(c),0,0,-.0175);box(h,.012,.08,.012,metal,0,-.035,0);});
  const wd=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.4,0,.3);ward.add(p);box(p,.39,WH-.08,.025,cream,-s*.2,WH/2,0);for(const [y,h] of [[.42,.6],[1.17,.78]]){box(p,.29,h,.006,trim,-s*.2,y,.014);box(p,.26,h-.03,.008,cream,-s*.2,y,.015);}add(p,new THREE.SphereGeometry(.018,12,8),metal,-s*.365,.85,.03);return p;});
  const pic=new THREE.Group();pic.position.set(X-.03,1.75,.1);pic.rotation.y=-Math.PI/2;g.add(pic);box(pic,.8,.64,.03,dark,0,-.32,0);plane(pic,.7,.54,M('#ffffff',{map:tex('picture')}),0,-.32,.018);
  const lamp=new THREE.Group();lamp.position.set(0,H,.2);g.add(lamp);add(lamp,new THREE.CylinderGeometry(.008,.008,.5,6),M('#2b2522'),0,-.25,0);add(lamp,new THREE.CylinderGeometry(.05,.2,.16,24,1,true),M('#7a4d2a',{side:THREE.DoubleSide}),0,-.55,0);
  const bulb=add(lamp,new THREE.SphereGeometry(.05,12,8),new THREE.MeshBasicMaterial({color:'#fff0c4'}),0,-.6,0),light=new THREE.PointLight('#ffd9a0',9,9,1.4);light.position.y=-.68;lamp.add(light);
  const cur=M('#a59a86');for(const z of [.68,1.93])for(let i=0;i<4;i++)add(g,new THREE.CylinderGeometry(.035,.035,1.4,8),cur,-X+.09,1.4,z+(i-1.5)*.055);
  const sill=box(g,.2,.03,1.1,wood,-X+.1,.86,1.3);
  /* 浴室：白色門、門牌、門下通風口；裡面的空間只在走進去時顯示 */
  const BX=1.1,bw=.78,bd=new THREE.Group(),tile=canvasTex(256,256,(c,w,h)=>{c.fillStyle='#e6efef';c.fillRect(0,0,w,h);c.strokeStyle='#b5c4c5';c.lineWidth=5;for(let i=0;i<=4;i++){c.strokeRect(i*64-64,-5,64,h+10);c.strokeRect(-5,i*64-64,w+10,64);}});tile.wrapS=tile.wrapT=THREE.RepeatWrapping;tile.repeat.set(3,4);
  const bdoor=p=>{box(p,bw,2,.04,M('#fbfcfb'),0,1.01,0);for(const x of [-bw/2-.03,bw/2+.03])box(p,.07,2.08,.06,M('#cfdcdc'),x,1.04,0);box(p,bw+.13,.07,.06,M('#cfdcdc'),0,2.07,0);for(let i=0;i<5;i++)box(p,.4,.014,.012,M('#5d6b6c'),0,.12+i*.035,.024);add(p,new THREE.SphereGeometry(.03,12,8),metal,-bw/2+.08,1,.05);};
  bd.position.set(BX,0,ROOM.s-.025);bd.rotation.y=Math.PI;g.add(bd);bdoor(bd);plane(bd,.36,.18,new THREE.MeshStandardMaterial({roughness:.6,map:canvasTex(256,128,(c,w,h)=>{c.fillStyle='#2878b0';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font=`700 76px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.fillText('浴室',w/2,h/2+5);})}),0,1.6,.026);
  const bathHit=hitBox(g,bw+.1,2.05,.14,BX,1.03,ROOM.s-.05),winHit=hitBox(g,.14,1.25,1.2,-X+.06,1.45,1.3),handleHit=hitBox(door,.26,.3,.16,dw-.13,1.04,.06);
  const bath=new THREE.Group();bath.visible=false;g.add(bath);const bz=ROOM.s+.06;add(bath,new THREE.BoxGeometry(1.6,2.4,1.9),M('#ffffff',{map:tile,side:THREE.BackSide}),BX,1.2,bz+.95);const bi=new THREE.Group();bi.position.set(BX,0,bz+.03);bath.add(bi);bdoor(bi);
  box(bath,.36,.38,.5,white,BX+.5,.2,bz+1.5);box(bath,.4,.4,.16,white,BX+.5,.6,bz+1.8);box(bath,.45,.12,.36,white,BX-.55,.82,bz+1.65);box(bath,.42,.6,.02,M('#a9c3cf',{metalness:.6,roughness:.2}),BX-.55,1.5,bz+1.88);
  /* 鞋子、手電筒、打火機、毛巾、手機 */
  /* 運動鞋：鞋底、鞋面、鞋口、鞋帶、鞋頭都做出來；鞋尖朝 -z */
  const shoes=new THREE.Group();g.add(shoes);{
    const L0=.27,lerp=(k,v)=>{const n=k.length-1;let i=0;while(i<n-1&&v>k[i+1][0])i++;const [a,x]=k[i],[b,y]=k[i+1],u=Math.min(1,Math.max(0,(v-a)/(b-a))),s=u*u*(3-2*u);return x+(y-x)*s;};
    const wid=v=>lerp([[0,.003],[.035,.022],[.12,.034],[.4,.036],[.7,.047],[.9,.04],[1,.014]],v),top=v=>lerp([[0,.05],[.035,.08],[.14,.093],[.38,.088],[.62,.066],[.85,.043],[1,.02]],v),zz=v=>(.5-v)*L0;
    const loft=(w,h,y0,m)=>{const N=26,K=18,p=[],ix=[];for(let i=0;i<=N;i++)for(let k=0;k<=K;k++){const a=k/K*Math.PI,c=Math.cos(a);p.push(Math.sign(c)*Math.pow(Math.abs(c),.75)*w(i/N),y0+Math.pow(Math.sin(a),.62)*h(i/N),zz(i/N));}for(let i=0;i<N;i++)for(let k=0;k<K;k++){const a=i*(K+1)+k,b=a+K+1;ix.push(a,a+1,b,b,a+1,b+1);}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(p,3));q.setIndex(ix);q.computeVertexNormals();return new THREE.Mesh(q,m);};
    const blue=M('#c8452f',{side:THREE.DoubleSide}),rub=M('#f7f7f2',{side:THREE.DoubleSide}),ink=M('#1c2530'),lace=M('#ffffff');
    for(const s of [-1,1]){const k=new THREE.Group();k.position.x=s*.062;shoes.add(k);
      const sh=new THREE.Shape();const pv=i=>.5-.5*Math.cos(i/40*Math.PI),ow=v=>wid(v)*1.04+.0025;for(let i=0;i<=40;i++)sh[i?'lineTo':'moveTo'](ow(pv(i)),-zz(pv(i))*1.03);for(let i=40;i>=0;i--)sh.lineTo(-ow(pv(i)),-zz(pv(i))*1.03);const lay=(d,y,m)=>{const o=add(k,new THREE.ExtrudeGeometry(sh,{depth:d-.004,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2}),m,0,y+.002,0);o.rotation.x=-Math.PI/2;};lay(.008,0,ink);lay(.02,.007,rub);
      k.add(loft(wid,top,.022,blue));k.add(loft(v=>v<.84?0:wid(v)*1.05,v=>v<.84?0:top(v)*1.07,.023,rub));
      const mouth=add(k,new THREE.SphereGeometry(1,20,12),ink,0,.105,.068);mouth.scale.set(.026,.012,.052);mouth.rotation.x=-.1;const rim=add(k,new THREE.TorusGeometry(1,.17,10,28),M('#8f2c1e'),0,.108,.068);rim.rotation.x=Math.PI/2-.1;rim.scale.set(.029,.055,.03);
      for(let i=0;i<4;i++){const v=.47+i*.085,b=box(k,.044-i*.003,.006,.009,lace,0,.024+top(v)*1.0,zz(v));b.rotation.x=-.32;b.rotation.y=(i%2?1:-1)*.16;}
      for(const x of [-1,1]){const st=box(k,.003,.03,.05,lace,x*.037,.055,-.002);st.rotation.x=.5;}}}
  /* 藍白拖：白色鞋床有橫紋、藍色鞋底，兩條藍帶在腳背交叉；鞋尖朝 -z */
  const slip=new THREE.Group();g.add(slip);{
    const L0=.275,rib=canvasTex(32,128,(c,w,h)=>{c.fillStyle='#e9f2f5';c.fillRect(0,0,w,h);for(let i=0;i<8;i++){c.fillStyle='#bccfd8';c.fillRect(0,i*16,w,4);c.fillStyle='#ffffff';c.fillRect(0,i*16+5,w,4);}});rib.wrapS=rib.wrapT=THREE.RepeatWrapping;rib.repeat.set(10,28);
    const blue=M('#1440e6',{roughness:.45,emissive:'#0a2a9a',emissiveIntensity:.3}),base=M('#1238b8',{roughness:.6,emissive:'#0a2a9a',emissiveIntensity:.15}),bed0=M('#ffffff',{map:rib,roughness:.7}),side=M('#e4eef2',{roughness:.7}),z=v=>(v-.5)*L0;
    /* 帶子：t 從前面的固定點繞過腳背，到另一側後面的固定點 */
    const strap=(m,lift)=>{const N=30,p=[],ix=[],K=8;for(let i=0;i<=N;i++){const t=i/N,a=t*Math.PI,c=Math.cos(a),q=Math.sin(a),x=-m*c*.047,y=.018+Math.pow(q,.72)*(.05+lift),cz=z(.28+.27*t*t-.15*t*(1-t)),hw=.0095+.0125*Math.pow(q,.8),nx=-m*c,ny=q*.9+.12,nl=Math.hypot(nx,ny),n=[nx/nl,ny/nl];
        for(let k=0;k<K;k++){const b=k/K*6.2832,u=Math.sign(Math.cos(b))*Math.pow(Math.abs(Math.cos(b)),.5)*hw,o=Math.sin(b)*.0028;p.push(x+n[0]*o,y+n[1]*o,cz+u);}}
      for(let i=0;i<N;i++)for(let k=0;k<K;k++){const a=i*K+k,b=i*K+(k+1)%K;m>0?ix.push(a,b,a+K,b,b+K,a+K):ix.push(a,a+K,b,b,a+K,b+K);}
      const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(p,3));q.setIndex(ix);q.computeVertexNormals();return q;};
    for(const s of [-1,1]){const k=new THREE.Group();k.position.x=s*.06;slip.add(k);
      const sh=new THREE.Shape(),hw=v=>(.0445+.0045*Math.cos((v-.24)*3.6))*Math.pow(Math.max(0,1-Math.pow(Math.abs(2*v-1),3.6)),.5),P=[];for(let i=0;i<=48;i++){const v=.5-.5*Math.cos(i/48*Math.PI);P.push([hw(v)-s*.004*Math.pow(1-v,2),-z(v)]);}for(let i=47;i>0;i--){const v=.5-.5*Math.cos(i/48*Math.PI);P.push([-hw(v)-s*.004*Math.pow(1-v,2),-z(v)]);}P.forEach(([x,y],i)=>sh[i?'lineTo':'moveTo'](x,y));
      const lay=(d,y,m)=>{const o=add(k,new THREE.ExtrudeGeometry(sh,{depth:d-.004,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2}),m,0,y+.002,0);o.rotation.x=-Math.PI/2;};lay(.011,0,base);lay(.013,.011,[bed0,side]);
      for(const m of [-1,1])add(k,strap(m,m>0?.003:0),blue);
      for(const x of [-1,0,1])add(k,new THREE.SphereGeometry(.0028,8,6),blue,x*.012,.0735-Math.abs(x)*.002,z(.312)+x*.003);}}
  const shoeHit=hitBox(shoes,.32,.2,.36,0,.08,0),slipHit=hitBox(slip,.32,.18,.36,0,.07,0);
  const torch=new THREE.Group();g.add(torch);const yel=M('#e7a71d',{roughness:.5});const tb=add(torch,new THREE.CylinderGeometry(.02,.02,.16,16),yel,0,0,.03);tb.rotation.x=Math.PI/2;const th=add(torch,new THREE.CylinderGeometry(.036,.022,.06,16),M('#25282b'),0,0,-.08);th.rotation.x=-Math.PI/2;const tl=add(torch,new THREE.CircleGeometry(.031,16),new THREE.MeshBasicMaterial({color:'#8d9094'}),0,0,-.112);tl.rotation.y=Math.PI;const torchHit=hitBox(torch,.16,.12,.28);
  const lighter=new THREE.Group();g.add(lighter);box(lighter,.025,.018,.06,M('#d3302b'),0,0,0);box(lighter,.025,.018,.018,metal,0,0,-.039);const lighterHit=hitBox(lighter,.12,.1,.14);
  const towel=new THREE.Group();g.add(towel);const tw=M('#f7f5ef');for(let i=0;i<3;i++){const r=add(towel,new THREE.CylinderGeometry(.055,.055,.32,14),tw,(i-1)*.325,0,0);r.rotation.z=Math.PI/2;}const towelHit=hitBox(towel,1,.22,.22);
  box(g,.06,.03,.24,metal,-1.42,1.0,ROOM.n+.12);box(g,.06,.03,.24,metal,-.98,1.0,ROOM.n+.12);
  const phone=new THREE.Group();g.add(phone);box(phone,.075,.01,.155,M('#20262b'),0,0,0);const scr=add(phone,new THREE.PlaneGeometry(.066,.14),new THREE.MeshBasicMaterial({color:'#5aa9d6'}),0,.006,0);scr.rotation.x=-Math.PI/2;const phoneHit=hitBox(phone,.18,.12,.26);
  /* 行李箱 */
  const bag=new THREE.Group();g.add(bag);{const bm=M('#2f7f86',{roughness:.5}),bd2=M('#1d4a50');box(bag,.4,.54,.22,bm,0,.33,0);for(let i=-2;i<=2;i++)box(bag,.018,.5,.226,bd2,i*.075,.33,0);for(const x of [-.15,.15])for(const z of [-.07,.07])add(bag,new THREE.SphereGeometry(.028,10,8),M('#22262a'),x,.03,z);for(const x of [-.09,.09])box(bag,.014,.34,.014,metal,x,.76,-.08);box(bag,.2,.026,.03,M('#22262a'),0,.93,-.08);}const bagHit=hitBox(bag,.46,1,.32,0,.5,0),deskHit=hitBox(desk,.9,.86,1.56,0,.43,0);
  /* 地震時掉落、震後的碎玻璃與掉下的畫 */
  const falls=[];[['#b98d5a',.3,.2,.24,1.5],['#9fb0c4',.26,.07,.2,1.2],['#c7b8a0',.26,.07,.2,.95]].forEach(([c,w,h,d,y],i)=>{const o=box(g,w,h,d,M(c),0,0,0);falls.push({o,y,t:.9+i*.8,x:.8+i*.16,z:-1.5+i*.14});});
  /* 碎玻璃：大小不一的多邊形碎片，各自微微翹起，手電筒掃過會閃 */
  const shards=new THREE.Group();g.add(shards);{const R=n=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v);},p=[],e=[];
    const piece=(n,cx,cz,s)=>{const k=3+Math.floor(R(n)*3),q=[],a0=R(n+.1)*6.3,tx=(R(n+.2)-.5)*.5,tz=(R(n+.3)-.5)*.5,st=.45+R(n+.4)*.55;for(let i=0;i<k;i++){const a=a0+(i+R(n+i*.7+.5)*.55)/k*6.283,r=s*(.55+R(n+i*.9+.6)*.6),x=Math.cos(a)*r,z=Math.sin(a)*r*st;q.push([cx+x,x*tx+z*tz,cz+z]);}const lo=Math.min(...q.map(v=>v[1]));q.forEach(v=>{v[1]+=.005-lo;});for(let i=1;i<k-1;i++)p.push(...q[0],...q[i+1],...q[i]);for(let i=0;i<k;i++)e.push(...q[i],...q[(i+1)%k]);};
    for(let i=0;i<70;i++){const a=R(i+200)*6.283,r=Math.pow(R(i+300),.7)*.62;piece(i+1,-.35+Math.cos(a)*r*.85,-1.0+Math.sin(a)*r,i<14?.045+R(i+400)*.035:.008+R(i+500)*.02);}
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(p,3));sg.computeVertexNormals();shards.add(new THREE.Mesh(sg,new THREE.MeshStandardMaterial({color:'#a9c6d2',roughness:.12,metalness:.35,transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false})));
    const eg=new THREE.BufferGeometry();eg.setAttribute('position',new THREE.Float32BufferAttribute(e,3));shards.add(new THREE.LineSegments(eg,new THREE.LineBasicMaterial({color:'#dcecf2',transparent:true,opacity:.6})));}
  /* 家具底下的柔和陰影：先畫好的貼圖，不用即時陰影，眼鏡才跑得順 */
  const blobT=canvasTex(128,128,(c,w,h)=>{c.filter='none';const d=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const f=v=>{const u=Math.min(v,1-v)/.24;return u>=1?1:u*u*(3-2*u);};d.data[(y*w+x)*4+3]=255*f((x+.5)/w)*f((y+.5)/h);}c.putImageData(d,0,0);});
  const blob=(p,w,d,x,z,o=.55,y=.003)=>{const m=add(p,new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:blobT,transparent:true,opacity:o,depthWrite:false}),x,y,z);m.rotation.x=-Math.PI/2;return m;};
  blob(desk,1.15,1.8,0,0,.5);blob(g,1.45,2.55,1.15,.03,.65);blob(ward,1.0,.86,0,.05,.6);const shoeShade=blob(shoes,.34,.4,0,0,.6,.004);blob(slip,.34,.4,0,0,.6,.0045);
  const edge=add(g,new THREE.PlaneGeometry(W,L),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasTex(128,176,(c,w,h)=>{const d=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const m=Math.min(x,w-1-x,y,h-1-y)/20;d.data[(y*w+x)*4+3]=m<1?120*(1-m)*(1-m):0;}c.putImageData(d,0,0);})}),0,.0025,0);edge.rotation.x=-Math.PI/2;
  /* 停電後：窗外的光斜斜照進來，地上有窗框的影子 */
  const moonG=new THREE.Group();g.add(moonG);moonG.visible=false;{const pt=add(moonG,new THREE.PlaneGeometry(1.75,1.5),new THREE.MeshBasicMaterial({transparent:true,opacity:.42,depthWrite:false,blending:THREE.AdditiveBlending,map:canvasTex(256,256,(c,w,h)=>{c.filter='blur(5px)';for(const y of [44,136]){c.beginPath();c.moveTo(26,y-14);c.lineTo(220,y+18);c.lineTo(220,y+92);c.lineTo(26,y+60);c.closePath();const q=c.createLinearGradient(20,0,226,0);q.addColorStop(0,'rgba(120,160,225,.95)');q.addColorStop(1,'rgba(70,105,175,.25)');c.fillStyle=q;c.fill();}})}),-.6,.0035,1.45);pt.rotation.x=-Math.PI/2;}
  const moon=new THREE.SpotLight('#86a9ea',0,9,.8,.9,1);moon.position.set(-X-.5,2.3,1.75);moon.target.position.set(.5,.2,-.3);g.add(moon,moon.target);
  const dustG=new THREE.BufferGeometry(),dp=new Float32Array(180);for(let i=0;i<60;i++){dp[i*3]=(i*37%100/100-.5)*W*.95;dp[i*3+1]=i*61%100/100*H;dp[i*3+2]=(i*83%100/100-.5)*L*.95;}dustG.setAttribute('position',new THREE.BufferAttribute(dp,3));const dust=new THREE.Points(dustG,new THREE.PointsMaterial({color:'#efe4cd',size:.018,transparent:true,opacity:.8}));g.add(dust);

  /* ---------- 走廊 ---------- */
  const hall=new THREE.Group();g.add(hall);const D=HALL.z0-HALL.z1,zc=(HALL.z0+HALL.z1)/2,LX=HALL.x*2,hw=(w,h,x,y,z,ry)=>plane(hall,w,h,M('#cfc6b6',{map:tex('wall',w/2,h/2)}),x,y,z,ry);
  const hf=add(hall,new THREE.PlaneGeometry(LX,D+.24),M('#ffffff',{map:tex('carpet',LX/1.7,1)}),0,-.002,zc+.06);hf.rotation.x=-Math.PI/2;const hc=add(hall,new THREE.PlaneGeometry(LX,D),M('#a89f90'),0,HALL.h,zc);hc.rotation.x=Math.PI/2;
  {let x0=-HALL.x;for(const [l,r] of [[-7.2,-6.2],[5.35,6.35],[HALL.x,HALL.x]]){hw(l-x0,HALL.h,(l+x0)/2,HALL.h/2,HALL.z1,0);x0=r;}}
  /* 通往安全梯 B 的岔路：兩邊各留一個口，沒用到的那邊用牆補上 */
  const branch=[-6.7,5.85].map(x=>{const k=new THREE.Group(),d=4,wm=M('#cfc6b6',{map:tex('wall',1.2,1.25)});hall.add(k);k.position.set(x,0,HALL.z1);plane(k,d,HALL.h,wm,-.5,HALL.h/2,-d/2,Math.PI/2);plane(k,d,HALL.h,wm,.5,HALL.h/2,-d/2,-Math.PI/2);const f=add(k,new THREE.PlaneGeometry(1,d),M('#ffffff',{map:tex('carpet',.6,1.4)}),0,-.002,-d/2);f.rotation.x=-Math.PI/2;const c=add(k,new THREE.PlaneGeometry(1,d),M('#a89f90'),0,HALL.h,-d/2);c.rotation.x=Math.PI/2;plane(k,1,HALL.h,M('#7d8788'),0,HALL.h/2,-d);box(k,.7,.06,.06,metal,0,1,-d+.05);
    return {k,wall:hw(1,HALL.h,x,HALL.h/2,HALL.z1,0)};});
  hw(HALL.x+a,HALL.h,(a-HALL.x)/2,HALL.h/2,HALL.z0,Math.PI);hw(HALL.x-b,HALL.h,(HALL.x+b)/2,HALL.h/2,HALL.z0,Math.PI);hw(dw,HALL.h-dh,dx,(HALL.h+dh)/2,HALL.z0,Math.PI);hw(D,HALL.h,-HALL.x,HALL.h/2,zc,Math.PI/2);hw(D,HALL.h,HALL.x,HALL.h/2,zc,-Math.PI/2);
  for(let i=-3;i<=3;i++){const x=i*2.1;box(hall,1,2.12,.06,dark,x+.6,1.06,HALL.z1+.03);box(hall,.86,2.03,.07,wood,x+.6,1.02,HALL.z1+.04);if(Math.abs(x-dx)>1.3){box(hall,1,2.12,.06,dark,x,1.06,HALL.z0-.03);box(hall,.86,2.03,.07,wood,x,1.02,HALL.z0-.04);}}
  /* 走廊兩端：一邊安全梯，一邊電梯與儲藏室；每局換邊 */
  const endS=new THREE.Group(),endE=new THREE.Group();hall.add(endS,endE);const steel=M('#7d8788',{metalness:.35,roughness:.5});box(endS,.05,2.2,1.12,M('#59625f'),0,1.1,0);const sd=box(endS,.06,2.1,1,steel,-.01,1.05,0);box(endS,.06,.06,.8,metal,-.07,1.0,0);const sign=add(endS,new THREE.PlaneGeometry(.8,.3),new THREE.MeshBasicMaterial({map:signTex(),fog:false}),-.06,2.34,0);sign.rotation.y=-Math.PI/2;const stairHit=hitBox(endS,.14,2.1,1,-.03,1.05,0);
  for(const z of [-.42,.12]){box(endE,.05,2.1,.5,M('#56595b'),0,1.05,z);for(const s of [-1,1])box(endE,.06,2,.22,M('#a9adb0',{metalness:.6,roughness:.35}),-.01,1,z+s*.113);}box(endE,.05,2,.4,M('#8d8672'),0,1,.6);
  const arrows=[-1,1].map(s=>{const h=new THREE.Shape();[[.45,0],[.05,.32],[.05,.13],[-.4,.13],[-.4,-.13],[.05,-.13],[.05,-.32]].forEach(([x,y],i)=>h[i?'lineTo':'moveTo'](x*s,y));const o=add(hall,new THREE.ShapeGeometry(h),new THREE.MeshBasicMaterial({color:'#ffd34d',side:THREE.DoubleSide,fog:false}),dx+s*.8,.02,-3.72);o.rotation.x=-Math.PI/2;return {o,s,hit:hitBox(hall,1.1,.3,.8,dx+s*.8,.15,-3.72)};});
  /* 煙：走廊塞滿到地面 */
  const st=smokeTex(),smoke=new THREE.Group();g.add(smoke);const puffs=[];for(let i=0;i<34;i++){const m=new THREE.SpriteMaterial({map:st,transparent:true,opacity:0,depthWrite:false,fog:false}),p=new THREE.Sprite(m);p.userData={x:dx+((i*61%100)/100-.5)*3.2,y:.1+(i*37%100)/100*2.2,z:-2.75-(i%6)*.2,s:1.2+(i%4)*.25,o:.95};smoke.add(p);puffs.push(p);}
  /* 濃煙牆：從天花板蓋到地面，門口看不到任何可以鑽過去的空隙 */
  const wt=canvasTex(512,512,g=>{g.fillStyle='rgba(46,46,46,.97)';g.fillRect(0,0,512,512);for(let i=0;i<90;i++){const x=i*197%512,y=i*311%512,s=50+i*29%80,c=40+i*23%60,q=g.createRadialGradient(x,y,0,x,y,s);q.addColorStop(0,`rgba(${c},${c},${c},.55)`);q.addColorStop(1,`rgba(${c},${c},${c},0)`);g.fillStyle=q;g.fillRect(0,0,512,512);}}),wallM=new THREE.MeshBasicMaterial({map:wt,transparent:true,opacity:0,depthWrite:false,fog:false});const sw=plane(smoke,3.2,2.5,wallM,dx,1.25,-2.62);sw.renderOrder=1;const low=add(smoke,new THREE.PlaneGeometry(1.0,.34),wallM,dx,.05,-2.47);low.rotation.x=-Math.PI/2;low.renderOrder=1;puffs.forEach(p=>{p.renderOrder=2;});
  const wisps=[];for(let i=0;i<18;i++){const p=new THREE.Sprite(new THREE.SpriteMaterial({map:st,color:new THREE.Color(5,5,5.2),transparent:true,opacity:0,depthWrite:false}));p.renderOrder=3;smoke.add(p);wisps.push(p);}

  const ext=makeOutside(g,st);
  const S={shake:0,dark:false,smoke:0,wisp:0,hot:0,fill:0,t:0,ts:0};
  const looks=(p,...skip)=>p.children.filter(o=>!skip.includes(o));
  const slots={shoes:{into:shoes,hide:looks(shoes,shoeHit,shoeShade)},torch:{into:torch,hide:looks(torch,torchHit,tl)},lighter:{into:lighter,hide:looks(lighter,lighterHit)},towel:{into:towel,hide:looks(towel,towelHit)},bed:{into:bed,hide:looks(bed)}};
  const api={g,slots,ext,slip,slipHit,bag,bagHit,deskHit,branch,bath,bathHit,winHit,handleHit,mapG,door,doorHit,desk,leg,legM,legHit,legHits,shoes,shoeHit,torch,torchHit,torchLens:tl,lighter,lighterHit,towel,towelHit,phone,phoneHit,screen:scr,arrows,stairHit,stairDoor:sd,hall,sign,endS,endE,light,bulb,S,
    setSide(s){mapM.map&&mapM.map.dispose();mapM.map=mapTex(s);mapM.needsUpdate=true;const p=(o,k)=>{o.position.set(k*(HALL.x-.03),0,zc);o.rotation.y=k>0?0:Math.PI;};p(endS,s);p(endE,-s);branch.forEach((b,i)=>{const open=(i?1:-1)===-s;b.k.visible=open;b.wall.visible=!open;});},
    home(){shoes.position.set(-.74,0,-.3);shoes.rotation.set(0,1.05,0);slip.position.set(-.66,0,.16);slip.rotation.set(0,1.3,0);slip.visible=true;bag.position.set(.3,0,.95);bag.rotation.set(0,-Math.PI/2,0);ext.gearHome();g.attach(torch);torch.position.set(-.95,.86,-.06);torch.rotation.set(0,-.6,0);torch.scale.setScalar(1);lighter.position.set(-.97,.836,-.5);lighter.rotation.set(0,.7,0);lighter.visible=shoes.visible=torch.visible=true;
      api.rackTowel();g.attach(phone);phone.position.set(sill.position.x,.882,1.15);phone.rotation.set(0,.4,0);phone.scale.setScalar(1);tl.material.color.set('#8d9094');},
    rackTowel(){g.attach(towel);towel.position.set(-1.2,1.09,ROOM.n+.14);towel.rotation.set(0,0,0);towel.scale.set(.52,1,1);},
    setMoon(on){moon.intensity=on?5:0;moonG.visible=on;},
    setDark(d){S.dark=d;api.setMoon(d);light.intensity=d?0:9;bulb.material.color.set(d?'#3a3a3a':'#fff0c4');},
    /* 震後狀態：畫掉下來、櫃門打開、碎玻璃 */
    setAfter(d){shards.visible=d;glass.visible=!d;if(d){pic.position.set(X-.32,.03,1.55);pic.rotation.set(-Math.PI/2,0,.5);}else{pic.position.set(X-.03,1.75,.1);pic.rotation.set(0,-Math.PI/2,0);}falls.forEach(f=>{f.o.visible=d;f.o.position.set(f.x,.05+f.o.geometry.parameters.height/2-.05,f.z);f.o.rotation.set(0,f.t,0);});wd[0].rotation.y=d?-1.3:0;wd[1].rotation.y=d?.5:0;vase.rotation.z=d?Math.PI/2:0;vase.position.y=d?.86:.915;S.ts=0;},
    startShake(){S.shake=1;S.ts=0;falls.forEach(f=>{f.o.visible=false;});},stopShake(){S.shake=0;},
    tick(dt,calm){S.t+=dt;ext.tick(dt,S.t);const t=S.t,k=S.amp=(S.amp||0)+(S.shake-(S.amp||0))*Math.min(1,dt*2.2);
      lamp.rotation.set(Math.sin(t*4.1)*.5*k,0,Math.sin(t*4.7+1)*.6*k);desk.position.x=-1.27+Math.sin(t*9)*.022*k;desk.position.z=-.3+Math.sin(t*7.3)*.035*k;ward.rotation.z=Math.sin(t*8)*.035*k;ward.rotation.x=Math.abs(Math.sin(t*6.1))*.03*k;
      if(S.shake){S.ts+=dt;wd[0].rotation.y=-Math.min(1.3,S.ts*1.1)+Math.sin(t*6)*.12*k;wd[1].rotation.y=Math.min(.6,S.ts*.6)+Math.sin(t*7)*.1*k;pic.rotation.z=Math.sin(t*6)*.13*k;vase.rotation.z=Math.min(Math.PI/2,Math.max(0,S.ts-1)*3);vase.position.y=S.ts>1.3?.86:.915;
        falls.forEach(f=>{const q=S.ts-f.t;if(q<0)return;f.o.visible=true;const e=f.o.geometry.parameters.height/2;f.o.position.set(THREE.MathUtils.lerp(1.0,f.x,Math.min(1,q*1.7)),Math.max(e,f.y-4.9*q*q),THREE.MathUtils.lerp(-1.9,f.z,Math.min(1,q*1.7)));f.o.rotation.set(0,f.t+Math.min(q,.6)*2,q<.55?q*2:0);});}
      dust.visible=k>.05;if(dust.visible){for(let i=1;i<dp.length;i+=3){dp[i]-=dt*.35;if(dp[i]<0)dp[i]=H;}dustG.attributes.position.needsUpdate=true;}
      S.sm=(S.sm||0)+(S.smoke-(S.sm||0))*Math.min(1,dt*1.5);smoke.visible=S.sm>.01||S.wisp>0||S.fill>0;wallM.opacity=S.sm>.3?S.sm*.97:0;
      if(S.sm>.01)puffs.forEach((p,i)=>{const u=p.userData;p.position.set(u.x+Math.sin(t*.35+i)*.18,u.y+Math.sin(t*.5+i*2)*.07,u.z+(S.leak||0)*(i%3?0:.55));p.scale.setScalar(u.s*(.8+.2*S.sm));p.material.rotation=i+t*.06*(i%2?1:-1);p.material.opacity=u.o*S.sm;});else puffs.forEach(p=>{p.material.opacity=0;});
      heat.visible=S.hot>.01;heatM.opacity=S.hot*(.62+Math.sin(t*3)*.12);
      wisps.forEach((p,i)=>{const q=(t*.28+i*.37)%1;if(S.fill){const f=S.fill;p.position.set(BX+(i/17-.5)*(.4+q*1),.12+q*1.7*f,bz+.12+q*1.3);p.scale.setScalar(.3+q*1.1*f);p.material.opacity=Math.min(1,q*8)*(1-q*.6)*.75*Math.min(1,f*3);return;}p.position.set(dx+(i/17-.5)*.86,.03+q*.75,ROOM.n+.08+q*.22);p.scale.setScalar(.22+q*.5);p.material.opacity=S.wisp*Math.min(1,q*8)*(1-q);});}
  };
  api.setSide(1);api.home();api.setAfter(false);return api;
}
