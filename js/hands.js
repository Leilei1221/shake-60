/* 雙手：眼鏡追蹤到的手畫成手套，並判斷「有沒有握住」。單位是公尺。 */
import * as THREE from 'three';
const F=['index-finger','middle-finger','ring-finger','pinky-finger'],S=['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'];
const CHAINS=[['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip'],...F.map(f=>['wrist',...S.map(s=>`${f}-${s}`)])];
const NAMES=[...new Set(CHAINS.flat())],BONES=CHAINS.flatMap(c=>c.slice(1).map((b,i)=>[c[i],b]));
/* 握住與放開用不同門檻，手指微微抖動時才不會一直掉東西 */
export const GRIP={pinchIn:.022,pinchOut:.045,fistIn:.95,fistOut:1.2};
/* at(名稱)→位置；was：上一格有沒有握住 */
export function gripping(at,was){
  const palm=at('wrist').distanceTo(at('middle-finger-phalanx-proximal'))||1,curl=f=>at(f+'-tip').distanceTo(at(f+'-metacarpal'))/palm;
  const pinch=at('thumb-tip').distanceTo(at('index-finger-tip'))<(was?GRIP.pinchOut:GRIP.pinchIn),m=was?GRIP.fistOut:GRIP.fistIn;
  return {pinch,fist:(curl(F[1])+curl(F[2])+curl(F[3]))/3<m&&curl(F[0])<m+.2};
}
export function makeHand(joints){
  const g=new THREE.Group(),n=NAMES.length+BONES.length,O=new THREE.Vector3(),at=k=>joints[k]?joints[k].position:O;
  const mat=new THREE.MeshStandardMaterial({color:'#f4ead3',roughness:.8,transparent:true}),pre=new THREE.MeshBasicMaterial({colorWrite:false,transparent:true});
  /* 先只寫深度再上色，半透明時才看不到裡面的關節 */
  const parts=[[pre,30],[mat,31]].map(([m,order])=>[new THREE.SphereGeometry(1,12,8),new THREE.CylinderGeometry(1,1,1,10,1,true)].map((geo,i)=>{const o=new THREE.InstancedMesh(geo,m,i?BONES.length:NAMES.length);o.renderOrder=order;o.frustumCulled=false;g.add(o);return o;}));
  g.visible=false;
  /* 畫在說明板前面，才看得到自己的手指點到哪裡 */
  const H={g,ok:false,closed:false,tip:new THREE.Vector3(),grasp:new THREE.Vector3(),dir:new THREE.Vector3(0,0,-1),count:n,
    update(on,solid){
      H.ok=!!on&&NAMES.every(k=>joints[k]&&joints[k].visible);g.visible=H.ok;if(!H.ok)return;  /* 追蹤不到時維持原本的握放狀態 */
      const r=gripping(at,H.closed);H.closed=r.pinch||r.fist;
      H.tip.copy(at('index-finger-tip'));H.dir.copy(H.tip).sub(at('index-finger-phalanx-proximal')).normalize();
      if(r.fist&&!r.pinch)H.grasp.copy(at('middle-finger-phalanx-proximal')).lerp(at('middle-finger-tip'),.5);else H.grasp.copy(at('thumb-tip')).lerp(H.tip,.5);
      mat.opacity=solid?1:.6;mat.color.set(H.closed?'#ffe08a':'#f4ead3');
      const M=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),d=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),rad=k=>k==='wrist'?.024:/metacarpal/.test(k)?.017:/proximal/.test(k)?(k[0]==='t'?.013:.0125):/tip/.test(k)?.0085:.0105;  /* 手掌畫厚、指間相連，看起來是手套不是骨頭 */
      NAMES.forEach((k,i)=>{M.compose(at(k),q.identity(),s.setScalar(rad(k)));parts.forEach(p=>p[0].setMatrixAt(i,M));});
      BONES.forEach(([a,b],i)=>{d.copy(at(b)).sub(at(a));const L=d.length()||1e-4,R=/metacarpal/.test(a)&&a[0]!=='t'?.0145:a==='wrist'?.017:Math.min(rad(a),rad(b));q.setFromUnitVectors(up,d.divideScalar(L));M.compose(at(a).clone().lerp(at(b),.5),q,s.set(R,L,R));parts.forEach(p=>p[1].setMatrixAt(i,M));});
      parts.flat().forEach(p=>{p.instanceMatrix.needsUpdate=true;});
    }};
  return H;
}
