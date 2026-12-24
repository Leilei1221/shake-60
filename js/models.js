/* 外部立體模型（GLB）：讀到就換掉程式做的簡易版，讀不到就保留原本的，遊戲照樣能玩。
   新增模型：檔案放 assets/models/，在 LIST 加一行。turn＝先轉正（弧度 x,y,z）；size＝目標大小（公尺，對應 fit 的那一軸）；fit＝用哪一軸定大小；at＝模型底部中心放的位置 */
import * as THREE from 'three';
export const LIST={};
export const SPEC={
  shoes:{fit:'z',size:.29,at:[0,0,0]},
  torch:{fit:'z',size:.2,at:[0,-.03,0]},
  lighter:{fit:'z',size:.08,at:[0,-.009,0]},
  towel:{fit:'x',size:.975,at:[0,-.055,0]},
  bed:{fit:'z',size:2.14,at:[1.15,0,.03]},
};
/* 轉正、縮放，底部中心對到指定位置 */
export function place(obj,s,turn=[0,0,0]){
  const inner=new THREE.Group(),out=new THREE.Group();inner.add(obj);inner.rotation.set(...turn);out.add(inner);out.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(out),d=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),k=s.size/d[s.fit];
  inner.position.set(-c.x,-b.min.y,-c.z);out.scale.setScalar(k);out.position.set(...s.at);return out;
}
export async function loadModels(slots,list=LIST){
  const names=Object.keys(list).filter(n=>slots[n]&&SPEC[n]),done=[];if(!names.length)return done;
  const {GLTFLoader}=await import('../vendor/GLTFLoader.js'),L=new GLTFLoader();
  await Promise.all(names.map(async n=>{try{
    const {scene}=await L.loadAsync(list[n].url||`assets/models/${n}.glb`),m=place(scene,SPEC[n],list[n].turn);
    slots[n].hide.forEach(o=>{o.visible=false;});slots[n].into.add(m);done.push(n);
  }catch(e){console.warn('模型讀取失敗，改用原本的：'+n,e.message);}}));return done;
}
