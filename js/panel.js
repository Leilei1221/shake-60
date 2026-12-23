/* 說明板：一張畫布，可以放文字、選項和圖片。按鈕位置記在 hits，用射線的 uv 判斷點到哪一個。 */
import * as THREE from 'three';
const W=1200,H=1000,FONT='"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
export function makePanel(){
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  const g=new THREE.Group(),m=new THREE.Mesh(new THREE.PlaneGeometry(1.08,.9),new THREE.MeshBasicMaterial({map:t,transparent:true,depthTest:false,fog:false,toneMapped:false}));m.renderOrder=20;g.add(m);
  const hl=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffd34d',transparent:true,opacity:.28,depthTest:false,fog:false}));hl.renderOrder=21;hl.visible=false;hl.position.z=.002;g.add(hl);
  let hits=[],bottom=0,last=null,sure=false;
  /* 中文換行；標點不放行首 */
  function lines(s,w){const o=[];let l='';for(const ch of s){if(x.measureText(l+ch).width>w&&!'，。、？！；：」）'.includes(ch)){o.push(l);l=ch;}else l+=ch;}if(l)o.push(l);return o;}
  function draw(d,dry){let y=36;const pad=52,iw=W-pad*2;
    const text=(s,size,color,o={})=>{x.font=`${o.b?700:400} ${size}px ${FONT}`;x.textBaseline='top';x.textAlign='left';for(const l of lines(s,o.w||iw)){if(!dry){x.fillStyle=color;x.fillText(l,o.x||pad,y);}y+=size*1.42;}y+=o.gap??12;};
    if(d.img){const h=iw*9/16*.72,w=h*16/9;if(!dry&&d.img.complete)x.drawImage(d.img,(W-w)/2,y,w,h);y+=h+18;}
    if(d.tag)text(d.tag,34,d.tagColor||'#9fe0bd',{b:1,gap:4});if(d.title)text(d.title,56,d.titleColor||'#fff',{b:1});if(d.body)text(d.body,40,'#e3ece8');if(d.stem)text(d.stem,50,'#ffe27a',{b:1,gap:16});if(d.result)text(d.result,44,'#ffc27d',{b:1});if(d.ex)text(d.ex,40,'#e3ece8');if(d.act)text(d.act,48,'#ffe27a',{b:1});
    for(const b of d.btns||[]){x.font=`700 42px ${FONT}`;const ls=lines((b.k?b.k+'　':'')+b.t,iw-60),h=ls.length*58+34;if(!dry){x.fillStyle=b.main?'#148a4a':'#2f4a57';x.beginPath();x.roundRect(pad,y,iw,h,20);x.fill();x.fillStyle='#fff';x.textBaseline='top';ls.forEach((l,i)=>x.fillText(l,pad+30,y+20+i*58));hits.push({id:b.id,x:pad,y,w:iw,h});}y+=h+16;}
    return y;}
  const api={g,mesh:m,
    /* 離開要按兩次：第一次只換按鈕的字，遊戲內容不動 */
    sure(v){sure=v;if(last)api.draw(last);},get asking(){return sure;},
    set(d){sure=false;api.draw(d);},
    draw(d){last=d;hits=[];const need=draw(d,true)+(d.stop===false?20:122);const s=Math.min(1,H/need);x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);const h=Math.min(H,need*s);x.fillStyle='rgba(16,27,38,.93)';x.beginPath();x.roundRect(W*(1-s)/2,0,W*s,h,34*s);x.fill();x.setTransform(s,0,0,s,W*(1-s)/2,0);const y=draw(d,false);
      if(d.stop!==false){const w=sure?500:330,bx=W-52-w;x.fillStyle=sure?'#d23b2f':'#8c3a34';x.beginPath();x.roundRect(bx,y+4,w,92,20);x.fill();x.font=`700 42px ${FONT}`;x.fillStyle='#fff';x.textBaseline='middle';x.textAlign='center';x.fillText(sure?'再按一次就離開':'✕ 離開遊戲',bx+w/2,y+52);x.textAlign='left';hits.push({id:'stop',x:bx,y:y+4,w,h:92});}
      hits.forEach(q=>{q.x=q.x*s+W*(1-s)/2;q.y*=s;q.w*=s;q.h*=s;});bottom=h;hl.visible=false;t.needsUpdate=true;if(d.img&&!d.img.complete)d.img.onload=()=>{if(last===d)api.draw(d);};},
    hit(uv){const px=uv.x*W,py=(1-uv.y)*H;return hits.find(q=>px>=q.x&&px<=q.x+q.w&&py>=q.y&&py<=q.y+q.h)||null;},
    solid(uv){return (1-uv.y)*H<bottom;},
    hover(q){hl.visible=!!q;if(q){hl.scale.set(q.w/W*1.08,q.h/H*.9,1);hl.position.x=((q.x+q.w/2)/W-.5)*1.08;hl.position.y=(.5-(q.y+q.h/2)/H)*.9;}},
    point(id){const q=hits.find(h=>h.id===id);if(!q)return null;return g.localToWorld(new THREE.Vector3(((q.x+q.w/2)/W-.5)*1.08,(.5-(q.y+q.h/2)/H)*.9,0));},
    get data(){return last;}};
  return api;
}
