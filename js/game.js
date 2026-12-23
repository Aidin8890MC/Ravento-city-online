(function(){'use strict';
const $=id=>document.getElementById(id);
const N=6,C=80,R=20,HALF=N*C+R/2,BND=HALF+28,LANE=4.5,PARK=8,SW=12;
const BX=170,BZ0=-(HALF+330),BZ1=-(HALF+30),BASE={x0:-BX,x1:BX,z0:BZ0,z1:BZ1},BZMIN=BZ0-20;
const inBase=(x,z)=>x>BASE.x0&&x<BASE.x1&&z>BASE.z0&&z<BASE.z1;
function clampW(p){if(MM.on)return;p.x=Math.max(-BND,Math.min(BND,p.x));if(p.z<-BND){p.x=Math.max(-BX-14,Math.min(BX+14,p.x));p.z=Math.max(BZMIN,p.z)}else p.z=Math.min(BND,p.z)}
const rnd=(a,b)=>a+Math.random()*(b-a),ri=(a,b)=>Math.floor(rnd(a,b+.999));
const pick=a=>a[ri(0,a.length-1)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t,PI=Math.PI,V3=(x,y,z)=>new THREE.Vector3(x,y,z);
function angDiff(a,b){let d=(b-a)%(PI*2);if(d>PI)d-=PI*2;if(d<-PI)d+=PI*2;return d}
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const GFX={carShadow:false,every:2,heavy:150,dist:230};
const MM={on:false,traffic:0,npc:0,list:[],view:'manage',pending:null,msg:'',colSave:null,stash:null,group:null,objs:[],carMI:{},b:{x0:-1e5,x1:1e5,z0:-1e5,z1:1e5},fog:null,busy:false};

/* ---------- renderer ---------- */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
THREE.ColorManagement.legacyMode=false;renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.78;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;let _shF=0;const _rr=renderer.render;renderer.render=function(a,b){if((_shF++%GFX.every)===0)renderer.shadowMap.needsUpdate=true;return _rr.call(renderer,a,b)};
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9ccff0);scene.fog=new THREE.Fog(0x9ccff0,110,310);
const camera=new THREE.PerspectiveCamera(60,1,.12,340);scene.add(camera);
const hemi=new THREE.HemisphereLight(0xe4f1ff,0x606058,.95);scene.add(hemi);
const moonL=new THREE.DirectionalLight(0x8fa8ff,0);moonL.position.set(-60,80,-30);scene.add(moonL);
const headSpot=new THREE.SpotLight(0xfff2d0,0,60,.55,.5,1);scene.add(headSpot,headSpot.target);
const sun=new THREE.DirectionalLight(0xfff0d0,.85);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0005;sun.shadow.normalBias=.05;
const sc=sun.shadow.camera;sc.left=-55;sc.right=55;sc.top=55;sc.bottom=-55;sc.near=10;sc.far=260;scene.add(sun,sun.target);const W0=scene.children.length;
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

/* ---------- helpers ---------- */
const BG=new THREE.BoxGeometry(1,1,1),MC={};
const mat=c=>MC[c]||(MC[c]=new THREE.MeshLambertMaterial({color:c}));
const basic=c=>new THREE.MeshBasicMaterial({color:c});
function bx(w,h,d,m,x,y,z,p,sh){const o=new THREE.Mesh(BG,m);o.scale.set(w,h,d);o.position.set(x,y,z);if(p)p.add(o);if(sh)o.castShadow=true;return o}
function mkTex(c){const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;const rc=renderer.capabilities;t.anisotropy=Math.min(8,(rc&&rc.getMaxAnisotropy)?rc.getMaxAnisotropy():1);return t}
const DETAIL=(()=>{const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),im=g.createImageData?g.createImageData(n,n):{data:new Uint8ClampedArray(n*n*4)};
  const oct=[[8,.5],[16,.28],[32,.14],[64,.08]],grids=oct.map(([f])=>{const a=new Float32Array(f*f);for(let i=0;i<a.length;i++)a[i]=Math.random();return a});
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){let v=0;
    for(let k=0;k<4;k++){const f=oct[k][0],w=oct[k][1],gx=x/n*f,gy=y/n*f,x0=Math.floor(gx),y0=Math.floor(gy),fx=gx-x0,fy=gy-y0,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),G=grids[k],
      a=G[(y0%f)*f+(x0%f)],b=G[(y0%f)*f+((x0+1)%f)],c2=G[((y0+1)%f)*f+(x0%f)],d=G[((y0+1)%f)*f+((x0+1)%f)];v+=w*(a+(b-a)*sx+(c2-a)*sy+(a-b-c2+d)*sx*sy)}
    v+=(Math.random()-.5)*.14;const gr=Math.max(0,Math.min(1,.625+(v-.5)*.95))*255,i=(y*n+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=gr;im.data[i+3]=255}
  if(g.putImageData)g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;const rc=renderer.capabilities;t.anisotropy=Math.min(8,(rc&&rc.getMaxAnisotropy)?rc.getMaxAnisotropy():1);return t})();
function detailed(m,sc,str,ao){m.onBeforeCompile=sh=>{sh.uniforms.dTex={value:DETAIL};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*normal);');
  const S=sc.toFixed(4),S2=(sc*.11).toFixed(4);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D dTex;varying vec3 vWP;varying vec3 vWN;').replace('#include <color_fragment>','#include <color_fragment>\n{vec3 an=abs(normalize(vWN));an/=(an.x+an.y+an.z);float d1=texture2D(dTex,vWP.zy*'+S+').r*an.x+texture2D(dTex,vWP.xz*'+S+').r*an.y+texture2D(dTex,vWP.xy*'+S+').r*an.z;float d2=texture2D(dTex,vWP.xz*'+S2+'+vec2(.37,.11)).r;float dd=d1*(.5+.8*d2)*1.6;diffuseColor.rgb*=mix(1.,dd,'+str.toFixed(3)+');'+(ao?'diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,14.,vWP.y));':'')+'}')};
  m.customProgramCacheKey=()=>'det'+sc+str+(ao?1:0);return m}
function canvasTex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=mkTex(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
/* static batching: merge many boxes/planes into one mesh with vertex colors */
function Batch(){this.pos=[];this.nor=[];this.uv=[];this.col=[];this.idx=[];this.n=0}
Batch.prototype.add=function(geo,x,y,z,color){const p=geo.attributes.position,n=geo.attributes.normal,u=geo.attributes.uv,ix=geo.index,c=new THREE.Color(color===undefined?0xffffff:color);
  for(let i=0;i<p.count;i++){this.pos.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);this.nor.push(n.getX(i),n.getY(i),n.getZ(i));this.uv.push(u.getX(i),u.getY(i));this.col.push(c.r,c.g,c.b)}
  for(let i=0;i<ix.count;i++)this.idx.push(ix.getX(i)+this.n);this.n+=p.count;return[this.n-p.count,p.count]};
Batch.prototype.box=function(w,h,d,x,y,z,color){return this.add(new THREE.BoxGeometry(w,h,d),x,y,z,color)};
Batch.prototype.geo=function(){const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.nor,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.col,3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx),1));return g};
Batch.prototype.mesh=function(m,cast,recv){const g=this.geo();const o=new THREE.Mesh(g,m);o.castShadow=!!cast;o.receiveShadow=recv!==false;o.frustumCulled=false;scene.add(o);this.gm=o;this.chunks=[o];return o};

/* ---------- island / water / beach ---------- */
const colliders=[],shops=[];
{const water=new THREE.Mesh(new THREE.PlaneGeometry(8000,8000),new THREE.MeshLambertMaterial({color:0x2f86b5}));water.rotation.x=-PI/2;water.position.y=-.55;scene.add(water);
 const shallow=new THREE.Mesh(new THREE.PlaneGeometry(2*(HALF+78),2*(HALF+78)),new THREE.MeshLambertMaterial({color:0x58b9d6}));shallow.rotation.x=-PI/2;shallow.position.y=-.4;scene.add(shallow);
 const sand=new THREE.Mesh(new THREE.PlaneGeometry(2*(HALF+46),2*(HALF+46)),detailed(new THREE.MeshLambertMaterial({color:0xe3d3a0}),.5,.6));sand.rotation.x=-PI/2;sand.position.y=-.03;sand.receiveShadow=true;scene.add(sand);
 const grass=new THREE.Mesh(new THREE.PlaneGeometry(2*(HALF+4),2*(HALF+4)),detailed(new THREE.MeshLambertMaterial({color:0x56684a}),.33,.95));grass.rotation.x=-PI/2;grass.receiveShadow=true;scene.add(grass)}
function rectMesh(x0,x1,z0,z1,y,color){const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),new THREE.MeshLambertMaterial({color}));m.rotation.x=-PI/2;m.position.set((x0+x1)/2,y,(z0+z1)/2);m.receiveShadow=true;scene.add(m);return m}
rectMesh(-BX-80,BX+80,BZ0-80,-(HALF+4),-.4,0x58b9d6);rectMesh(-BX-46,BX+46,BZ0-46,-(HALF+4),-.03,0xe3d3a0);rectMesh(-BX-4,BX+4,BZ0-4,-(HALF+4),0,0x56684a);
function asphalt(g,w,h,wear){g.fillStyle='#3a3a3f';g.fillRect(0,0,w,h);
  for(let i=0;i<w*h/6;i++){const a=Math.random();g.fillStyle=a<.5?'rgba(0,0,0,'+(.06+Math.random()*.14)+')':'rgba(255,255,255,'+(.03+Math.random()*.08)+')';g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*1.6,1+Math.random()*1.6)}
  if(wear){for(const fx of[.25,.75]){const gd=g.createLinearGradient(w*(fx-.1),0,w*(fx+.1),0);gd.addColorStop(0,'rgba(0,0,0,0)');gd.addColorStop(.5,'rgba(0,0,0,.2)');gd.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gd;g.fillRect(w*(fx-.1),0,w*.2,h)}}
  g.strokeStyle='rgba(10,10,12,.55)';g.lineWidth=1;for(let i=0;i<w*h/9000;i++){let x=Math.random()*w,y=Math.random()*h;g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++){x+=(Math.random()-.5)*14;y+=(Math.random()-.2)*14;g.lineTo(x,y)}g.stroke()}
  for(let i=0;i<w*h/30000;i++){const x=Math.random()*w,y=Math.random()*h,r=6+Math.random()*16,gd=g.createRadialGradient(x,y,0,x,y,r);gd.addColorStop(0,'rgba(0,0,0,.25)');gd.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gd;g.fillRect(x-r,y-r,r*2,r*2)}}
function worn(g,x,y,w,h,col,amt){g.fillStyle=col;g.fillRect(x,y,w,h);for(let i=0;i<w*h*amt;i++){g.fillStyle='rgba(58,58,63,'+(.45+Math.random()*.5)+')';g.fillRect(x+Math.random()*w,y+Math.random()*h,1+Math.random()*2,1+Math.random()*2)}}
const roadTex=canvasTex(256,512,g=>{asphalt(g,256,512,true);worn(g,8,0,8,512,'#e6e6e6',.12);worn(g,240,0,8,512,'#e6e6e6',.12);worn(g,124,32,8,224,'#e8c030',.14)});
roadTex.repeat.set(1,HALF*2/16);
const roadMat=new THREE.MeshLambertMaterial({map:roadTex,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const asphTile=canvasTex(256,256,g=>{asphalt(g,256,256,false)});asphTile.repeat.set(R/6,R/6);
const interMat=new THREE.MeshLambertMaterial({map:asphTile,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const zebraTex=canvasTex(128,128,g=>{asphalt(g,128,128,false);for(let i=0;i<4;i++)worn(g,i*32+6,0,18,128,'#e6e6e6',.16)});
const zebraMat=new THREE.MeshLambertMaterial({map:zebraTex,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
const winLit=[];const WINC=['#ffd890','#fff0c8','#ffc878','#ffe6a8'];
const WIN=[[16,20,44,68],[72,20,44,68]];
const winEmi=[0,1].map(l=>canvasTex(128,128,g=>{g.fillStyle='#000';g.fillRect(0,0,128,128);WIN.forEach(([x,y,w,h])=>{if(Math.random()<(l?.75:.45)){g.fillStyle=WINC[(Math.random()*4)|0];g.globalAlpha=.7+Math.random()*.3;g.fillRect(x,y,w,h);g.globalAlpha=1}})}));
const winTex=[0,1].map(l=>canvasTex(128,128,g=>{g.fillStyle='#ebe9e5';g.fillRect(0,0,128,128);
  for(let i=0;i<1400;i++){g.fillStyle='rgba(0,0,0,'+Math.random()*.045+')';g.fillRect(Math.random()*128,Math.random()*128,2,2)}
  g.fillStyle='#c9c6c0';g.fillRect(0,112,128,16);g.fillStyle='#f6f4f0';g.fillRect(0,110,128,2);g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,126,128,2);g.fillStyle='rgba(0,0,0,.08)';g.fillRect(63,0,2,110);
  WIN.forEach(([x,y,w,h])=>{g.fillStyle='#4a4f56';g.fillRect(x-4,y-4,w+8,h+8);
    const gd=g.createLinearGradient(0,y,0,y+h);if(l&&Math.random()<.4){gd.addColorStop(0,'#ffe9a8');gd.addColorStop(1,'#ffd070')}else{gd.addColorStop(0,'#86aacc');gd.addColorStop(.55,'#3f5f7c');gd.addColorStop(1,'#243445')}
    g.fillStyle=gd;g.fillRect(x,y,w,h);
    g.fillStyle='rgba(255,255,255,.17)';g.beginPath();g.moveTo(x,y+h*.55);g.lineTo(x+w*.7,y);g.lineTo(x+w,y);g.lineTo(x,y+h*.85);g.closePath();g.fill();
    g.fillStyle='#4a4f56';g.fillRect(x,y+h*.42,w,3);g.fillRect(x+w/2-1,y,2,h*.42);
    g.fillStyle='#d6d3ce';g.fillRect(x-6,y+h+5,w+12,5);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x-6,y+h+10,w+12,3)})}));
for(let k=-N;k<=N;k++){
  let m=new THREE.Mesh(new THREE.PlaneGeometry(R,HALF*2),roadMat);m.rotation.x=-PI/2;m.position.set(k*C,.01,0);m.receiveShadow=true;scene.add(m);
  m=new THREE.Mesh(new THREE.PlaneGeometry(R,HALF*2),roadMat);m.rotation.set(-PI/2,0,PI/2);m.position.set(0,.011,k*C);m.receiveShadow=true;scene.add(m);
}
{const bi=new Batch(),bz=new Batch(),pg=new THREE.PlaneGeometry(R,R).rotateX(-PI/2),zg0=new THREE.PlaneGeometry(R-1,3.4).rotateX(-PI/2),zg1=new THREE.PlaneGeometry(R-1,3.4).rotateX(-PI/2).rotateY(PI/2);
  for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){bi.add(pg,i*C,.02,j*C);
    bz.add(zg0,i*C,.03,j*C+12);bz.add(zg0,i*C,.03,j*C-12);bz.add(zg1,i*C+12,.03,j*C);bz.add(zg1,i*C-12,.03,j*C)}
  bi.mesh(interMat,false,true);bz.mesh(zebraMat,false,true)}
const PAL=[0xcfc6b8,0xb8c4cc,0xd8b9a0,0xa9b5a0,0xc4a6a6,0x9fb0c8,0xe0d8c0,0x8e9aa6,0xbfae96];
const PAL_DOWN=[0x9fb0c8,0x8fa0b8,0xb8c4cc,0x7e8fa6,0xa8b8c8],PAL_BEACH=[0xf2d9c4,0xcfe8e6,0xf5e6a8,0xf0b8b0,0xbfe0f0],PAL_HOUSE=[0xe8dcc4,0xd4a98a,0xb9c9d6,0xcfd8c0,0xe0c0c0,0xf2ecd8],ROOF=[0x8a3b2a,0x5a4a3a,0x3a4a5a,0x6a3030],PAL_IND=[0x9aa4ac,0x8a9a8a,0xa8a090];
const SHOPC=[0xe74c3c,0x3498db,0xf1c40f,0x2ecc71,0xe67e22,0x9b59b6];
const SHOPN=['سوپرمارکت','جواهری','بانک','داروخانه','فروشگاه','کافه','MARKET','GOLD'];
const bW=[new Batch(),new Batch()],bP=new Batch(),CYL=new THREE.CylinderGeometry(1,1,1,16);
function cyl(r,h,x,y,z,color){const g=new THREE.CylinderGeometry(r,r,h,18);bP.add(g,x,y,z,color)}
function building(cx,cz,w,d,h,color,li){
  const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv;
  for(let f=0;f<6;f++){let su=0,sv=0;if(f<2){su=d/4;sv=h/4}else if(f>3){su=w/4;sv=h/4}
    for(let v=0;v<4;v++){const i=f*4+v;uv.setXY(i,uv.getX(i)*su,uv.getY(i)*sv)}}
  const r1=bW[li].add(g,cx,h/2,cz,color);let r2=null;if(h>25)r2=bP.box(w*.3,3,d*.3,cx,h+1.5,cz,0x777777);
  colliders.push({x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,h,type:'bld',state:'ok',pos:new THREE.Vector3(cx,h*.5,cz),bld:{li,s:r1[0],n:r1[1],ps:r2?r2[0]:0,pn:r2?r2[1]:0,hits:0,need:Math.max(2,Math.round(h/9)),h,t:-1,gone:false}});
}
function tree(x,z,col){bP.box(.5,2.2,.5,x,1.1,z,0x6b4a2a);bP.box(3,3,3,x,3.6,z,col||0x2f7a3a);colliders.push({x0:x-.45,x1:x+.45,z0:z-.45,z1:z+.45,h:5,soft:1})}
function palm(x,z){bP.box(.4,5,.4,x,2.5,z,0x8a6a40);bP.box(4,.3,.5,x,5.2,z,0x2f8a3a);bP.box(.5,.3,4,x,5.2,z,0x2f8a3a);bP.box(2.8,.3,2.8,x,5.5,z,0x3a9a44);colliders.push({x0:x-.4,x1:x+.4,z0:z-.4,z1:z+.4,h:5,soft:1})}
function makeSign(txt,col){const t=canvasTex(256,64,g=>{g.fillStyle='#'+col.toString(16).padStart(6,'0');g.fillRect(0,0,256,64);g.fillStyle='#fff';g.font='bold 34px Tahoma,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,34);g.strokeStyle='#fff';g.lineWidth=4;g.strokeRect(3,3,250,58)});t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t}
function addShop(cx,cz,w,d,sx,sz){
  const fz=cz+sz*d/2,col=pick(SHOPC),name=pick(SHOPN);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w*.8,13),3),new THREE.MeshBasicMaterial({map:makeSign(name,col)}));
  sign.position.set(cx,5,fz+sz*.08);if(sz<0)sign.rotation.y=PI;scene.add(sign);
  bP.box(Math.min(w*.85,14),.3,2.6,cx,3.4,fz+sz*1.3,col);bP.box(Math.min(w*.6,9),2.6,.2,cx,1.3,fz+sz*.1,0x1a2a3a);
  const mk=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,5,10,1,true),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));
  mk.position.set(cx,2.5,fz+sz*3);scene.add(mk);
  shops.push({x:cx,z:fz+sz*3,name,cool:0,mk})}
const PLAZAS=['-3,-1','2,0','0,3','-1,-4','3,3','-4,2','4,-3','-2,4'];
function district(i,j){const ci=i+.5,cj=j+.5;
  if(Math.abs(ci)<=1.5&&Math.abs(cj)<=1.5)return 'down';
  if(Math.max(Math.abs(ci),Math.abs(cj))<=3.5)return 'comm';
  if(ci>=3.5&&cj<=-1.5)return 'ind';
  if(cj>=4.5)return 'water';
  return 'res'}
function houseBlock(cx,cz){
  bP.box(60,.1,60,cx,.05,cz,0x62a052);bP.box(60,.2,4,cx,.1,cz-28,0xa8a8a2);bP.box(60,.2,4,cx,.1,cz+28,0xa8a8a2);bP.box(4,.2,60,cx-28,.1,cz,0xa8a8a2);bP.box(4,.2,60,cx+28,.1,cz,0xa8a8a2);
  bP.box(60,.12,6,cx,.07,cz,0x6a6a66);  /* alley */
  for(const row of[-1,1])for(let k=-1;k<=1;k++){const hx=cx+k*17+rnd(-1.5,1.5),hz=cz+row*14,w=rnd(10,13),d=rnd(9,11),h=rnd(4.2,6.5);
    if(Math.random()<.12){tree(hx,hz);continue}
    building(hx,hz,w,d,h,pick(PAL_HOUSE),Math.random()<.5?1:0);bP.box(w+1,1.2,d+1,hx,h+.6,hz,pick(ROOF));bP.box(.8,1.4,.8,hx+w*.25,h+1.6,hz,0x7a5a4a);
    bP.box(w+3,.6,.2,hx,.3,hz+row*(d/2+2.4),0xd8d4c8)}
  if(Math.random()<.5)tree(cx+rnd(-8,8),cz+rnd(-2,2),0x3a8a3a)}
function indBlock(cx,cz){bP.box(60,.1,60,cx,.05,cz,0x8a8a84);
  for(const z of[-14,14]){const w=rnd(26,32),d=rnd(18,22),h=rnd(9,12);building(cx+rnd(-6,6),cz+z,w,d,h,pick(PAL_IND),0)}
  for(let k=0;k<6;k++){const x=cx+rnd(-22,22),z=cz+rnd(-4,4);const cc=pick([0xc0392b,0x2980b9,0xe6b800,0x2e8b4a,0xe07020]);bP.box(12,2.6,2.4,x,1.3,z,cc);colliders.push({x0:x-6,x1:x+6,z0:z-1.2,z1:z+1.2,h:2.6})}}
function plazaBlock(cx,cz){bP.box(60,.1,60,cx,.05,cz,0xbdb7a8);
  cyl(5,.7,cx,.35,cz,0x9aa4aa);cyl(4.2,.8,cx,.45,cz,0x4aa6d8);bP.box(1.2,3.5,1.2,cx,1.8,cz,0xcfd4d8);colliders.push({x0:cx-5,x1:cx+5,z0:cz-5,z1:cz+5,h:1});
  for(let a=0;a<8;a++){const an=a/8*6.283;const x=cx+Math.cos(an)*14,z=cz+Math.sin(an)*14;if(a%2)tree(x,z,0x3a8a3a);else bP.box(2.2,.5,.7,x,.35,z,0x7a5a3a)}
  for(const [sx,sz] of[[-1,-1],[1,-1],[-1,1],[1,1]])tree(cx+sx*24,cz+sz*24,0x2f7a3a)}
function beachDecor(){/* south shore */
  for(let k=-6;k<=6;k++){const x=k*38+rnd(-6,6),z=HALF+rnd(8,16);palm(x,z)}
  for(let k=-5;k<=5;k++){const x=k*44+rnd(-8,8),z=HALF+rnd(20,30);const cc=pick([0xe74c3c,0x3498db,0xf1c40f,0xffffff,0x2ecc71]);bP.box(.15,2.4,.15,x,1.2,z,0xdddddd);bP.box(3.2,.2,3.2,x,2.5,z,cc);bP.box(.7,.25,2,x+1.6,.3,z+.5,0xf0f0f0);bP.box(.7,.25,2,x-1.6,.3,z+.5,0xf0f0f0)}
  bP.box(5,4,5,-120,2,HALF+12,0xd8d0c0);bP.box(5.6,.5,5.6,-120,4.2,HALF+12,0xd03030);bP.box(1.2,5,1.2,-125,2.5,HALF+17,0xcccccc)
  /* pier */bP.box(5,.5,60,60,.2,HALF+44,0x8a6a40);for(let k=0;k<8;k++){bP.box(.4,2,.4,58,-.4,HALF+18+k*7,0x6a4a30);bP.box(.4,2,.4,62,-.4,HALF+18+k*7,0x6a4a30)}}
for(let i=-N;i<N;i++)for(let j=-N;j<N;j++){
  const cx=(i+.5)*C,cz=(j+.5)*C,dist=district(i,j),key=i+','+j;
  if(PLAZAS.indexOf(key)>=0&&dist!=='down'){plazaBlock(cx,cz);continue}
  if(dist==='res'){if(Math.random()<.1){bP.box(60,.08,60,cx,.04,cz,0x4f8a45);for(let t=0;t<9;t++)tree(cx+rnd(-24,24),cz+rnd(-24,24));continue}houseBlock(cx,cz);continue}
  if(dist==='ind'){indBlock(cx,cz);continue}
  if(Math.random()<.07&&dist==='comm'){bP.box(60,.08,60,cx,.04,cz,0x4f8a45);for(let t=0;t<9;t++)tree(cx+rnd(-24,24),cz+rnd(-24,24));continue}
  bP.box(60,.08,60,cx,.04,cz,dist==='water'?0xd8cfb0:0xa8a8a2);
  for(const sx of[-1,1])for(const sz of[-1,1]){
    const w=rnd(15,23),d=rnd(15,23),bxp=cx+sx*13,bzp=cz+sz*13;let h,col;
    if(dist==='down'){h=rnd(40,96);col=pick(PAL_DOWN)}else if(dist==='water'){h=rnd(10,24);col=pick(PAL_BEACH)}else{h=rnd(10,30);col=pick(PAL);if(Math.random()<.12)h=rnd(35,52)}
    const isShop=dist==='comm'&&shops.length<30&&Math.random()<.22;if(isShop)h=rnd(7,9);
    building(bxp,bzp,w,d,h,col,Math.random()<.5?1:0);
    if(isShop)addShop(bxp,bzp,w,d,0,sz)}
  if(dist==='water'&&j===N-1)for(let t=0;t<3;t++)palm(cx+rnd(-24,24),cz+27)}
/* roundabout islands */
for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){if((i+j)%3!==0||(i===0&&j===0))continue;const x=i*C,z=j*C;cyl(3,.35,x,.18,z,0x4f8a45);bP.box(.4,3,.4,x,1.7,z,0x6b4a2a);bP.box(2.4,2.2,2.4,x,4,z,0x2f7a3a);colliders.push({x0:x-1.2,x1:x+1.2,z0:z-1.2,z1:z+1.2,h:5})}
beachDecor();
function wall(x0,z0,x1,z1,h,col){const cx=(x0+x1)/2,cz=(z0+z1)/2,w=Math.max(.5,Math.abs(x1-x0)),d=Math.max(.5,Math.abs(z1-z0));bP.box(w,h,d,cx,h/2,cz,col);colliders.push({x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,h})}
function blk(cx,cz,w,d,h,col,cc){bP.box(w,h,d,cx,h/2,cz,col);colliders.push({x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,h});if(cc)bP.box(w*.5,2.5,d*.5,cx,h+1.25,cz,cc)}
function buildBase(){
  bP.box(2*BX,.06,BZ1-BZ0,0,.03,(BZ0+BZ1)/2,0x8a8466);
  bP.box(R,.07,120,0,.05,-(HALF+60),0x3b3b40);
  const FC=0x6a7060;
  wall(-BX,BZ0,BX,BZ0+.6,3.4,FC);wall(-BX,BZ0,-BX+.6,BZ1,3.4,FC);wall(BX-.6,BZ0,BX,BZ1,3.4,FC);wall(-BX,BZ1-.6,-11,BZ1,3.4,FC);wall(11,BZ1-.6,BX,BZ1,3.4,FC);
  blk(-12.5,BZ1-6,5,6,4,0x7c8068);blk(12.5,BZ1-6,5,6,4,0x7c8068);bP.box(18,.4,.4,0,1.4,BZ1-1,0xd03030);
  for(const [x,z] of[[-BX+6,BZ0+6],[BX-6,BZ0+6],[-BX+6,BZ1-6],[BX-6,BZ1-6],[-24,BZ1-8],[24,BZ1-8]]){blk(x,z,5,5,9,0x6a7060);bP.box(7,3,7,x,10.5,z,0x5a6450);}
  const rz0=BZ0+40,rz1=BZ1-60,rc=(rz0+rz1)/2;
  bP.box(36,.08,rz1-rz0,90,.07,rc,0x333338);for(let z=rz0+6;z<rz1-6;z+=16)bP.box(1.2,.09,8,90,.09,z,0xe6e6e6);
  for(let k=-4;k<=4;k++){bP.box(1.4,.09,10,90+k*3.6,.09,rz0+6,0xe6e6e6);bP.box(1.4,.09,10,90+k*3.6,.09,rz1-6,0xe6e6e6)}
  bP.box(80,.08,70,40,.07,rz1-20,0x3a3a40);bP.box(24,.08,24,-30,.07,rz1-40,0x555555);bP.box(2,.09,14,-30,.1,rz1-40,0xe8c030);bP.box(2,.09,14,-24,.1,rz1-40,0xe8c030);bP.box(10,.09,2,-27,.1,rz1-40,0xe8c030);
  for(let k=0;k<3;k++){blk(-105,BZ0+70+k*58,46,40,16,0x6e7468);bP.box(2,12,28,-81.8,6,BZ0+70+k*58,0x404440)}
  blk(30,rz1-110,7,7,26,0x8d9288,0x7c8a9a);bP.box(12,5,12,30,28.5,rz1-110,0x7a8c9c);
  for(let k=0;k<4;k++)blk(-125,BZ1-60-k*24,34,10,6,0x7a7e66);
  for(let k=0;k<7;k++){const x=-30+(k%4)*16,z=BZ1-120-Math.floor(k/4)*14;blk(x,z,9,6,3.2,0x5c6444)}
  for(let k=0;k<14;k++){const x=rnd(-60,40),z=rnd(BZ0+30,BZ1-140),s=rnd(1.5,3);blk(x,z,s,s,s,0x7a5a32)}
  for(let k=0;k<3;k++){const x=-50+k*0,z=BZ0+50+k*18;cyl(5.5,8,x,4,z,0x7e8478);colliders.push({x0:x-5.5,x1:x+5.5,z0:z-5.5,z1:z+5.5,h:8})}
  for(let k=-3;k<=3;k++)if(k!==0){wall(k*3.4-1.6,BZ1-16,k*3.4+1.6,BZ1-14.6,1.3,0x8a7a56)}
  const wt=[0,0];
}
buildBase();
/* lamp posts at curb corners */
const bB=new Batch(),bG=new Batch(),glowGeo=new THREE.PlaneGeometry(11,11).rotateX(-PI/2);
const glowTex=canvasTex(64,64,g=>{const r=g.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,'rgba(255,230,160,.9)');r.addColorStop(1,'rgba(255,230,160,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});glowTex.wrapS=glowTex.wrapT=THREE.ClampToEdgeWrapping;
for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++)for(const a of[-1,1])for(const b of[-1,1]){
  const x=i*C+a*10.5,z=j*C+b*10.5;bP.box(.22,7,.22,x,3.5,z,0x40444a);bP.box(1.4,.2,.3,x-a*.5,7,z,0x40444a);bB.box(.5,.2,.4,x-a*1.1,6.85,z,0xffffff);bG.add(glowGeo,x-a*1.1,.09,z)}
const bulbMat=new THREE.MeshBasicMaterial({vertexColors:true,color:0x6a6650}),glowMat=new THREE.MeshBasicMaterial({map:glowTex,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
/* welcome gantries */
const welTex=canvasTex(1024,256,g=>{const gr=g.createLinearGradient(0,0,1024,0);gr.addColorStop(0,'#0b3d6b');gr.addColorStop(1,'#1c7bc0');g.fillStyle=gr;g.fillRect(0,0,1024,256);g.strokeStyle='#ffd24a';g.lineWidth=10;g.strokeRect(8,8,1008,240);
  g.fillStyle='#fff';g.font='bold 78px Tahoma,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('WELCOME TO',512,92);g.fillStyle='#ffd24a';g.font='bold 104px Tahoma,Arial,sans-serif';g.fillText('RAVENTO CITY',512,184)});
welTex.wrapS=welTex.wrapT=THREE.ClampToEdgeWrapping;
const welMat=new THREE.MeshBasicMaterial({map:welTex,side:THREE.DoubleSide});
function gantry(x,z,alongX){/* spans the road */
  const hw=14;for(const s of[-1,1]){const px=alongX?x:x+s*hw,pz=alongX?z+s*hw:z;bP.box(1,10,1,px,5,pz,0x40444a);colliders.push({x0:px-.5,x1:px+.5,z0:pz-.5,z1:pz+.5,h:10})}
  const b=new THREE.Mesh(new THREE.PlaneGeometry(26,6.5),welMat);b.position.set(x,9.4,z);if(alongX)b.rotation.y=PI/2;scene.add(b);
  bP.box(alongX?.4:27,.5,alongX?27:.4,x,12.8,z,0x40444a)}
for(const d of[450,-450,280,-280]){gantry(0,d,false);gantry(d,0,true)}
const winMats=[0,1].map(l=>new THREE.MeshLambertMaterial({map:winTex[l],vertexColors:true,emissive:new THREE.Color(0xffffff),emissiveMap:winEmi[l],emissiveIntensity:0}));
winMats.forEach(m=>detailed(m,.5,.45,true));bW[0].mesh(winMats[0],true,true);bW[1].mesh(winMats[1],true,true);bB.mesh(bulbMat,false,false);{bG.mesh(glowMat,false,false);bG.chunks.forEach(c=>c.renderOrder=3)}
/* sky objects */
const starsG=new THREE.BufferGeometry(),sp=[];for(let i=0;i<550;i++){const a=Math.random()*PI*2,e=Math.random()*1.3+.1,r=315;sp.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r)}starsG.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
const starsM=new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}),stars=new THREE.Points(starsG,starsM);stars.frustumCulled=false;scene.add(stars);
const sunMesh=new THREE.Mesh(new THREE.SphereGeometry(14,12,10),new THREE.MeshBasicMaterial({color:0xfff2c0,fog:false})),moonMesh=new THREE.Mesh(new THREE.SphereGeometry(9,12,10),new THREE.MeshBasicMaterial({color:0xe8ecff,fog:false}));scene.add(sunMesh,moonMesh);
bP.mesh(detailed(new THREE.MeshLambertMaterial({vertexColors:true}),.45,.7,false),true,true);

/* ---------- car models ---------- */
const WORLDOBJ=scene.children.slice(W0).filter(o=>!o.isPoints&&!o.isLight&&o!==camera);
const V=[];
const GTO=__D.gto,MODELS2=__D.models2;
const b64=(t,T)=>{const bin=atob(t),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new T(u.buffer)};
const LUT=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;LUT[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}
function geoFrom(p){
  const r=GLBX.decodePart(__ASSET.glb(p.glb),p.g),geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(r.pos,3));
  if(r.nor)geo.setAttribute('normal',new THREE.BufferAttribute(r.nor,3,true));
  if(r.col){const c8=r.col,cf=new Float32Array(c8.length);for(let i=0;i<c8.length;i++)cf[i]=LUT[c8[i]];geo.setAttribute('color',new THREE.BufferAttribute(cf,3))}
  if(r.uv)geo.setAttribute('uv',new THREE.BufferAttribute(r.uv,2));
  if(r.idx)geo.setIndex(new THREE.BufferAttribute(r.idx,1));
  geo.computeBoundingSphere();return geo}
const MODS=[];
MODS.push({id:'gto',name:'Pontiac GTO',vmax:46,hinge:GTO.hinge,doorType:'swing',seat:[.38,-.38,-.3],out:[1.55,0,.3],eye:[.34,1.0,-.12],
  parts:GTO.parts.map(p=>({mat:p.mat,group:p.group,wheel:p.wheel,front:p.front,raw:p,geo:null})),mats:GTO.mats,kind:'gto',locked:0,cat:'civ',H:1.28});
const TINTS=[{n:'پیش‌فرض',c:0x1d3347,o:.36},{n:'دودی',c:0x0a0a0c,o:.62},{n:'آبی',c:0x2a6bb5,o:.45},{n:'سبز',c:0x2f8f5a,o:.45},{n:'قرمز',c:0xb53030,o:.45},{n:'شفاف',c:0x9ec4d8,o:.2}];
const MI={gto:0};
const TIER={gto:0,old:0,cnt:2,fer:2,gtr:1,r8:2,c8:1,c63:1,gt3:2,rs7:1,sf90:2,g63:1,taycan:1,m4:1,urus:2,aventador:2,mclaren:2,amggt:1,charger:0,polsuv:0,border:0,apc:0,jeep:0,bike:0};
MODELS2.forEach(m=>{const mt=m.meta,t=TIER[m.id]||0;MI[m.id]=MODS.length;MODS.push({id:m.id,name:mt.name,vmax:mt.vmax,hinge:mt.hinge,doorType:mt.doorType,seat:mt.seat,out:mt.out,eye:mt.eye,wheels:mt.wheels,cat:mt.cat||'civ',H:mt.H,hw:mt.hw,len:mt.len,span:mt.span,zfront:mt.zfront,
  rw:mt.rw,ceye:mt.ceye,nd:mt.nd,wr:mt.wr,parts:m.parts.map(p=>({mat:p.mat,group:p.group,wheel:p.wheel,front:p.front,raw:p,geo:null})),mats:m.mats,kind:'new',locked:t===2?.65:t===1?.3:0})});
const partGeo=p=>p.geo||(p.geo=geoFrom(p.raw));
const MCACHE={};
function getMat(mi,name,ds){const key=mi+name+(ds?'D':'');if(MCACHE[key])return MCACHE[key];const d=MODS[mi].mats[name];
  const o={color:new THREE.Color(d.color?d.color[0]:d.c[0],d.color?d.color[1]:d.c[1],d.color?d.color[2]:d.c[2])};
  if(MODS[mi].kind==='gto'){
    if(d.tex&&typeof Image!=='undefined'){const img=new Image(),t=new THREE.Texture(img);t.encoding=THREE.sRGBEncoding;t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;img.onload=()=>{t.needsUpdate=true};img.src=d.tex;o.map=t;if(d.atest)o.alphaTest=.5}
    if(name==='mirror')o.color=new THREE.Color(.75,.75,.78);
    if(d.blend&&!d.tex){o.transparent=true;o.opacity=Math.max(d.alpha,.3);o.depthWrite=false;o.side=THREE.DoubleSide}
  }else{o.side=THREE.DoubleSide;if(d.vc)o.vertexColors=true}
  if(ds)o.side=THREE.DoubleSide;return MCACHE[key]=new THREE.MeshLambertMaterial(o)}
const WHEEL_TIRE=mat(0x141414),WHEEL_RIM=new THREE.MeshLambertMaterial({color:0xb8bcc2}),WGC={};
function wheelMeshes(r,w){const k=r.toFixed(2)+w.toFixed(2);if(!WGC[k]){const t=new THREE.CylinderGeometry(r,r,w,16);t.rotateZ(PI/2);const rim=new THREE.CylinderGeometry(r*.62,r*.62,w*1.02,12);rim.rotateZ(PI/2);WGC[k]={t,rim}}return WGC[k]}
const BEAMTEX=canvasTex(64,128,g=>{const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,'rgba(255,245,200,.85)');gr.addColorStop(1,'rgba(255,245,200,0)');g.fillStyle=gr;g.beginPath();g.moveTo(22,0);g.lineTo(42,0);g.lineTo(64,128);g.lineTo(0,128);g.closePath();g.fill()});BEAMTEX.wrapS=BEAMTEX.wrapT=THREE.ClampToEdgeWrapping;
const BLOBTEX=canvasTex(64,64,g=>{const gr=g.createRadialGradient(32,32,2,32,32,31);gr.addColorStop(0,'rgba(0,0,0,.85)');gr.addColorStop(.55,'rgba(0,0,0,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64)});BLOBTEX.wrapS=BLOBTEX.wrapT=THREE.ClampToEdgeWrapping;
const BLOBG=new THREE.PlaneGeometry(1,1).rotateX(-PI/2),BLOBMAT=new THREE.MeshBasicMaterial({map:BLOBTEX,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const BEAMG=new THREE.PlaneGeometry(4,10).rotateX(-PI/2),BEAMMAT=new THREE.MeshBasicMaterial({map:BEAMTEX,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
const COLS=[0xc0392b,0x2563c9,0xe6b800,0x1f1f24,0xe8e8e8,0x2e8b4a,0xe07020,0x7d3aa8,0x808890,0x14a0a0];
const SPAWNW={parked:[['gto',3],['old',3],['gtr',9],['c63',9],['m4',9],['rs7',8],['g63',7],['taycan',8],['c8',7],['amggt',5],['cnt',2],['fer',2],['r8',4],['gt3',4],['sf90',3],['urus',6],['aventador',3],['mclaren',2]],traffic:[['gto',3],['old',3],['gtr',10],['c63',10],['m4',10],['rs7',9],['g63',8],['taycan',9],['c8',8],['amggt',5],['urus',7],['r8',3],['gt3',3],['sf90',1],['aventador',1]]};
function pickModel(kind){const a=SPAWNW[kind],t=a.reduce((s,x)=>s+x[1],0);let r=Math.random()*t;for(const x of a){r-=x[1];if(r<=0)return MI[x[0]]}return 0}
const DEFCOL={charger:0x161a22,polsuv:0x14161a,border:0xf2f2f2,apc:0x5a6048,jeep:0x6b7048,bike:0x1c2a55};
const HPM={apc:3};
const carHP=M=>Math.round(700*(HPM[M.id]||1));
const ENGR=new Set(['gt3','mclaren','aventador','sf90','r8','c8','cnt','fer']);
function wz(M){if(M._zf!==undefined)return M;let f=-9,r=9;if(M.wheels&&M.wheels.length){for(const w of M.wheels){f=Math.max(f,w.c[2]);r=Math.min(r,w.c[2])}}else{const h=(M.len||4.4)*.35;f=h;r=-h}M._zf=f;M._zr=r;return M}
function zoneMul(c,pt){if(!pt)return[1,false];c.g.updateMatrixWorld(true);const lp=c.g.worldToLocal(pt.clone()),M=wz(c.model);
  if(Math.hypot(lp.x,lp.z)<.3)return[1,false];
  if(lp.y>1.1+(M.H>1.6?.5:0))return[.35,false];
  if(ENGR.has(M.id)){if(lp.z<M._zr*.45)return[1.5,true];if(lp.z>M._zf*.6)return[.55,false];return[.35,false]}
  if(lp.z>M._zf*.5)return[1.5,true];if(lp.z<M._zr*.6)return[.5,false];return[.35,false]}
const WFIT=new WeakMap(),WFIXM={m4:1,amggt:1};
function wheelRecenter(geo){let r=WFIT.get(geo);if(r)return r;r=geo;
  try{const pa=geo.attributes.position,ix=geo.index?geo.index.array:null,N=pa.count,tri=ix?ix.length/3:N/3,id=new Int32Array(N),map=new Map();let u=0;
    for(let i=0;i<N;i++){const k=Math.round(pa.getX(i)*2000)+','+Math.round(pa.getY(i)*2000)+','+Math.round(pa.getZ(i)*2000);let v=map.get(k);if(v===undefined){v=u++;map.set(k,v)}id[i]=v}
    const par=new Int32Array(u);for(let i=0;i<u;i++)par[i]=i;const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
    for(let t=0;t<tri;t++){const a=ix?ix[t*3]:t*3,b=ix?ix[t*3+1]:t*3+1,c=ix?ix[t*3+2]:t*3+2,ra=f(id[a]);par[f(id[b])]=ra;par[f(id[c])]=ra}
    const comp=new Int32Array(N),bb=new Map();
    for(let i=0;i<N;i++){const c=f(id[i]);comp[i]=c;let o=bb.get(c);if(!o){o={a:1e9,b:-1e9,c:1e9,d:-1e9};bb.set(c,o)}const y=pa.getY(i),z=pa.getZ(i);if(y<o.a)o.a=y;if(y>o.b)o.b=y;if(z<o.c)o.c=z;if(z>o.d)o.d=z}
    const sh=new Map();let any=false;
    for(const[c,o]of bb){const hy=(o.b-o.a)/2,hz=(o.d-o.c)/2,hs=Math.max(hy,hz),cy=(o.a+o.b)/2,cz=(o.c+o.d)/2,off=Math.hypot(cy,cz);
      if(hs>.15&&Math.abs(hy-hz)/hs<.15&&off/hs>.03&&off<.12){sh.set(c,[cy,cz]);any=true}}
    if(any){const g2=new THREE.BufferGeometry();for(const k in geo.attributes)g2.setAttribute(k,geo.attributes[k]);if(geo.index)g2.setIndex(geo.index);
      const np=new Float32Array(N*3);for(let i=0;i<N;i++){np[i*3]=pa.getX(i);let y=pa.getY(i),z=pa.getZ(i);const s2=sh.get(comp[i]);if(s2){y-=s2[0];z-=s2[1]}np[i*3+1]=y;np[i*3+2]=z}
      g2.setAttribute('position',new THREE.BufferAttribute(np,3));g2.computeBoundingBox();g2.computeBoundingSphere();r=g2}
  }catch(e){r=geo}
  WFIT.set(geo,r);return r}
function makeCar(mi,color,police){color=(color===undefined||color===null)?(DEFCOL[MODS[mi].id]||0xb3202a):color;
  const M=MODS[mi],g=new THREE.Group();g.rotation.order='YXZ';
  const paint=new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}),glassMat=new THREE.MeshLambertMaterial({color:0x1d3347,transparent:true,opacity:.36,depthWrite:false,side:THREE.DoubleSide});
  const door=new THREE.Group();door.position.set(M.hinge[0],M.hinge[1],M.hinge[2]);g.add(door);
  const wh={},hit=[],dent=[],glass=[];
  for(const p of M.parts){
    const isPaint=p.mat==='CarPaint'||p.mat==='PAINT',isGlass=p.mat==='windows'||p.mat==='GLASS';
    const m=isPaint?paint:isGlass?glassMat:getMat(mi,p.mat,p.group==='door');
    if(p.group.charAt(0)==='w'){let w=wh[p.group];if(!w){const st=new THREE.Group(),sp=new THREE.Group();st.position.set(p.wheel[0],p.wheel[1],p.wheel[2]);st.add(sp);g.add(st);w=wh[p.group]={steer:st,spin:sp,front:p.front}}
      const me=new THREE.Mesh(WFIXM[M.id]?wheelRecenter(partGeo(p)):partGeo(p),m);w.spin.add(me);continue}
    const mesh=new THREE.Mesh(partGeo(p),m);
    if(isPaint)mesh.castShadow=GFX.carShadow;(p.group==='door'?door:g).add(mesh);hit.push(mesh);
    if(isPaint)dent.push({mesh,off:p.group==='door'?V3(M.hinge[0],M.hinge[1],M.hinge[2]):V3(0,0,0),cloned:false});
    if(isGlass)glass.push(mesh);
  }
  if(M.kind==='new'&&!M.rw){for(const w of M.wheels){const st=new THREE.Group(),sp=new THREE.Group();st.position.set(w.c[0],w.c[1],w.c[2]);st.add(sp);g.add(st);
      const gm=wheelMeshes(w.r,w.w);sp.add(new THREE.Mesh(gm.t,WHEEL_TIRE),new THREE.Mesh(gm.rim,WHEEL_RIM));
      for(let s=0;s<3;s++){const sk=bx(w.w*1.04,w.r*1.7,w.r*.12,WHEEL_RIM,0,0,0,sp);sk.rotation.x=s*PI/3}
      wh[wh.length||Object.keys(wh).length]={steer:st,spin:sp,front:w.front}}}
  const mm=[];if(M.modRoot){const r=M.modRoot.clone(true);g.add(r);r.traverse(o=>{if(o.isMesh){hit.push(o);o.castShadow=GFX.carShadow;mm.push(o)}})}
  const c={g,door,pos:g.position,h:0,v:0,vx:0,vz:0,type:'parked',dir:{x:1,z:0},pending:null,roll:0,pitch:0,doorA:0,doorT:0,maxV:M.vmax,stuck:0,rev:0,police:!!police,lights:null,wait:0,lastV:0,cop:false,t:0,
    wheels:Object.values(wh),spin:0,steerV:0,mats:[paint,glassMat],mi,model:M,paint,glassMat,glass,dent,hitMeshes:hit,hp:carHP(M),engD:0,hitCd:0,glassHits:0,paintHex:color,eng:0,baseV:M.vmax,tint:0,reg:false,shattered:false,dead:false,locked:false,dents:0,slip:0,
    seat:V3(M.seat[0],M.seat[1],M.seat[2]),out:V3(M.out[0],M.out[1],M.out[2]),eye:V3(M.eye[0],M.eye[1],M.eye[2]),decal:null,smokeT:0,alarm:0,hasDriver:false,wreckT:0,hpMax:carHP(M),fear:0,dShots:0,armedDriver:false,hostile:0,shootT:rnd(.5,1.5)};
  c.modMeshes=mm;
  {const sh=new THREE.Mesh(BLOBG,BLOBMAT),sl=(M.len||4.6),sw=(M.hw?M.hw*2:1.9);sh.scale.set(sw*.9,1,sl*.88);sh.position.set(0,.04,M.zfront!==undefined&&M.len?M.zfront-M.len/2:0);sh.renderOrder=1;sh.frustumCulled=true;g.add(sh)}
  {const bm=new THREE.Mesh(BEAMG,BEAMMAT);bm.position.set(0,.09,7.4);bm.visible=false;bm.renderOrder=2;g.add(bm);c.beam=bm}
  c.cat=M.cat;c.noEnter=false;c.baseV=M.vmax;
  if(police&&M.id!=='polsuv'&&M.id!=='border'){const hy=(M.H||1.28)+.06,s=M.id==='bike'?.5:1,a=bx(.5*s,.16,.3,basic(0xff2020),-.4*s,hy,-.1,g),b=bx(.5*s,.16,.3,basic(0x2060ff),.4*s,hy,-.1,g);c.lights=[a,b]}
  if(M.id==='bike'){const rd=makeHuman('male',{id:98,shift:.55,hue:.62,tint:.5,val:1.1});rd.g.position.set(.02,.4,-.1);pose(rd,0,0,.9);g.add(rd.g);c.rider=rd}
  scene.add(g);V.push(c);return c;
}
function applyTint(c,ti){c.tint=ti;const T=TINTS[ti];c.glassBase=T.o;c.glassMat.color.setHex(T.c);c.glassMat.opacity=Math.min(.78,T.o+.12*c.glassHits)}
function setPaint(c,hex){c.paintHex=hex;if(!c.dead)c.paint.color.setHex(hex)}
function setEng(c,l){c.eng=l;c.maxV=c.baseV*(1+.08*l+.05*(c.up?c.up.turbo:0))}
function repairCar(c){for(const d of c.dent)if(d.cloned){d.mesh.geometry.dispose();d.mesh.geometry=d.orig;d.cloned=false}
  if(c.paint.vertexColors){c.paint.vertexColors=false;c.paint.needsUpdate=true}c.dents=0;if(c.dec){c.dec.n=0;c.dec.i=0;c.dec.geometry.setDrawRange(0,0)}
  c.hp=c.hpMax;c.engD=0;c.burn=0;c.shattered=false;c.glass.forEach(m=>{m.visible=true;m.userData.h=0});c.glassHits=0;applyTint(c,c.tint);c.dead=false;if(c.type==='burnt')c.type='parked';c.paint.color.setHex(c.paintHex)}
const removeV=c=>{scene.remove(c.g);c.mats.forEach(m=>m.dispose());if(c.decal){c.decal.geometry.dispose()}const i=V.indexOf(c);if(i>=0)V.splice(i,1)};
function place(c,x,z,h){c.pos.set(x,0,z);c.h=h;c.g.rotation.y=h}
function laneSpot(off){
  for(let n=0;n<30;n++){
    const alongX=Math.random()<.5,k=ri(-N,N),s=rnd(-HALF+35,HALF-35),sg=Math.random()<.5?1:-1;
    const cc=Math.round(s/C)*C;if(Math.abs(s-cc)<17)continue;
    let x,z,h,dir;
    if(alongX){x=s;z=k*C+sg*off;h=sg>0?PI/2:-PI/2;dir={x:sg,z:0}}else{x=k*C-sg*off;z=s;h=sg>0?0:PI;dir={x:0,z:sg}}
    if(V.some(o=>Math.hypot(o.pos.x-x,o.pos.z-z)<7))continue;
    return{x,z,h,dir};
  }return null;
}
function laneNear(px,pz,dmin,dmax){
  for(let n=0;n<40;n++){const alongX=Math.random()<.5,sg=Math.random()<.5?1:-1,perp=alongX?pz:px,al=alongX?px:pz;
    const k=clamp(Math.round(perp/C)+ri(-1,1),-N,N),s=al+(Math.random()<.5?-1:1)*rnd(dmin,dmax),cc=Math.round(s/C)*C;
    if(Math.abs(s-cc)<17||Math.abs(s)>HALF-35)continue;
    let x,z,h,dir;if(alongX){x=s;z=k*C+sg*LANE;h=sg>0?PI/2:-PI/2;dir={x:sg,z:0}}else{x=k*C-sg*LANE;z=s;h=sg>0?0:PI;dir={x:0,z:sg}}
    if(Math.hypot(x-px,z-pz)<dmin*.9)continue;if(V.some(o=>Math.hypot(o.pos.x-x,o.pos.z-z)<7))continue;return{x,z,h,dir}}return null}
function addParked(){if(MM.on)return;const s=laneSpot(PARK);if(!s)return;const mi=pickModel('parked'),c=makeCar(mi,pick(COLS));place(c,s.x,s.z,s.h);c.locked=Math.random()<MODS[mi].locked}
function addTraffic(far){for(let n=0;n<10;n++){const s=MM.on?mmCarSpot():laneSpot(LANE);if(!s)return;
    if(far&&!MM.on&&Math.hypot(s.x-player.pos.x,s.z-player.pos.z)<110)continue;
    const c=makeCar(pickModel('traffic'),pick(COLS));place(c,s.x,s.z,s.h);c.type='traffic';c.dir=s.dir;c.cruise=11;c.hasDriver=true;c.armedDriver=Math.random()<.25;return}}

/* ---------- humans ---------- */
const SKIN=[0xf1c9a5,0xd9a37a,0xa87450,0x7a5236],EYEW=basic(0xffffff),EYEB=basic(0x15151a),HEADG=new THREE.SphereGeometry(.155,14,12);
/* ===== skinned NPC rig (GLB-derived models) ===== */
const RIGS=[],RIG={geo:{},mats:{},loaded:{},H:1.55,t:0};
const RAX=new THREE.Vector3(1,0,0),RAY=new THREE.Vector3(0,1,0),RAZ=new THREE.Vector3(0,0,1);
const _q1=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_qd=new THREE.Quaternion();
function rq(ax,a,out){return(out||new THREE.Quaternion()).setFromAxisAngle(ax,a)}
const RVAR=[];{let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<16;i++)RVAR.push({id:i,shift:r(),hue:r(),tint:.3+r()*.3,val:1+r()*.3})}
const RECOLOR=`{vec3 c=pow(max(diffuseColor.rgb,0.0),vec3(1.0/2.2));
vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);
vec3 hsv=vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x);
float hd=min(abs(hsv.x-.06),abs(hsv.x-1.06));float base=1.-smoothstep(.05,.09,hd);
float skin=base*smoothstep(.12,.2,hsv.y)*smoothstep(.3,.45,hsv.z);float brown=base*smoothstep(.22,.35,hsv.y)*(1.-smoothstep(.28,.45,hsv.z));
float cloth=1.-max(skin,brown);float low=1.-smoothstep(.07,.2,hsv.y);
vec3 a=clamp(abs(mod(fract(hsv.x+uShift)*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);a=hsv.z*mix(vec3(1.),a,hsv.y);
vec3 b=clamp(abs(mod(uHue*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);b=hsv.z*1.25*mix(vec3(1.),b,max(hsv.y,uTint));
c=mix(c,mix(a,b,low)*uVal,cloth);diffuseColor.rgb=pow(c,vec3(2.2));}`;
function rigLoad(kind){
  if(RIG.geo[kind])return RIG.geo[kind];
  const u8=__D.rigs[kind];
  const dv=new DataView(u8.buffer),jl=dv.getUint32(0,true),meta=JSON.parse(new TextDecoder().decode(u8.subarray(4,4+jl))),base=4+jl;
  const sl=(k,T)=>{const o=meta[k];return new T(u8.buffer.slice(base+o[0],base+o[0]+o[1]))};
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(sl('pos',Float32Array),3));g.setAttribute('normal',new THREE.BufferAttribute(sl('nor',Float32Array),3));g.setAttribute('uv',new THREE.BufferAttribute(sl('uv',Float32Array),2));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(Uint16Array.from(sl('jn',Uint8Array)),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sl('wg',Float32Array),4));
  g.setIndex(new THREE.BufferAttribute(sl('ix',Uint16Array),1));g.computeBoundingSphere();g.boundingSphere.radius*=1.3;
  const ibmA=sl('ibm',Float32Array),ibm=[];for(let i=0;i<meta.bones.length;i++)ibm.push(new THREE.Matrix4().fromArray(ibmA,i*16));
  const tex=new THREE.Texture();tex.encoding=THREE.sRGBEncoding;tex.flipY=false;tex.anisotropy=4;
  const R={g,ibm,bones:meta.bones,tex,idx:{},RW:[],A:[],matList:[]};
  meta.bones.forEach((b,i)=>R.idx[b.n]=i);
  // rest world quats
  meta.bones.forEach((b,i)=>{const L=new THREE.Quaternion().fromArray(b.q);const P=b.p>=0?R.RW[b.p]:new THREE.Quaternion();R.A[i]=P.clone().invert();R.RW[i]=P.clone().multiply(L)});
  R.hipN=.476;R.thigh=.2253;R.shin=.2515;R.hipH=R.hipN*RIG.H;
  if(typeof Image!=='undefined'){const o=meta.img,blob=new Blob([u8.subarray(base+o[0],base+o[0]+o[1])],{type:'image/webp'}),img=new Image();img.onload=()=>{tex.image=img;tex.needsUpdate=true;RIG.loaded[kind]=1;R.matList.forEach(m=>m.visible=true)};img.src=URL.createObjectURL(blob)}else RIG.loaded[kind]=1;
  return RIG.geo[kind]=R}
function rigMat(kind,v){const R=rigLoad(kind),key=kind+(v?v.id:'x');if(RIG.mats[key])return RIG.mats[key];
  const m=new THREE.MeshLambertMaterial({map:R.tex});m.visible=!!RIG.loaded[kind];R.matList.push(m);
  if(v){const u={uShift:{value:v.shift},uHue:{value:v.hue},uTint:{value:v.tint},uVal:{value:v.val}};
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);sh.fragmentShader='uniform float uShift,uHue,uTint,uVal;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+RECOLOR)};m.customProgramCacheKey=()=>'rigcol'}
  return RIG.mats[key]=m}
function makeHuman(kind,v){
  kind=kind||'male';const R=rigLoad(kind),H=RIG.H;
  const g=new THREE.Group();g.rotation.order='YXZ';
  const pivot=new THREE.Group();pivot.position.y=R.hipH;g.add(pivot);
  const inner=new THREE.Group();inner.scale.setScalar(H);inner.rotation.y=-Math.PI/2;inner.position.y=-R.hipH;pivot.add(inner);
  const B=R.bones.map(b=>{const o=new THREE.Bone();o.position.fromArray(b.t);o.quaternion.fromArray(b.q);o.scale.fromArray(b.s);return o});
  R.bones.forEach((b,i)=>{if(b.p>=0)B[b.p].add(B[i]);else inner.add(B[i])});
  const mesh=new THREE.SkinnedMesh(R.g,rigMat(kind,v));mesh.castShadow=true;inner.add(mesh);mesh.bind(new THREE.Skeleton(B,R.ibm),new THREE.Matrix4());
  const z=()=>({rotation:{x:0,y:0,z:0}});
  const hm={g,pivot,inner,mesh,B,R,kind,hp:60,fem:kind==='female',ph:0,amt:0,sit:0,armL:z(),armR:z(),legL:z(),legR:z(),rn:[Math.random(),Math.random(),Math.random()],deadU:0,orph:0,posed:0};
  RIGS.push(hm);return hm}
const rsm=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
function rigSet(hm,name,d){const R=hm.R,i=R.idx[name];hm.B[i].quaternion.copy(R.A[i]).multiply(d).multiply(R.RW[i])}
function rigPose(hm,time){
  const R=hm.R,H=RIG.H,sit=hm.sit,amt=hm.amt,ph=hm.ph,mv=Math.min(1,amt),run=rsm(.85,1.05,amt);
  const dU=hm.deadU,e=dU*dU*(3-2*dU);
  const sw=1-.3*mv*(1-sit);let lf=-hm.legL.rotation.x*sw,rf=-hm.legR.rotation.x*sw,sL=-hm.armL.rotation.x,sR=-hm.armR.rotation.x,adL=-hm.armL.rotation.z,adR=hm.armR.rotation.z;
  if(sit>0){sL=lerp(sL,.85,sit);sR=lerp(sR,.85,sit);adL=lerp(adL,.2,sit);adR=lerp(adR,.2,sit)}
  const cph=Math.cos(ph),sph=Math.sin(ph),wk=(1-sit)*mv;
  let kl=wk*(.14+(.95+.75*run)*Math.max(0,-cph)),kr=wk*(.14+(.95+.75*run)*Math.max(0,cph));
  const air=(1-sit)*(1-mv);kl+=air*Math.max(0,lf-.1)+sit*Math.max(0,lf);kr+=air*Math.max(0,rf-.1)+sit*Math.max(0,rf);
  if(hm.hasGun&&sR>1.3&&sL<.5&&!dU){sL=1.15;adL=.5}
  const hiL=rsm(1.1,1.4,sL),hiR=rsm(1.1,1.4,sR);
  let elb=(.22+.12*mv+run*1.15)*(1-sit)+.55*sit;
  let eL=elb*(1-.75*hiL),eR=elb*(1-.75*hiR);
  let lean=.03+.2*run*mv,twist=-sph*.1*mv,nod=0,breath=Math.sin(time*1.7+hm.rn[0]*6)*.012*(1-mv);
  let hang=1.1,headYaw=0;
  if(dU>0){ // dying
    const fd=hm.fallDir||-1,r=hm.rn;
    sL=1.2*(1-e)+(-.3+r[0]*.9)*e;sR=1.2*(1-e)+(-.2+r[1]*.9)*e;adL=adR=.45*e;eL=.4+.6*r[0]*e;eR=.4+.6*r[1]*e;
    lf=.35*r[1]*e;rf=-.15*r[0]*e;kl=.25*(1-e)+.6*r[2]*e;kr=.25*(1-e)+.3*r[1]*e;lean=fd*.35*e+.15*(1-e);twist=r[2]*.6*e;headYaw=(r[0]-.5)*1.0*e;nod=-fd*.4*e;
    hm.pivot.rotation.x=fd*(Math.PI/2-.06)*e;hm.pivot.position.y=R.hipH+(.17-R.hipH)*e;
  }else{hm.pivot.rotation.x=0;hm.pivot.position.y=R.hipH}
  // legs
  const tL=rq(RAZ,lf,_q1),kL=rq(RAZ,-kl,_q2);rigSet(hm,'LeftUpLeg',tL);rigSet(hm,'LeftLeg',kL);rigSet(hm,'LeftFoot',_q3.copy(tL).multiply(kL).invert());
  const tR=rq(RAZ,rf,_q1),kR=rq(RAZ,-kr,_q2);rigSet(hm,'RightUpLeg',tR);rigSet(hm,'RightLeg',kR);rigSet(hm,'RightFoot',_q3.copy(tR).multiply(kR).invert());
  // arms: hang (about X) then swing (about Z); left arm points -Z, right +Z
  const aL=rq(RAZ,sL,_q1).multiply(rq(RAX,-(hang+adL*.9),_q2));rigSet(hm,'LeftArm',aL);rigSet(hm,'LeftForeArm',rq(RAX,-.4,_q1).multiply(rq(RAY,-eL,_q2)));
  const aR=rq(RAZ,sR,_q1).multiply(rq(RAX,(hang+adR*.9),_q2));rigSet(hm,'RightArm',aR);rigSet(hm,'RightForeArm',rq(RAX,.4,_q1).multiply(rq(RAY,eR,_q2)));
  // spine / head
  const ln=lean+breath,s3=ln/3;rigSet(hm,'Spine',rq(RAZ,s3,_q1).multiply(rq(RAY,twist/3,_q2)));rigSet(hm,'Spine1',rq(RAZ,s3,_q1).multiply(rq(RAY,twist/3,_q2)));rigSet(hm,'Spine2',rq(RAZ,s3,_q1).multiply(rq(RAY,twist/3,_q2)));
  rigSet(hm,'Head',rq(RAZ,-ln*.8+nod,_q1).multiply(rq(RAY,headYaw-twist*.6,_q2)));
  // grounded hips
  let off=0;if(!dU&&sit<1){const T=R.thigh,S=R.shin,ex=(a,k)=>T*Math.cos(a)+S*Math.cos(a-k);off=(Math.max(ex(lf,kl),ex(rf,kr))-(T+S))*(1-sit)*H}
  hm.inner.position.y=-R.hipH+off;hm.posed=1}
/* occlusion culling: objects fully hidden behind buildings are not drawn (visuals unchanged) */
let occFrame=0;
function occlSeg(x0,z0,x1,z1){if(CGN!==colliders.length)cgBuild();
  const dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(L/10)),st=++CGSTAMP;
  for(let i=0;i<=n;i++){const t=i/n,arr=CGM.get(Math.floor((x0+dx*t)/CGS)*100003+Math.floor((z0+dz*t)/CGS));if(!arr)continue;
    for(let j=0;j<arr.length;j++){const b=arr[j];if(b._s===st)continue;b._s=st;if((b.h||60)<6)continue;
      let t0=0,t1=1;
      if(Math.abs(dx)<1e-9){if(x0<b.x0||x0>b.x1)continue}else{let a=(b.x0-x0)/dx,c=(b.x1-x0)/dx;if(a>c){const q=a;a=c;c=q}if(a>t0)t0=a;if(c<t1)t1=c}
      if(Math.abs(dz)<1e-9){if(z0<b.z0||z0>b.z1)continue}else{let a=(b.z0-z0)/dz,c=(b.z1-z0)/dz;if(a>c){const q=a;a=c;c=q}if(a>t0)t0=a;if(c<t1)t1=c}
      if(t0<=t1)return true}}
  return false}
function occluded(cx,cz,w){const px=camera.position.x,pz=camera.position.z,dx=cx-px,dz=cz-pz,l=Math.hypot(dx,dz)||1,nx=-dz/l*w,nz=dx/l*w;
  return occlSeg(px,pz,cx,cz)&&occlSeg(px,pz,cx+nx,cz+nz)&&occlSeg(px,pz,cx-nx,cz-nz)}
function occlUpdate(){occFrame++;const cam_=camera.position,high=cam_.y>25,k=occFrame%4;
  for(let i=0;i<V.length;i++){const c=V[i],dx=c.pos.x-cam_.x,dz=c.pos.z-cam_.z;
    if(high||dx*dx+dz*dz<5625||c===player.car){c._occ=false;continue}
    if((i&3)===k&&c.g.visible)c._occ=occluded(c.pos.x,c.pos.z,2.4);
    if(c._occ)c.g.visible=false}
  for(let i=0;i<NPC.length;i++){const n=NPC[i],g=n.hm.g,dx=g.position.x-cam_.x,dz=g.position.z-cam_.z;
    if(high||dx*dx+dz*dz<5625){if(n._occ){n._occ=false;g.visible=true}continue}
    if((i&3)===k)n._occ=occluded(g.position.x,g.position.z,1.2);
    g.visible=!n._occ}}
function rigsUpdate(){RIG.t=performance.now()/1000;const cx=camera.position.x,cz=camera.position.z;
  for(let i=RIGS.length-1;i>=0;i--){const hm=RIGS[i];if(hm.off){RIGS.splice(i,1);continue}
    if(!hm.g.parent){if(++hm.orph>300&&hm!==player.hum)RIGS.splice(i,1);continue}hm.orph=0;if(!hm.g.visible)continue;
    const e=hm.g.matrixWorld.elements,dx=e[12]-cx,dz=e[14]-cz;if(hm.posed&&dx*dx+dz*dz>19600)continue;rigPose(hm,RIG.t)}}
function pose(hm,ph,amt,sit){const s=Math.sin(ph)*amt;hm.ph=ph;hm.amt=amt;hm.sit=sit;
  hm.legL.rotation.x=lerp(s*.9,-1.45,sit);hm.legR.rotation.x=lerp(-s*.9,-1.45,sit);
  hm.armL.rotation.x=lerp(-s*.8,-1.1,sit);hm.armR.rotation.x=lerp(s*.8,-1.1,sit)}

function rigMount(hm,holder){const R=hm.R;if(!R.gq){const t=makeHuman(hm.kind,null);RIGS.pop();t.armR.rotation.x=-Math.PI/2;rigPose(t,0);t.g.updateMatrixWorld(true);const hq=new THREE.Quaternion();t.B[R.idx.RightHand].getWorldQuaternion(hq);R.gq=hq.invert();R.gp=new THREE.Vector3(0,.05,.075).applyQuaternion(R.gq).multiplyScalar(1/RIG.H)}
  hm.B[R.idx.RightHand].add(holder);holder.quaternion.copy(R.gq);holder.position.copy(R.gp);holder.scale.setScalar(.8/RIG.H)}

const randHuman=()=>{let f=0,m=0;for(const n of NPC){if(n.sold||!n.hm)continue;if(n.hm.kind==='female')f++;else if(n.hm.kind==='male')m++}const fem=f===m?Math.random()<.5:f<m;return makeHuman(fem?'female':'male',RVAR[(Math.random()*RVAR.length)|0])};
/* guns */
const GM=mat(0x20242a),GA=mat(0x5a6068);
function buildGun(kind){const g=new THREE.Group();
  if(kind===0){bx(.055,.065,.24,GM,0,.02,.16,g);bx(.05,.04,.2,GA,0,-.03,.12,g);const gr=bx(.045,.13,.06,GM,0,-.1,.03,g);gr.rotation.x=.18;bx(.035,.03,.06,GM,0,-.05,.1,g)}
  else{bx(.07,.085,.4,GM,0,0,.22,g);bx(.04,.16,.06,GA,0,-.12,.18,g);bx(.045,.06,.2,GM,0,-.01,-.06,g);bx(.03,.03,.16,GA,0,.01,.5,g);const gr=bx(.045,.12,.055,GM,0,-.09,.05,g);gr.rotation.x=.2}
  return g}
const MUZ=[V3(0,.02,.3),V3(0,.01,.6)];
function attachGun(h){const holder=new THREE.Group();h.hasGun=true;rigMount(h,holder);const guns=[buildGun(0),buildGun(1)];guns.forEach(x=>{x.visible=false;holder.add(x)});return{holder,guns}}

/* ---------- pedestrians ---------- */
const NPC=[];
const nodePos=n=>({x:n.i*C+n.a*SW,z:n.j*C+n.b*SW});
function nextNode(n,prev){
  const o=[{i:n.i,j:n.j,a:-n.a,b:n.b},{i:n.i,j:n.j,a:n.a,b:-n.b}];
  if(n.a>0&&n.i<N)o.push({i:n.i+1,j:n.j,a:-1,b:n.b});if(n.a<0&&n.i>-N)o.push({i:n.i-1,j:n.j,a:1,b:n.b});
  if(n.b>0&&n.j<N)o.push({i:n.i,j:n.j+1,a:n.a,b:-1});if(n.b<0&&n.j>-N)o.push({i:n.i,j:n.j-1,a:n.a,b:1});
  let c=o.filter(x=>!(prev&&x.i===prev.i&&x.j===prev.j&&x.a===prev.a&&x.b===prev.b));if(!c.length||Math.random()<.1)c=o;return pick(c)}
function addNPC(far){
  for(let n=0;n<10;n++){
    const nd={i:ri(-N,N),j:ri(-N,N),a:Math.random()<.5?1:-1,b:Math.random()<.5?1:-1},p=MM.on?mmSpot(far?45:10,far?120:90,.6):nodePos(nd);
    if(!p)continue;if(far&&!MM.on&&Math.hypot(p.x-player.pos.x,p.z-player.pos.z)<80)continue;
    const hm=randHuman();hm.g.position.set(p.x,.08+(MM.on?mmGround(p.x,p.z,0,0,true):0),p.z);scene.add(hm.g);
    const o={hm,node:nd,prev:null,target:nextNode(nd),state:'walk',ph:Math.random()*6,spd:rnd(1.5,2.2),t:0,facing:0,armed:Math.random()<.2,hostile:0,shootT:rnd(.5,1.5),gun:null};
    if(o.armed){o.gun=attachGun(hm);o.gun.guns[0].visible=true}
    NPC.push(o);return o}}
function removeNPC(o){o.hm.off=1;scene.remove(o.hm.g);if(o.hm.dec){o.hm.dec.geometry.dispose()}const i=NPC.indexOf(o);if(i>=0)NPC.splice(i,1)}

/* ---------- audio ---------- */
const AU={ctx:null};
function auInit(){if(AU.ctx)return;try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const x=AU.ctx=new Ctx();
  AU.out=x.createGain();AU.out.gain.value=.85;AU.out.connect(x.destination);
  const nb=x.createBuffer(1,x.sampleRate,x.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;AU.nb=nb;
  const mk=(type,f,g)=>{const o=x.createOscillator();o.type=type;o.frequency.value=f;const gn=x.createGain();gn.gain.value=0;o.connect(gn);gn.connect(AU.out);o.start();return{o,g:gn}};
  AU.eng=mk('sawtooth',50,0);AU.eng2=mk('square',25,0);AU.siren=mk('triangle',800,0);AU.horn=mk('square',420,0);AU.horn2=mk('square',530,0);
  const ns=x.createBufferSource();ns.buffer=nb;ns.loop=true;const bp=x.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1700;bp.Q.value=1.2;const sg=x.createGain();sg.gain.value=0;ns.connect(bp);bp.connect(sg);sg.connect(AU.out);ns.start();AU.skid=sg;
  if(x.createStereoPanner){AU.pan=x.createStereoPanner();AU.siren.g.disconnect();AU.siren.g.connect(AU.pan);AU.pan.connect(AU.out)}
}catch(e){AU.ctx=null}}
function auResume(){auInit();if(AU.ctx&&AU.ctx.state==='suspended')AU.ctx.resume()}
function noiseBurst(vol,dur,f0,f1,type,q){if(!AU.ctx||vol<.005)return;const x=AU.ctx,s=x.createBufferSource();s.buffer=AU.nb;const f=x.createBiquadFilter();f.type=type||'lowpass';f.frequency.setValueAtTime(f0,x.currentTime);f.frequency.exponentialRampToValueAtTime(Math.max(40,f1),x.currentTime+dur);f.Q.value=q||1;
  const g=x.createGain();g.gain.setValueAtTime(vol,x.currentTime);g.gain.exponentialRampToValueAtTime(.001,x.currentTime+dur);s.connect(f);f.connect(g);g.connect(AU.out);s.start(x.currentTime,Math.random()*.5,dur+.05)}
function tone(vol,dur,f0,f1,type){if(!AU.ctx||vol<.005)return;const x=AU.ctx,o=x.createOscillator();o.type=type||'sine';o.frequency.setValueAtTime(f0,x.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),x.currentTime+dur);
  const g=x.createGain();g.gain.setValueAtTime(vol,x.currentTime);g.gain.exponentialRampToValueAtTime(.001,x.currentTime+dur);o.connect(g);g.connect(AU.out);o.start();o.stop(x.currentTime+dur+.02)}
const att=d=>1/(1+d*.035);
function sfxShot(d,k){const v=att(d);noiseBurst(.9*v,k?.09:.14,k?3500:2600,k?400:260,'lowpass');tone(.55*v,.12,k?160:110,45)}
function sfxCrash(i,d){const v=clamp(i/14,.2,1)*att(d||0);noiseBurst(.9*v,.35,1400,120,'lowpass');tone(.5*v,.25,90,35)}
function sfxGlass(d){const v=att(d||0);noiseBurst(.7*v,.45,9000,2500,'highpass');for(let i=0;i<4;i++)setTimeout(()=>noiseBurst(.25*v,.12,8000,3000,'highpass'),60*i+30)}
function sfxHit(d){tone(.5*att(d||0),.12,140,60,'triangle');noiseBurst(.4*att(d||0),.08,900,200)}
function sfxBeep(){tone(.18,.1,1500,1500,'square')}
function sfxBoom(d){const v=att(d||0);noiseBurst(1*v,.9,900,60,'lowpass');tone(.9*v,.6,70,25)}
function sfxCash(){tone(.2,.08,900,1400,'square');setTimeout(()=>tone(.2,.1,1300,1800,'square'),90)}

/* ---------- particles ---------- */
const PM={blood:basic(0x8a0b0b),spark:basic(0xffd060),smoke:new THREE.MeshBasicMaterial({color:0x444444,transparent:true,opacity:.55,depthWrite:false}),fire:basic(0xff8a20),glass:new THREE.MeshBasicMaterial({color:0xbfe6f5,transparent:true,opacity:.8}),dust:new THREE.MeshBasicMaterial({color:0x9a9488,transparent:true,opacity:.6,depthWrite:false})};
const PT=[],PFREE=[];
function emit(kind,p,n,speed,up,size,life,grav){
  for(let i=0;i<n;i++){let o=PFREE.pop();if(!o){if(PT.length>200)return;o={m:new THREE.Mesh(BG,PM[kind]),v:new THREE.Vector3(),life:0,max:1,s:1,g:0,k:kind};scene.add(o.m);PT.push(o)}
    o.m.material=PM[kind];o.k=kind;o.m.visible=true;o.m.position.copy(p);o.v.set((Math.random()-.5)*speed,Math.random()*speed*.6+up,(Math.random()-.5)*speed);
    o.max=o.life=life*(.6+Math.random()*.8);o.s=size*(.6+Math.random()*.8);o.g=grav;o.m.scale.setScalar(o.s);o.active=true}}
function particlesUpdate(dt){for(const o of PT){if(!o.active)continue;o.life-=dt;if(o.life<=0){o.active=false;o.m.visible=false;PFREE.push(o);continue}
  o.v.y-=o.g*dt;o.m.position.addScaledVector(o.v,dt);if(o.g>0){const gy=MM.on?mmGround(o.m.position.x,o.m.position.z,o.m.position.y+.6,1.2):0;if(o.m.position.y<gy+.03){o.m.position.y=gy+.03;o.v.set(0,0,0)}}
  const t=o.life/o.max;if(o.k==='smoke'||o.k==='dust')o.m.scale.setScalar(o.s*(1.6-t*.8));else o.m.scale.setScalar(o.s*(.4+t*.6))}}
/* tracers / flashes */
const TR=[];
function tracer(a,b,col){let o=TR.find(x=>!x.on);if(!o){if(TR.length>24)return;o={m:new THREE.Mesh(BG,new THREE.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:.9,depthWrite:false})),on:false,t:0};scene.add(o.m);TR.push(o)}
  const len=a.distanceTo(b);o.m.position.copy(a).lerp(b,.5);o.m.lookAt(b);o.m.scale.set(.02,.02,Math.max(.05,len));o.m.material.color.setHex(col||0xffe9a0);o.m.visible=true;o.on=true;o.t=.07}
const FL=[];
function flash(p){let o=FL.find(x=>!x.on);if(!o){if(FL.length>8)return;o={m:new THREE.Mesh(new THREE.PlaneGeometry(.45,.45),new THREE.MeshBasicMaterial({color:0xffe08a,transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide})),on:false,t:0};scene.add(o.m);FL.push(o)}
  o.m.position.copy(p);o.m.quaternion.copy(camera.quaternion);o.m.rotateZ(Math.random()*3);o.m.visible=true;o.on=true;o.t=.05}
function fxUpdate(dt){for(const o of TR)if(o.on){o.t-=dt;if(o.t<=0){o.on=false;o.m.visible=false}}for(const o of FL)if(o.on){o.t-=dt;if(o.t<=0){o.on=false;o.m.visible=false}}}

/* ---------- decals ---------- */
const decalTex=canvasTex(128,128,g=>{g.clearRect(0,0,128,128);
  // 0 bullet hole
  let x=32,y=32;let r=g.createRadialGradient(x,y,1,x,y,18);r.addColorStop(0,'rgba(10,10,10,1)');r.addColorStop(.35,'rgba(15,15,15,.95)');r.addColorStop(.55,'rgba(70,70,70,.55)');r.addColorStop(1,'rgba(70,70,70,0)');g.fillStyle=r;g.beginPath();g.arc(x,y,18,0,7);g.fill();
  // 1 glass crack star
  x=96;y=32;g.strokeStyle='rgba(235,245,255,.95)';g.lineWidth=1.4;for(let i=0;i<9;i++){const a=i*.7+Math.random()*.3,l=14+Math.random()*16;g.beginPath();g.moveTo(x,y);const mx=x+Math.cos(a)*l*.5+(Math.random()-.5)*5,my=y+Math.sin(a)*l*.5+(Math.random()-.5)*5;g.lineTo(mx,my);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
  g.fillStyle='rgba(20,20,20,.9)';g.beginPath();g.arc(x,y,2.5,0,7);g.fill();
  // 2 blood
  x=32;y=96;r=g.createRadialGradient(x,y,1,x,y,22);r.addColorStop(0,'rgba(120,5,5,1)');r.addColorStop(.6,'rgba(110,5,5,.85)');r.addColorStop(1,'rgba(100,0,0,0)');g.fillStyle=r;g.beginPath();for(let i=0;i<14;i++){const a=i/14*6.28,rr=11+Math.random()*10;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath();g.fill();
  for(let i=0;i<6;i++){g.beginPath();g.arc(x+(Math.random()-.5)*40,y+(Math.random()-.5)*40,1+Math.random()*2.5,0,7);g.fill()}
  // 3 scorch
  x=96;y=96;r=g.createRadialGradient(x,y,1,x,y,24);r.addColorStop(0,'rgba(0,0,0,.85)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.beginPath();g.arc(x,y,24,0,7);g.fill()});
decalTex.wrapS=decalTex.wrapT=THREE.ClampToEdgeWrapping;
const decalMat=new THREE.MeshBasicMaterial({map:decalTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6,side:THREE.DoubleSide});
const DEC_MAX=36;
function addDecal(host,lp,ln,kind,size){
  let d=host.dec;
  if(!d){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(DEC_MAX*12),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(DEC_MAX*8),2));
    const ix=new Uint16Array(DEC_MAX*6);for(let i=0;i<DEC_MAX;i++){ix.set([i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3],i*6)}g.setIndex(new THREE.BufferAttribute(ix,1));g.setDrawRange(0,0);
    d=host.dec=new THREE.Mesh(g,decalMat);d.frustumCulled=false;d.n=0;d.i=0;host.g.add(d)}
  const sc=host.g.scale.x||1,s=size/sc*.5;
  const n=ln.clone().normalize(),t1=Math.abs(n.y)<.9?V3(0,1,0).cross(n).normalize():V3(1,0,0).cross(n).normalize(),t2=n.clone().cross(t1),pos=d.geometry.attributes.position,uv=d.geometry.attributes.uv,k=d.i%DEC_MAX;
  const c=lp.clone().addScaledVector(n,.015/sc),ang=Math.random()*6.28,ca=Math.cos(ang),sa=Math.sin(ang);
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]],cx=(kind%2)*.5,cy=Math.floor(kind/2),u0=cx,v0=1-(cy+1)*.5;
  for(let q=0;q<4;q++){const a=corners[q][0]*ca-corners[q][1]*sa,b=corners[q][0]*sa+corners[q][1]*ca;
    pos.setXYZ(k*4+q,c.x+(t1.x*a+t2.x*b)*s,c.y+(t1.y*a+t2.y*b)*s,c.z+(t1.z*a+t2.z*b)*s);
    uv.setXY(k*4+q,u0+(corners[q][0]>0?.5:0),v0+(corners[q][1]>0?.5:0))}
  pos.needsUpdate=uv.needsUpdate=true;d.i++;d.n=Math.min(DEC_MAX,d.n+1);d.geometry.setDrawRange(0,d.n*6)}
/* ground blood pools */
const POOL=[];let poolI=0;
function bloodPool(x,z,s){let m=POOL[poolI%16];if(!m){m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:decalTex.clone(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5}));
    m.material.map.needsUpdate=true;m.material.map.repeat.set(.5,.5);m.material.map.offset.set(0,0);m.rotation.x=-PI/2;scene.add(m);POOL[poolI%16]=m}
  m.position.set(x,.045+(MM.on?mmGround(x,z,curPos().y,2.5):0),z);m.scale.setScalar(s);m.rotation.z=Math.random()*6;poolI++}

/* ---------- player / state ---------- */
const WEAPONS=[{name:'تپانچه',rate:.3,dmg:36,mag:15,spread:.004,auto:false,kick:.2},{name:'مسلسل',rate:.085,dmg:15,mag:35,spread:.016,auto:true,kick:.07}];
const player={hum:makeHuman('male',{id:99,shift:0,hue:0,tint:.5,val:1.15}),pos:null,facing:0,mode:'foot',car:null,anim:null,ph:0,speed:0,hp:100,kick:0,punch:0,weapon:-1,ammo:[0,0],reload:0,cd:0,hurtT:0,rob:null,fireLatch:false};
player.pos=player.hum.g.position;scene.add(player.hum.g);player.gun=attachGun(player.hum);
const fpG=new THREE.Group();fpG.position.set(.17,-.17,-.42);fpG.rotation.y=PI;camera.add(fpG);const fpGuns=[buildGun(0),buildGun(1)];fpGuns.forEach(g=>{g.visible=false;fpG.add(g)});
const NEONS=[0x2DD4BF,0xff2d6f,0x3b82f6,0xa855f7,0xfacc15,0x22c55e,0xf8fafc,0xff7a18],UP0={turbo:0,tire:0,armor:0,nos:0,spoiler:0,skirt:0,neon:-1};
const SAVE_KEY='rc_online_save_'+NET.me.id;let SAVE={money:0,reg:null};
try{const s=localStorage.getItem(SAVE_KEY);if(s)Object.assign(SAVE,JSON.parse(s))}catch(e){}
let REG=null;Object.assign(SAVE.set||(SAVE.set={}),NET.me.settings||{});const COOL=Object.assign({race:0,chase:0},SAVE.cool||{});
const SET=Object.assign({shake:true,pol:'medium',aimCar:50,aimNpc:50,aimBld:50,gfx:'mid'},SAVE.set||{});
const GFXN={low:'ضعیف',mid:'متوسط',high:'قوی'};
const GFXQ={low:{pr:1,every:3,heavy:80,dist:130,cs:false,shadow:false,map:1024,soft:false},mid:{pr:1.5,every:2,heavy:150,dist:230,cs:false,shadow:true,map:1024,soft:false},high:{pr:2,every:1,heavy:230,dist:230,cs:true,shadow:true,map:2048,soft:true}};
function applyGfx(){const q=GFXQ[SET.gfx]||GFXQ.mid;GFX.every=q.every;GFX.heavy=q.heavy;GFX.dist=q.dist;GFX.carShadow=q.cs;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,q.pr));resize();sun.castShadow=q.shadow;
  const ty=q.soft?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
  if(sun.shadow.mapSize.x!==q.map||renderer.shadowMap.type!==ty){renderer.shadowMap.type=ty;sun.shadow.mapSize.set(q.map,q.map);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
    scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.needsUpdate=true})})}
  BLOBMAT.visible=!q.cs;for(const c of V){for(const d of c.dent)d.mesh.castShadow=q.cs;if(c.modMeshes)c.modMeshes.forEach(m=>{m.castShadow=q.cs})}
  renderer.shadowMap.needsUpdate=true}
applyGfx();
const CH={on:false,god:false,carGod:false,vis:false,noPol:false,anti:false,spd:1,cspd:1,fly:false,flyCar:false,noclip:false,ammo:false,expl:false,jump:false,freeze:false};
const POLP={easy:{cnt:[0,1,3,4,6,8,10],night:1.25,hp:[0,150,190,230,300,360,400],vmax:[0,26,36,46,52,58,62],evD:80,evT:5,reloc:99999,shoot:.6,cap:7,fire:.6},
 medium:{cnt:[0,2,4,6,8,10,12],night:1.5,hp:[0,200,250,300,330,370,400],vmax:[0,32,46,60,62,64,66],evD:110,evT:10,reloc:520,shoot:.85,cap:10,fire:.85},
 hard:{cnt:[0,3,5,8,10,12,14],night:2,hp:[0,200,250,300,330,370,400],vmax:[0,56,62,68,70,72,74],evD:115,evT:22,reloc:330,shoot:1,cap:12,fire:1}};
const POL=()=>wanted>=6?POLP.hard:(POLP[SET.pol]||POLP.medium);
function saveGame(){NET.saveSettings(SET);try{localStorage.setItem(SAVE_KEY,JSON.stringify({money:money,reg:REG,set:SET,cool:COOL}))}catch(e){}}
function updateReg(c){REG={id:c.model.id,color:c.paintHex,eng:c.eng,tint:c.tint,up:c.up};saveGame()}
const START={x:31,z:11.5},START0={x:31,z:11.5};
function resetPlayer(){player.pos.set(START.x,.08+(MM.on?mmGround(START.x,START.z,0,0,true):0),START.z);player.facing=PI/2;player.mode='foot';player.car=null;player.hum.g.rotation.set(0,PI/2,0);pose(player.hum,0,0,0);player.hp=100;player.weapon=-1;player.rob=null}
resetPlayer();
const cam={fp:false,yaw:PI/2,pitch:.05,idle:0,zoom:1,fov:60};
{const r=(REG&&REG.id&&MI[REG.id]!==undefined&&MODS[MI[REG.id]].cat==='civ')?REG:null;const c=makeCar(r?MI[r.id]:0,r?r.color:0xb3202a);place(c,34,8,PI/2);c.type='parked';if(r){c.reg=true;setEng(c,r.eng||0);applyTint(c,r.tint||0);setPaint(c,r.color);if(r.up)applyUp(c,r.up)}}
let state='play',wanted=0,money=NET.me.money,evadeT=0,bustT=0,bustHold=0,spawnT=0,hitCount=0,toastT=0,time=0,alarmT=0,shake=0;
for(let i=0;i<95;i++)addParked();
for(let i=0;i<75;i++)addTraffic(false);
for(let i=0;i<70;i++)addNPC(false);
/*INITBASE*/
function crime(l){if(CH.noPol||MM.on)return;if(l>wanted)wanted=Math.min(3,l);evadeT=0;drawStars()}
function drawStars(){let s='';for(let i=0;i<6;i++)s+=i<wanted?'★':'☆';$('stars').textContent=s;$('stars').className=wanted?'on':''}
function toast(t,d){$('toast').textContent=t;$('toast').style.opacity=1;toastT=d||4}
function setMoney(d){if(d<0&&window.__pay)window.__pay(-d);money=NET.me.money;$('money').textContent='$'+money;saveGame()}
const distP=p=>Math.hypot(p.x-player.pos.x,p.z-player.pos.z);
const camDist=p=>Math.hypot(p.x-camera.position.x,p.z-camera.position.z);

/* ---------- collisions ---------- */
let CGM=null,CGN=-1,CGSTAMP=0;const CGS=20;
function cgBuild(){CGM=new Map();CGN=colliders.length;for(let i=0;i<CGN;i++){const b=colliders[i];b._s=0;const x1=Math.floor(b.x1/CGS),z1=Math.floor(b.z1/CGS);for(let gx=Math.floor(b.x0/CGS);gx<=x1;gx++)for(let gz=Math.floor(b.z0/CGS);gz<=z1;gz++){const k=gx*100003+gz;let a=CGM.get(k);if(!a)CGM.set(k,a=[]);a.push(b)}}}
function pushOut(px,pz,r,o,y){
  if(CGN!==colliders.length)cgBuild();const st=++CGSTAMP;
  const gx0=Math.floor((px-r)/CGS),gx1=Math.floor((px+r)/CGS),gz0=Math.floor((pz-r)/CGS),gz1=Math.floor((pz+r)/CGS);
  for(let gx=gx0;gx<=gx1;gx++)for(let gz=gz0;gz<=gz1;gz++){const arr=CGM.get(gx*100003+gz);if(!arr)continue;
  for(let i=0;i<arr.length;i++){const b=arr[i];if(b._s===st)continue;b._s=st;
    if(px<b.x0-r||px>b.x1+r||pz<b.z0-r||pz>b.z1+r)continue;if(y!==undefined&&y>(b.h||60)+.6)continue;
    const qx=clamp(px,b.x0,b.x1),qz=clamp(pz,b.z0,b.z1);let dx=px-qx,dz=pz-qz;const d2=dx*dx+dz*dz;
    if(d2>=r*r)continue;o.hit=1;if(b.soft)o.soft=1;
    if(d2>1e-6){const d=Math.sqrt(d2);o.x+=dx/d*(r-d);o.z+=dz/d*(r-d)}
    else{const l=px-b.x0,rr=b.x1-px,t=pz-b.z0,bt=b.z1-pz,m=Math.min(l,rr,t,bt);
      if(m===l)o.x-=l+r;else if(m===rr)o.x+=rr+r;else if(m===t)o.z-=t+r;else o.z+=bt+r}}}}
const CZ=[-1.5,0,1.5];
function circ(c,z){return[c.pos.x+Math.sin(c.h)*z,c.pos.z+Math.cos(c.h)*z]}
const isDyn=c=>c.type==='player'||c.type==='police'||c.type==='cooldown'||c.type==='wreck';

/* ---------- damage: cars ---------- */
let _hs=1;const hash=i=>{_hs=(i*2654435761)>>>0;return(_hs%1000)/1000};
const WHITEC={};function whiteCol(n){return WHITEC[n]||(WHITEC[n]=new THREE.BufferAttribute(new Float32Array(n*3).fill(1),3))}
function dentCar(c,wp,wdir,amt){
  if(c.dents>=(CH.vis?45:30))return;c.dents++;c.g.updateMatrixWorld(true);
  const lp=c.g.worldToLocal(wp.clone()),ld=c.g.worldToLocal(wp.clone().add(wdir)).sub(lp).normalize();
  const depth=Math.min(.2,.02+amt*.006),Rr=.5+Math.min(.55,amt*.018),R2=Rr*Rr,M2=(Rr+.3)*(Rr+.3);
  if(!c.paint.vertexColors){c.paint.vertexColors=true;c.paint.needsUpdate=true}
  for(const d of c.dent){let geo=d.mesh.geometry;const px=lp.x-d.off.x,py=lp.y-d.off.y,pz=lp.z-d.off.z;
    if(!geo.boundingBox)geo.computeBoundingBox();const bb=geo.boundingBox;
    const bx=Math.max(bb.min.x-px,0,px-bb.max.x),by=Math.max(bb.min.y-py,0,py-bb.max.y),bz=Math.max(bb.min.z-pz,0,pz-bb.max.z);
    if(bx*bx+by*by+bz*bz>M2){if(!geo.attributes.color)geo.setAttribute('color',whiteCol(geo.attributes.position.count));continue}
    if(!d.cloned){d.orig=geo;geo=d.mesh.geometry=geo.clone();d.cloned=true;geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3))}
    const pos=geo.attributes.position,col=geo.attributes.color;let ch=false;
    for(let i=0,n=pos.count;i<n;i++){const dx=pos.getX(i)-px,dy=pos.getY(i)-py,dz=pos.getZ(i)-pz,d2=dx*dx+dy*dy+dz*dz;
      if(d2<R2){let f=1-Math.sqrt(d2)/Rr;f=f*f*(3-2*f);const w=f*depth*(.7+.6*hash(i));pos.setXYZ(i,pos.getX(i)+ld.x*w,pos.getY(i)+ld.y*w,pos.getZ(i)+ld.z*w);
        const sc=1-.55*f;col.setXYZ(i,col.getX(i)*sc,col.getY(i)*sc,col.getZ(i)*sc);ch=true}}
    if(ch){pos.needsUpdate=col.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()}}
  if(c.dents<=14){const lpd=lp.clone();addDecal(c,lpd,ld.clone().negate(),3,.5)}
}
function nearGlass(c,pt,rad){c.g.updateMatrixWorld(true);const lp=c.g.worldToLocal(pt.clone()),hg=c.model.hinge,cand=[];
  for(const m of c.glass){if(!m.visible)continue;const bb=m.geometry.boundingBox||(m.geometry.computeBoundingBox(),m.geometry.boundingBox),o=m.parent===c.door?hg:[0,0,0];
    const dx=Math.max(bb.min.x+o[0]-lp.x,0,lp.x-bb.max.x-o[0]),dy=Math.max(bb.min.y+o[1]-lp.y,0,lp.y-bb.max.y-o[1]),dz=Math.max(bb.min.z+o[2]-lp.z,0,lp.z-bb.max.z-o[2]);
    cand.push({m,d:Math.hypot(dx,dy,dz),v:(bb.max.x-bb.min.x+.05)*(bb.max.y-bb.min.y+.05)*(bb.max.z-bb.min.z+.05)})}
  cand.sort((a,b)=>(a.d-b.d)||(a.v-b.v));
  return{best:cand.length?cand[0].m:null,bd:cand.length?cand[0].d:1e9,out:cand.filter(x=>x.d<rad).slice(0,2).map(x=>x.m)}}
function breakWin(c,ms,pt){for(const m of ms)m.visible=false;if(c.glass.every(m=>!m.visible))c.shattered=true;const p=pt?pt.clone():c.pos.clone();if(!pt)p.y=1.1;emit('glass',p,12,4,2.2,.06,1,9);sfxGlass(camDist(c.pos))}
function glassHit(c,strong,pt,mesh){if(c.shattered)return;let m=mesh;if(!m&&pt){const r=nearGlass(c,pt,.6);m=(r.best&&r.bd<1.2)?r.best:null;if(!m)return}
  c.glassHits++;
  if(!m){if(strong||c.glassHits>=4)shatterGlass(c);else{c.glassMat.opacity=Math.min(.78,(c.glassBase||.36)+.12*c.glassHits);c.glassMat.color.setRGB(.45,.5,.55)}return}
  m.userData.h=(m.userData.h||0)+1;c.glassMat.opacity=Math.min(.78,(c.glassBase||.36)+.05*c.glassHits);
  if(strong||m.userData.h>=3)breakWin(c,[m],pt)}
function shatterGlass(c,pt,rad){if(c.shattered)return;
  if(pt){const r=nearGlass(c,pt,rad||.1);let L=r.out;if(!L.length&&r.best&&r.bd<1.2)L=[r.best];if(L.length)breakWin(c,L,pt);return}
  c.shattered=true;c.glass.forEach(m=>m.visible=false);const p=c.pos.clone();p.y=1.1;emit('glass',p,16,5,2.5,.07,1.1,9);sfxGlass(camDist(c.pos))}
function damageCar(c,amt,pt,dir,col,zpt){if(c.dead||amt<=0)return;if(c===player.car&&(CH.carGod||CH.vis)){if(CH.vis&&pt&&amt>=3)dentCar(c,pt,dir,amt*1.6);return}const raw=amt,zm=zoneMul(c,pt||zpt);amt*=zm[0];if(col)amt*=.6;if(col&&c.hp>c.hpMax*.4)amt=Math.min(amt,c.hpMax*.3);c.hp=Math.max(0,c.hp-amt);if(zm[1])c.engD=(c.engD||0)+amt;if(pt&&raw>=3)dentCar(c,pt,dir,raw);
  if(c.hp<=0)explodeCar(c);if(c===player.car)updateBars()}
function explodeCar(c){if(c.rider&&!c.riderGone)riderFall(c,V3(0,0,1));c.dead=true;c.hp=0;shatterGlass(c);const p=c.pos.clone();p.y=1;
  emit('fire',p,26,9,4,.5,.9,-2);emit('smoke',p,14,5,3,.9,2,-1);emit('spark',p,20,12,4,.08,.7,8);sfxBoom(camDist(c.pos));if(camDist(c.pos)<30)shake=Math.max(shake,.6);
  c.paint.color.setHex(0x151515);c.type=c.type==='player'?'player':'burnt';c.alarm=0;c.v=0;c.vx=c.vz=0;
  for(const n of NPC)if(n.state!=='dead'&&Math.hypot(n.hm.g.position.x-c.pos.x,n.hm.g.position.z-c.pos.z)<7)killNPC(n,V3(0,0,1),true);
  for(const o of V)if(o!==c&&Math.hypot(o.pos.x-c.pos.x,o.pos.z-c.pos.z)<7)damageCar(o,60,null,null);
  if(player.car===c&&player.mode==='car'){const h=player.hum.g;scene.add(h);const w=c.g.localToWorld(c.out.clone());h.position.set(w.x,.08,w.z);h.rotation.set(0,c.h+PI/2,0);player.facing=c.h+PI/2;pose(player.hum,0,0,0);
    player.mode='foot';player.car=null;player.pos=h.position;hurt(30,null,null);toast('ماشین منفجر شد!',3)}
  else if(player.mode==='foot'&&distP(c.pos)<6)hurt(35,null,null);
  c.type='burnt';c.burn=25}
function onImpact(c,imp,pt,dir,soft){if(c.runaway&&imp>4){c.runaway=false}
  sfxCrash(imp,camDist(c.pos));emit('spark',pt,6,4,2,.05,.35,9);if(c===player.car&&imp>8)shake=Math.max(shake,Math.min(.45,imp*.02));
  damageCar(c,(imp-3)*(soft?1.5:3.6),pt,dir,true);
  if(imp>(soft?30:24))shatterGlass(c);else if(imp>(soft?16:11))shatterGlass(c,pt,.4);else if(imp>(soft?10:7))glassHit(c,false,pt);
  if(c===player.car&&imp>(soft?11:8))hurt((imp-(soft?11:8))*(soft?.6:1.1),null,null)}
function carDrain(dt){
  for(const c of V){const hvy=(c.engD||0)>c.hpMax*.5||c.hp<c.hpMax*.2,crit=(c.engD||0)>c.hpMax*.85||c.hp<c.hpMax*.1;if((hvy&&c.hp>0)||c.burn>0){c.smokeT-=dt;if(c.smokeT<=0){c.smokeT=crit||c.burn>0?.07:.18;const M=wz(c.model),p=c.g.localToWorld(ENGR.has(M.id)?V3(0,.95,M._zr*.85):V3(0,1.0,M._zf*.95));emit('smoke',p,1,1,2.5,.45,1.4,-.5);if(crit||c.burn>0)emit('fire',p,1,1.5,2,.25,.4,-1)}}
    if(c.burn>0){c.burn-=dt}
    if(c.alarm>0){c.alarm-=dt;if(((c.alarm*4)|0)!==(((c.alarm+dt)*4)|0)){sfxBeep()}}}}

/* ---------- damage: people ---------- */
function updateBars(){$('hp').style.width=clamp(player.hp,0,100)+'%';$('hpt').textContent=Math.ceil(Math.max(0,player.hp));const c=player.car,jj=player.jet,sj=player.mode==='jet'&&jj;$('carbox').style.display=((player.mode==='car'&&c)||sj)?'block':'none';{const hp=sj?jj.hp:(c?c.hp:0),mx=sj?(jj.hpMax||150):(c?c.hpMax:1);$('carhp').style.width=clamp(hp/mx*100,0,100)+'%';$('carhpt').textContent=Math.ceil(hp)+' / '+Math.round(mx)+(hp<mx-.5?'  (−'+Math.round(mx-hp)+')':'')}}
function hurt(a,pt,dir){if(state!=='play'||a<=0||CH.god)return;player.hp=Math.max(0,player.hp-a);player.hurtT=0;$('dmg').style.opacity=Math.min(.75,.25+a*.02);setTimeout(()=>{$('dmg').style.opacity=0},180);
  const p=player.pos.clone();p.y=1.1;emit('blood',p,6,3,1.5,.05,.6,9);sfxHit(0);
  if(player.mode==='foot'&&pt){const h=player.hum.g;h.updateMatrixWorld(true);const lp=h.worldToLocal(pt.clone()),ln=h.worldToLocal(pt.clone().sub(dir)).sub(lp);addDecal(player.hum,lp,ln,2,.13)}
  updateBars();if(player.hp<=0)wasted()}
function wasted(){if(state!=='play')return;state='busted';bustT=3;$('bustTxt').textContent='مردی!';$('bust').style.display='flex'}
function riderFall(c,dir){const rd=c.rider;if(!rd||c.riderGone)return;c.riderGone=true;c.g.updateMatrixWorld(true);
  const w=c.g.localToWorld(rd.g.position.clone());scene.add(rd.g);rd.g.position.set(w.x,.08,w.z);rd.g.rotation.set(0,c.h,0);pose(rd,0,0,.3);
  const n={hm:rd,node:null,prev:null,target:null,state:'walk',ph:0,spd:0,t:0,facing:c.h,armed:false,hostile:0,shootT:9,gun:null};NPC.push(n);
  killNPC(n,dir||V3(Math.sin(c.h),0,Math.cos(c.h)),false);
  if(!c.dead&&c.type==='police'){c.type='wreck';c.wreckT=0;c.runaway=true;c.cop=false}}
function killNPC(n,dir,silent){if(n.state==='dead')return;const wasCop=n.state==='cop';n.state='dead';n.t=0;n.facing=Math.atan2(dir.x,dir.z);const p=n.hm.g.position;
  bloodPool(p.x+dir.x*.5,p.z+dir.z*.5,rnd(.8,1.4));const e=p.clone();e.y=1;emit('blood',e,10,4,2,.06,.7,9);
  if(n.gun)n.gun.guns.forEach(g=>g.visible=false);hitCount++;if(n.sold){if(!silent)crimeMil(5)}else if(!silent){crime(wasCop?2:(hitCount>=3?2:1))}}
function damageNPC(n,amt,pt,dir,by){if(n.state==='dead')return;n.hm.hp-=amt;
  emit('blood',pt,7,3.5,1.5,.05,.6,9);sfxHit(camDist(n.hm.g.position));
    if(n.hm.hp<=0)killNPC(n,dir,false);else{if(by)crime(1);panicNear(pt,24,by);if(n.armed){n.state='armed';n.hostile=25}}}
function panicNear(p,r,by){for(const n of NPC){if(n.state!=='walk')continue;const g=n.hm.g.position,d=Math.hypot(g.x-p.x,g.z-p.z);if(d<r){
  if(n.armed&&by){n.state='armed';n.hostile=25}else{n.state='flee';n.t=0;n.spd=5.4;n.facing=Math.atan2(g.x-p.x,g.z-p.z)+rnd(-.6,.6)}}}}

/* ---------- vehicle physics ---------- */
const NOS={on:0,v:100,sport:0,t:0,pv:100},NOUP={turbo:0,tire:0,armor:0,nos:0};
function drive(c,dt,th,steer,handb){
  c.steerV=lerp(c.steerV,steer,Math.min(1,dt*10));
  const isP=c===player.car,nos=isP&&NOS.on&&NOS.v>1&&th>0&&!c.dead,sp=isP&&NOS.sport,U=c.up||NOUP;
  const sh=Math.sin(c.h),ch=Math.cos(c.h);let vf=c.vx*sh+c.vz*ch,vl=c.vx*ch-c.vz*sh;
  const cap=c.dead?0:(.55+.45*Math.sqrt(Math.max(0,c.hp)/c.hpMax)),cm=(c===player.car?CH.cspd:1),mv=c.maxV*cap*cm*(nos?1.45+.07*U.nos:sp?1.06:1),acc=c.maxV*.5*cm*(nos?2.6:sp?1.2:1)*(c.accM||1);
  const tgt=th>0?th*mv:th*12,rate=((th>0&&vf>=0)||(th<0&&vf<=0))?(th>0?acc:acc*.7):44;
  if(th!==0)vf+=clamp(tgt-vf,-rate*dt,rate*dt);else vf-=Math.sign(vf)*Math.min(Math.abs(vf),6*dt);
  if(handb)vf-=Math.sign(vf)*Math.min(Math.abs(vf),26*dt);
  vl*=Math.exp(-(handb?1.3:(Math.abs(vl)>3?4.5:9)*(sp?1.35:1)*(c.grip||1))*dt);c.slip=Math.abs(vl);
  if(isP){if(nos){NOS.v=Math.max(0,NOS.v-26*dt/(1+.3*U.nos));NOS.t-=dt;if(NOS.t<=0){NOS.t=.05;emit('spark',c.g.localToWorld(V3(0,.5,-2.3)),2,3,0,.1,.25,0)}}else NOS.v=Math.min(100,NOS.v+(handb&&Math.abs(vl)>4&&Math.abs(vf)>10?16:3)*dt);const pv=Math.round(NOS.v);if(pv!==NOS.pv){NOS.pv=pv;$('bNos').style.setProperty('--p',pv)}}
  c.vx=sh*vf+ch*vl;c.vz=ch*vf-sh*vl;
  const tr=(1.9-1.0*clamp(Math.abs(vf)/c.maxV,0,1))*(handb?1.6:1)*(sp?1.12:1);c.h-=steer*tr*clamp(vf/5,-1,1)*dt;
  c.pos.x+=c.vx*dt;c.pos.z+=c.vz*dt;c.v=vf}
function wreckify(o,keep){if(o.type==='traffic'){o.wasTraffic=!!(keep&&o.hasDriver);if(o.hasDriver&&!keep){o.hasDriver=false;ejectDriver(o)}o.pending=null}o.type='wreck';o.wreckT=0}
function carBox(c){const M=c.model;if(M._bb)return M._bb;const px=c.g.position.clone(),pr=c.g.rotation.clone(),sc=c.g.scale.clone(),kit=c.kit;if(kit)kit.visible=false;
  c.g.position.set(0,0,0);c.g.rotation.set(0,0,0);c.g.updateMatrixWorld(true);const bb=new THREE.Box3();for(const m of c.hitMeshes){bb.expandByObject(m)}if(bb.isEmpty())bb.setFromObject(c.g);
  c.g.position.copy(px);c.g.rotation.copy(pr);c.g.updateMatrixWorld(true);if(kit)kit.visible=true;return M._bb=bb}
/* point on car c's body surface, found by leaving the car from a circle centre along (dx,dz) */
function carSurf(c,cx,cz,dx,dz){const bb=carBox(c);c.g.updateMatrixWorld(true);const O=c.g.worldToLocal(V3(cx,.6,cz)),T=c.g.worldToLocal(V3(cx+dx,.6,cz+dz));let ux=T.x-O.x,uz=T.z-O.z;const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;
  let t=9;if(ux>1e-4)t=Math.min(t,(bb.max.x-O.x)/ux);else if(ux<-1e-4)t=Math.min(t,(bb.min.x-O.x)/ux);
  if(uz>1e-4)t=Math.min(t,(bb.max.z-O.z)/uz);else if(uz<-1e-4)t=Math.min(t,(bb.min.z-O.z)/uz);
  t=Math.max(0,Math.min(t,2.6));return c.g.localToWorld(V3(O.x+ux*t,clamp(.62,bb.min.y+.2,bb.max.y-.1),O.z+uz*t))}
function stepCollide(c,dt){
  if(c===player.car&&CH.noclip){clampW(c.pos);c.v=c.vx*Math.sin(c.h)+c.vz*Math.cos(c.h);return}
  let imp=0,ip=null,id=null,isoft=false;
  for(const z of CZ){const[px,pz]=circ(c,z),o={x:0,z:0,hit:0};pushOut(px,pz,1.05,o,c.pos.y>.5?c.pos.y:undefined);
    if(o.hit){c.pos.x+=o.x;c.pos.z+=o.z;const l=Math.hypot(o.x,o.z)||1,nx=o.x/l,nz=o.z/l,vn=c.vx*nx+c.vz*nz;
      if(vn<0){const e=o.soft?1.1:1.3;c.vx-=e*vn*nx;c.vz-=e*vn*nz;if(-vn>imp){imp=-vn;ip=carSurf(c,px,pz,-nx,-nz);id=V3(nx,0,nz);isoft=!!o.soft}}}}
  clampW(c.pos);
  for(const o of V){if(o===c)continue;const dx=o.pos.x-c.pos.x,dz=o.pos.z-c.pos.z;if(dx*dx+dz*dz>48)continue;let done=0;
    {let a=null,b=null,d=9;for(const z1 of CZ){const a1=circ(c,z1);for(const z2 of CZ){const b1=circ(o,z2),d1=Math.hypot(a1[0]-b1[0],a1[1]-b1[1]);if(d1<d&&d1>.001){d=d1;a=a1;b=b1}}}
      if(a&&d<2.1){const ex=a[0]-b[0],ez=a[1]-b[1];const ov=2.1-d,nx=ex/d,nz=ez/d,vrn=(c.vx-o.vx)*nx+(c.vz-o.vz)*nz;
        if(!isDyn(o)&&-vrn>2.2&&o.type!=='burnt'){if(o.type==='traffic'&&o.hasDriver){o.fear=Math.min(1.2,o.fear+.5);if(o.hp<o.hpMax*.18)wreckify(o,false);else if(-vrn>4.5)wreckify(o,true)}else wreckify(o,false)}
        if(isDyn(o)){c.pos.x+=nx*ov*.5;c.pos.z+=nz*ov*.5;o.pos.x-=nx*ov*.5;o.pos.z-=nz*ov*.5;
          if(vrn<0){const j=-(1.35)*vrn/2;c.vx+=j*nx;c.vz+=j*nz;o.vx-=j*nx;o.vz-=j*nz}}
        else{c.pos.x+=nx*ov;c.pos.z+=nz*ov;if(vrn<0){c.vx-=1.3*vrn*nx;c.vz-=1.3*vrn*nz}}
        if(-vrn>4&&c.hitCd<=0&&o.hitCd<=0){const mid=V3((a[0]+b[0])/2,.6,(a[1]+b[1])/2),n=V3(nx,0,nz);c.hitCd=o.hitCd=.3;
          sfxCrash(-vrn,camDist(c.pos));emit('spark',mid,6,4,2,.05,.35,9);if((c===player.car||o===player.car)&&-vrn>8)shake=Math.max(shake,Math.min(.45,-vrn*.02));
          const pc=carSurf(c,a[0],a[1],-nx,-nz),po=carSurf(o,b[0],b[1],nx,nz);damageCar(c,(-vrn-3)*3.4,pc,n,true);damageCar(o,(-vrn-3)*3.4,po,n.clone().negate(),true);
          if(-vrn>24){shatterGlass(c);shatterGlass(o)}else if(-vrn>11){shatterGlass(c,mid,.4);shatterGlass(o,mid,.4)}else if(-vrn>7){glassHit(c,false,mid);glassHit(o,false,mid)}
          if(c===player.car&&-vrn>8)hurt((-vrn-8)*1.1,null,null);
          if(c.type==='player'&&(o.type==='wreck'||o.type==='traffic')&&-vrn>5)crime(1)}
        done=1}}}
  if(imp>4&&c.hitCd<=0){c.hitCd=.3;onImpact(c,imp,ip,id,isoft)}
  c.v=c.vx*Math.sin(c.h)+c.vz*Math.cos(c.h)}

/* ---------- traffic AI ---------- */
function trafficAI(c,dt){
  const d=c.dir,sign=d.x+d.z;let u=c.pos.x*d.x+c.pos.z*d.z;
  if(!c.pending){const uc=Math.ceil((u+5)/C)*C,sC=uc*sign,lat=d.x?c.pos.z:c.pos.x,lc=Math.round(lat/C)*C,acts=[];
    if(Math.abs(sC)<=N*C+1e-3){
      if(Math.abs(sC+sign*C)<=N*C+1e-3)acts.push('S','S');
      const r={x:-d.z,z:d.x},l={x:d.z,z:-d.x};
      for(const[nm,nd]of[['R',r],['L',l]]){const ns=nd.x+nd.z;if(Math.abs(lc+ns*C)<=N*C+1e-3)acts.push(nm)}}
    c.pending={uc,act:acts.length?pick(acts):'S'}}
  const p=c.pending,ex=p.act==='R'?p.uc-4.5:p.act==='L'?p.uc+4.5:p.uc+6;
  if(u>=ex){if(p.act!=='S'){const sh=ex-u;c.pos.x+=d.x*sh;c.pos.z+=d.z*sh;c.dir=p.act==='R'?{x:-d.z,z:d.x}:{x:d.z,z:-d.x}}c.pending=null}
  let front=999;const dd=c.dir;
  for(const o of V){if(o===c)continue;const dx=o.pos.x-c.pos.x,dz=o.pos.z-c.pos.z,f=dx*dd.x+dz*dd.z,l=Math.abs(dx*dd.z-dz*dd.x);
    if(f>0&&f<16&&l<2.5&&o.type!=='parked'&&o.type!=='locked')front=Math.min(front,f)}
  if(player.mode==='foot'){const dx=player.pos.x-c.pos.x,dz=player.pos.z-c.pos.z,f=dx*dd.x+dz*dd.z,l=Math.abs(dx*dd.z-dz*dd.x);if(f>0&&f<12&&l<2)front=Math.min(front,f)}
  const cr=c.cruise*(c.fear>.25?2.0:1);let tgt=cr;if(front<7)tgt=0;else if(front<15)tgt=4;
  if(c.wait>3.5)tgt=cr*.6;
  c.wait=(c.v<.5&&tgt===0)?c.wait+dt:0;if(c.wait>6)c.wait=0;
  c.v+=clamp(tgt-c.v,-30*dt,8*dt);
  c.pos.x+=dd.x*c.v*dt;c.pos.z+=dd.z*c.v*dt;c.vx=dd.x*c.v;c.vz=dd.z*c.v;
  c.h+=angDiff(c.h,Math.atan2(dd.x,dd.z))*(1-Math.exp(-dt*7))}

/* ---------- enter / exit / break window ---------- */
function ejectDriver(c){c.g.updateMatrixWorld(true);spawnDriver(c,c.g.localToWorld(c.seat.clone()),c.g.localToWorld(c.out.clone()))}
function startEnter(c){if(window.__enter&&window.__enter(c))return;
  if(c.rider&&!c.riderGone){c.riderGone=true;c.rider.g.visible=false;spawnCop(c)}
  c.runaway=false;c.g.updateMatrixWorld(true);const jack=c.type==='traffic'&&c.hasDriver;c.jacked=jack;c.hasDriver=false;c.type='locked';c.v=0;c.vx=c.vz=0;c.pending=null;
  player.mode='anim';player.anim={kind:'in',car:c,t:0,from:player.pos.clone(),fromRot:player.facing,opened:false,drv:false};syncWeapon();
  for(let i=NPC.length-1;i>=0;i--)if(NPC[i].state==='cop')removeNPC(NPC[i]);
  if(jack){crime(1);window.__claim('jack');toast('ماشین رو دزدیدی! پلیس میاد 🚨',4)}else if(c.police){crime(2)}}
function startExit(c){
  c.g.updateMatrixWorld(true);const h=player.hum.g,sp=Math.abs(c.v);const w=c.g.localToWorld(c.seat.clone());scene.add(h);h.position.set(w.x,w.y,w.z);h.rotation.set(0,c.h,0);
  c.doorT=1;
  if(sp>3){const o=c.g.localToWorld(c.out.clone());h.position.set(o.x,.08,o.z);player.facing=c.h+PI/2;h.rotation.set(0,player.facing,0);pose(player.hum,0,0,0);
    player.mode='foot';player.car=null;player.pos=h.position;c.type='wreck';c.wreckT=0;setTimeout(()=>{c.doorT=0},500);
    hurt((sp-3)*1.3,null,null);toast('از ماشین در حال حرکت پریدی!',2);syncWeapon();return}
  c.v=0;c.vx=c.vz=0;player.mode='anim';player.anim={kind:'out',car:c,t:0}}
function startBreak(c){player.mode='anim';player.anim={kind:'break',car:c,t:0,done:false};
  const dx=c.pos.x-player.pos.x,dz=c.pos.z-player.pos.z;player.facing=Math.atan2(dx,dz)}
function animUpdate(dt){
  if(!player.anim){player.mode='foot';return}
  const a=player.anim,c=a.car,hm=player.hum,h=hm.g;a.t+=dt;const t=a.t;
  if(a.kind==='break'){pose(hm,0,0,0);hm.armR.rotation.x=-1.2+Math.sin(Math.min(t,.5)/.5*PI)*-.9;h.rotation.y=player.facing;
    if(t>.28&&!a.done){a.done=true;shatterGlass(c);c.alarm=9;c.locked=false;sfxCrash(8,0);if(Math.random()<.7||NPC.some(n=>distP(n.hm.g.position)<30))crime(1);toast('آلارم ماشین فعال شد!',3)}
    if(t>.7){player.anim=null;startEnter(c)}return}
  c.g.updateMatrixWorld(true);const outW=c.g.localToWorld(c.out.clone()),seatW=c.g.localToWorld(c.seat.clone());
  if(a.kind==='in'){
    if(t<.8){const u=ease(t/.8);h.position.set(lerp(a.from.x,outW.x,u),.08,lerp(a.from.z,outW.z,u));
      player.facing=a.fromRot+angDiff(a.fromRot,c.h-PI/2)*u;pose(hm,t*11,.9,0)}
    else if(t<1.3){h.position.set(outW.x,.08,outW.z);player.facing=c.h-PI/2;pose(hm,0,0,0);
      if(!a.opened){a.opened=true;c.doorT=1;if(c.jacked&&!a.drv){a.drv=true;spawnDriver(c,seatW,outW)}}
      if(!c.model.nd)hm.armR.rotation.x=-1.3*ease((t-.8)/.3)}
    else if(t<2.1){const u=ease((t-1.3)/.8);h.position.set(lerp(outW.x,seatW.x,u),lerp(.08,seatW.y,u)+Math.sin(u*PI)*.25,lerp(outW.z,seatW.z,u));
      player.facing=(c.h-PI/2)+angDiff(c.h-PI/2,c.h)*u;pose(hm,0,0,u)}
    else{c.type='player';c.doorT=0;player.mode='car';player.car=c;c.g.add(h);h.position.copy(c.seat);h.rotation.set(0,0,0);player.facing=c.h;pose(hm,0,0,1);cam.idle=2;updateBars();syncWeapon()}
    if(t<2.1)h.rotation.y=player.facing;
  }else{
    if(t<.3){h.position.copy(seatW);pose(hm,0,0,1);h.rotation.y=c.h}
    else if(t<1.0){const u=ease((t-.3)/.7);h.position.set(lerp(seatW.x,outW.x,u),lerp(seatW.y,.08,u)+Math.sin(u*PI)*.25,lerp(seatW.z,outW.z,u));
      player.facing=c.h+angDiff(c.h,c.h+PI/2)*u;h.rotation.y=player.facing;pose(hm,0,0,1-u)}
    else{h.position.set(outW.x,.08,outW.z);player.facing=c.h+PI/2;h.rotation.set(0,player.facing,0);pose(hm,0,0,0);c.doorT=0;c.type='parked';
      player.mode='foot';player.car=null;player.anim=null;player.pos=h.position;updateBars();syncWeapon()}}}
function spawnDriver(c,from,out){
  const hm=randHuman();scene.add(hm.g);hm.g.position.copy(from);hm.g.rotation.y=c.h;
  const away=new THREE.Vector3().subVectors(out,c.g.position).setY(0).normalize();
  NPC.push({hm,state:'eject',from:from.clone(),to:out.clone().addScaledVector(away,.9),away,ph:0,t:0,spd:5.5,facing:c.h,armed:false,hostile:0,gun:null})}

/* ---------- combat ---------- */
const RC=new THREE.Raycaster();
function rs(o,d,c,r){const mx=c.x-o.x,my=c.y-o.y,mz=c.z-o.z,b=mx*d.x+my*d.y+mz*d.z;if(b<0)return -1;const c2=mx*mx+my*my+mz*mz-r*r,disc=b*b-c2;if(disc<0)return -1;return b-Math.sqrt(disc)}
function rayBox(o,d,b){let t0=0,t1=1e9;const ax=[['x',b.x0,b.x1],['y',0,b.h||60],['z',b.z0,b.z1]];for(const[a,lo,hi]of ax){const oo=o[a],dd=d[a];if(Math.abs(dd)<1e-8){if(oo<lo||oo>hi)return -1}else{let ta=(lo-oo)/dd,tb=(hi-oo)/dd;if(ta>tb){const q=ta;ta=tb;tb=q}t0=Math.max(t0,ta);t1=Math.min(t1,tb);if(t0>t1)return -1}}return t0}
function castRay(o,d,maxD,skipCar){
  let best={t:maxD,type:'none'};
  if(d.y<-1e-4){const t=-o.y/d.y;if(t>0&&t<best.t)best={t,type:'ground'}}
  for(const b of colliders){const bt=best.t;if(bt<1e8){const cx=Math.max(b.x0-o.x,0,o.x-b.x1),cz=Math.max(b.z0-o.z,0,o.z-b.z1);if(cx*cx+cz*cz>bt*bt)continue}const t=rayBox(o,d,b);if(t>=0&&t<best.t)best={t,type:'wall'}}
  for(const n of NPC){if(n.state==='dead'||n.state==='eject')continue;const p=n.hm.g.position;
    let t=rs(o,d,V3(p.x,p.y+1.42,p.z),.18);if(t>=0&&t<best.t)best={t,type:'npc',n,zone:'head'};
    for(const yy of[1.05,.75,.4]){t=rs(o,d,V3(p.x,p.y+yy,p.z),.26);if(t>=0&&t<best.t)best={t,type:'npc',n,zone:yy<.6?'leg':'body'}}}
  for(const a of AIR){if(a.state==='dead'||a.state==='parked'&&false)continue;const t=rs(o,d,V3(a.pos.x,a.pos.y+2,a.pos.z),a.type==='jet'?7:5);if(t>=0&&t<best.t&&a!==player.jet)best={t,type:'air',a}}
  for(const c of V){if(c===skipCar)continue;const cp=c.pos;
    if(c.rider&&!c.riderGone&&!c.dead){c.g.updateMatrixWorld(true);const rp=c.g.localToWorld(c.rider.g.position.clone());let t=rs(o,d,V3(rp.x,rp.y+1.42,rp.z),.2);if(t>=0&&t<best.t)best={t,type:'rider',c,zone:'head'};
      for(const yy of[1.0,.6]){t=rs(o,d,V3(rp.x,rp.y+yy,rp.z),.3);if(t>=0&&t<best.t)best={t,type:'rider',c,zone:'body'}}}
    if(rs(o,d,V3(cp.x,.8,cp.z),3.4)<0)continue;
    RC.set(o,d);RC.far=best.t;const hits=RC.intersectObjects(c.hitMeshes,false);
    if(hits.length&&hits[0].distance<best.t){const h=hits[0],nm=h.face?h.face.normal.clone().transformDirection(h.object.matrixWorld):V3(0,1,0);if(nm.dot(d)>0)nm.negate();best={t:h.distance,type:'car',c,mesh:h.object,nrm:nm,point:h.point.clone()}}}
  if(!best.point)best.point=o.clone().addScaledVector(d,best.t);return best}
function applyHit(hit,dir,dmg,by){
  const pt=hit.point;
  if(hit.type==='npc'){damageNPC(hit.n,dmg*(hit.zone==='head'?3:hit.zone==='leg'?.7:1),pt,dir,by)}
  else if(hit.type==='car'){const c=hit.c;c.g.updateMatrixWorld(true);const lp=c.g.worldToLocal(pt.clone()),ln=c.g.worldToLocal(pt.clone().add(hit.nrm)).sub(lp),gl=c.glass.indexOf(hit.mesh)>=0;
    if(!(gl&&(c.shattered||!hit.mesh.visible)))addDecal(c,lp,ln,gl?1:0,gl?.17:.055);emit('spark',pt,4,2.5,1.5,.035,.25,9);tone(.18*att(camDist(pt)),.06,2400,1200,'square');
    damageCar(c,dmg*.06,null,dir,false,pt);if(gl){glassHit(c,false,pt,hit.mesh);if(by&&window.__glass)window.__glass(c)}
    if(by){if(c.type==='police'||c.type==='cooldown')crime(2);else if(c.type==='traffic')crime(1)}
    if(c.type==='traffic'&&c.hasDriver){c.fear=Math.min(1.2,c.fear+.3);if(c.armedDriver)c.hostile=30;
      const lp2=c.g.worldToLocal(pt.clone());if(gl&&lp2.x>.1&&lp2.y>.75){c.dShots++;c.fear=1.2;if(c.dShots>=2)abandonCar(c)}}}
  else if(hit.type==='rider'){const c=hit.c;c.riderHp=(c.riderHp===undefined?60:c.riderHp)-dmg*(hit.zone==='head'?3:1);emit('blood',pt,7,3.5,1.5,.05,.6,9);sfxHit(camDist(pt));if(by)crime(2);if(c.riderHp<=0)riderFall(c,dir)}
  else if(hit.type==='air'){damageAir(hit.a,dmg*1.2,pt);if(by){if(inBase(hit.a.pos.x,hit.a.pos.z))crimeMil(5)}}
  else if(hit.type==='wall'){emit('spark',pt,4,2.5,1.5,.035,.2,9);emit('dust',pt,2,.8,.8,.3,.6,0)}
  else if(hit.type==='ground'){emit('dust',pt,3,1.2,1,.25,.5,0)}}
function syncWeapon(){const w=player.weapon,ok=player.mode==='foot'||player.mode==='car',car=player.mode==='car';
  player.gun.guns.forEach((g,i)=>g.visible=(w===i&&ok));fpGuns.forEach((g,i)=>g.visible=(w===i&&ok&&cam.fp));
  $('ammo').textContent=w<0?'':WEAPONS[w].name+' '+player.ammo[w]+'/'+WEAPONS[w].mag;
  const fb=$('bFire');fb.style.display=(w>=0&&ok)?'flex':'none';fb.style.right=car?'auto':'30px';fb.style.left=car?'190px':'auto';fb.style.bottom=car?'40px':'34px';fb.style.width=fb.style.height=car?'84px':'104px';
  $('xhair').style.display=(w>=0&&ok)?'block':'none'}
function fire(){
  const wi=player.weapon,W=WEAPONS[wi];player.cd=W.rate;if(!CH.ammo)player.ammo[wi]--;player.kick=W.kick;
  camera.updateMatrixWorld(true);const dir=camera.getWorldDirection(V3(0,0,0)),o=camera.position.clone();
  const inCar=player.mode==='car'&&player.car;
  if(!cam.fp){const tp=(inCar?player.car.pos:player.pos).clone();tp.y+=1.2;const t=Math.max(0,tp.sub(o).dot(dir));o.addScaledVector(dir,t+.3)}
  const sp=W.spread+(player.speed>0?.01:0);dir.x+=(Math.random()-.5)*sp*2;dir.y+=(Math.random()-.5)*sp*2;dir.z+=(Math.random()-.5)*sp*2;dir.normalize();
  const hit=castRay(o,dir,160,inCar?player.car:null);let mz;
  if(cam.fp){fpG.updateMatrixWorld(true);mz=fpGuns[wi].localToWorld(MUZ[wi].clone())}else if(inCar){const c=player.car;c.g.updateMatrixWorld(true);mz=c.g.localToWorld(V3(c.out.x-.55,1.0,c.seat.z+.35))}else{player.hum.g.updateMatrixWorld(true);mz=player.gun.guns[wi].localToWorld(MUZ[wi].clone())}
  if(hit.t<1.2){mz.copy(o)}
  const rm=window.__shot&&window.__shot(o,dir,hit.t,mz,hit.point,W.dmg,wi);tracer(mz,rm||hit.point);flash(mz);sfxShot(0,wi);if(!rm)applyHit(hit,dir,W.dmg,true);if(CH.expl)explodeAt(hit.point);if(inBase(player.pos.x,player.pos.z))crimeMil(5);
  for(const n of NPC)if(n.state==='walk'&&distP(n.hm.g.position)<22){n.state='flee';n.t=0;n.spd=5.4;n.facing=Math.atan2(n.hm.g.position.x-player.pos.x,n.hm.g.position.z-player.pos.z)}else if(n.armed&&n.state==='walk'&&distP(n.hm.g.position)<45){n.state='armed';n.hostile=20}
  if(player.ammo[wi]<=0){player.reload=1.3;toast('بارگذاری…',1.2)}
  syncWeapon()}
function enemyShoot(from,kind,am){
  if(player.mode==='jet'&&player.jet){const j=player.jet,tg=j.pos.clone(),d=from.distanceTo(tg);flash(from);sfxShot(camDist(from),0);const p=clamp(.4-d*.0014,.05,.3)*(am||1);
    if(Math.random()<p){tracer(from,tg,0xffc080);damageAir(j,4+Math.random()*3,tg)}else tracer(from,tg.clone().add(V3(rnd(-9,9),rnd(-9,9),rnd(-9,9))),0xffc080);return}
  const car=player.mode==='car'?player.car:null,tgt=car?V3(car.pos.x,.85,car.pos.z):V3(player.pos.x,1.1,player.pos.z),d=from.distanceTo(tgt);
  const sp=car?Math.abs(car.v):player.speed,p=clamp(.5-d*.008-sp*.004,.06,.42)*(am||1),dir=tgt.clone().sub(from).normalize();flash(from);sfxShot(camDist(from),0);
  if(Math.random()<p){
    if(car){const hit=castRay(from,dir,d+3,null);const pt=hit.type==='car'&&hit.c===car?hit.point:tgt.clone().addScaledVector(dir,-1.5);tracer(from,pt,0xffc080);
      if(hit.type==='car'&&hit.c===car){car.g.updateMatrixWorld(true);const lp=car.g.worldToLocal(pt.clone()),ln=car.g.worldToLocal(pt.clone().add(hit.nrm)).sub(lp),gl=car.glass.indexOf(hit.mesh)>=0;
        if(!(gl&&car.shattered))addDecal(car,lp,ln,gl?1:0,gl?.17:.055);emit('spark',pt,4,2.5,1.5,.035,.25,9);if(gl)glassHit(car)}
      damageCar(car,(2+Math.random()*2.2)*1.2,null,dir);sfxHit(0);if(Math.random()<.18)hurt(3,null,null)}
    else{tracer(from,tgt,0xffc080);hurt(8+Math.random()*6,tgt,dir)}
  }else{const miss=tgt.clone().add(V3((Math.random()-.5)*5,(Math.random()-.5)*1.5-.8,(Math.random()-.5)*5)),md=miss.clone().sub(from).normalize(),h2=castRay(from,md,d+25,null);tracer(from,h2.point,0xffc080);applyHit(h2,md,0,false)}}

function resumeTraffic(c){c.wasTraffic=false;const sx=Math.sin(c.h),sz=Math.cos(c.h);let dx=0,dz=0;if(Math.abs(sx)>Math.abs(sz))dx=Math.sign(sx);else dz=Math.sign(sz);
  const ex=Math.abs(c.pos.x-Math.round(c.pos.x/C)*C),ez=Math.abs(c.pos.z-Math.round(c.pos.z/C)*C);
  if(dx){const k=Math.round(c.pos.z/C),lat=k*C+dx*LANE;if(Math.abs(c.pos.z-k*C)>9.5){abandonCar(c);return}c.pos.z=lat}else{const k=Math.round(c.pos.x/C),lat=k*C-dz*LANE;if(Math.abs(c.pos.x-k*C)>9.5){abandonCar(c);return}c.pos.x=lat}
  c.dir={x:dx,z:dz};c.h=Math.atan2(dx,dz);c.pending=null;c.type='traffic';c.vx=c.vz=0;c.v=0;c.fear=1.2}
function abandonCar(c){if(!c.hasDriver)return;c.hasDriver=false;c.armedDriver=false;ejectDriver(c);c.type='wreck';c.wreckT=0}
/* ---------- police AI ---------- */
function lineClear(a,b){const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1,dir=V3(dx/d,0,dz/d),o=V3(a.x,1,a.z);for(const bb of colliders){const cx=Math.max(bb.x0-a.x,0,a.x-bb.x1),cz=Math.max(bb.z0-a.z,0,a.z-bb.z1);if(cx*cx+cz*cz>d*d)continue;const t=rayBox(o,dir,bb);if(t>=0&&t<d)return false}return true}
function whisk(c,len){const out=[];for(const a of[.6,0,-.6]){const h=c.h+a,d=V3(Math.sin(h),0,Math.cos(h)),o=V3(c.pos.x+d.x*1.5,.9,c.pos.z+d.z*1.5);let m=len;
    for(const b of colliders){const cx=Math.max(b.x0-o.x,0,o.x-b.x1),cz=Math.max(b.z0-o.z,0,o.z-b.z1);if(cx*cx+cz*cz>len*len)continue;const t=rayBox(o,d,b);if(t>=0&&t<m)m=t}out.push(m)}return out}
function pursuitAim(c,tp){
  const dx=tp.x-c.pos.x,dz=tp.z-c.pos.z,dist=Math.hypot(dx,dz);
  if(dist<40&&lineClear(c.pos,tp))return{x:tp.x,z:tp.z,direct:true,dist};
  const ci=clamp(Math.round(c.pos.x/C),-N,N),cj=clamp(Math.round(c.pos.z/C),-N,N),ex=c.pos.x-ci*C,ez=c.pos.z-cj*C;
  const gi=clamp(Math.round(tp.x/C),-N,N),gj=clamp(Math.round(tp.z/C),-N,N),L=30;
  if(Math.abs(ex)>12&&Math.abs(ez)>12){/* off the road network: get back to the nearest road */
    if(Math.abs(ex)<Math.abs(ez))return{x:ci*C,z:c.pos.z+Math.sign(-ez||1)*4,dist};return{x:c.pos.x+Math.sign(-ex||1)*4,z:cj*C,dist}}
  if(Math.abs(ex)<12&&Math.abs(ez)<12){/* at an intersection: pick the leg toward the goal */
    const di=gi-ci,dj=gj-cj;if(di===0&&dj===0)return{x:tp.x,z:tp.z,dist};
    if(di!==0&&(Math.abs(di)>=Math.abs(dj)||dj===0))return{x:ci*C+Math.sign(di)*60,z:cj*C,dist};
    return{x:ci*C,z:cj*C+Math.sign(dj)*60,dist}}
  if(Math.abs(ex)<=Math.abs(ez)){/* on a north-south road */
    const dirz=gj!==cj?Math.sign(tp.z-c.pos.z)||1:(gi===ci?Math.sign(dz)||1:Math.sign(-ez)||1);return{x:ci*C,z:c.pos.z+dirz*L,dist}}
  const dirx=gi!==ci?Math.sign(tp.x-c.pos.x)||1:(gj===cj?Math.sign(dx)||1:Math.sign(-ex)||1);return{x:c.pos.x+dirx*L,z:cj*C,dist}}
function policeAI(c,dt){
  const away=c.type==='cooldown',tp=curPos();
  const dxp=tp.x-c.pos.x,dzp=tp.z-c.pos.z,dist=Math.hypot(dxp,dzp);
  let aim=away?{x:c.pos.x-dxp,z:c.pos.z-dzp,dist}:pursuitAim(c,tp);
  let want=Math.atan2(aim.x-c.pos.x,aim.z-c.pos.z);
  const diff=angDiff(c.h,want);let th,st;
  if(c.rev>0){c.rev-=dt;th=-.8;st=c.revSt}
  else{st=clamp(-diff*2.4,-1,1);th=Math.abs(diff)<1.0?1:.5;
    const wk=whisk(c,16),front=Math.min(wk[0],wk[1],wk[2]);
    if(front<16&&!(aim.direct&&dist<12)){const side=wk[0]>wk[2]?1:-1;/* steer toward the clearer side */st=clamp(st*(front/16)+(-side)*(1-front/16)*1.2,-1,1);if(wk[1]<8)th=Math.min(th,.35);if(wk[1]<4)th=0}
    if(!away&&player.mode==='foot'&&dist<9){th=0;c.vx*=.9;c.vz*=.9}
    if(Math.abs(c.v)<1.5&&dist>8&&th>0){c.stuck+=dt;if(c.stuck>.9){c.rev=1.1;c.revSt=Math.random()<.5?1:-1;c.stuck=0}}else c.stuck=0}
  drive(c,dt,th,st,false);
  if(!away&&state==='play'){
    c.shootT=(c.shootT===undefined?rnd(.5,1.5):c.shootT)-dt;
    if(wanted>=1&&dist<60&&dist>6&&c.shootT<=0){c.shootT=rnd(.7,1.3)/((.75+wanted*.35)*POL().fire);const m=c.g.localToWorld(V3(.9,1.1,.8));enemyShoot(m,0,POL().shoot)}
    if(player.mode==='foot'&&dist<26&&!c.cop){c.cop=true;spawnCop(c)}
    if(player.mode==='car'&&bustHold>1.2&&dist<14&&!c.cop){c.cop=true;spawnCop(c)}}
  if(away&&dist>130)removeV(c)}
function spawnCop(c){const hm=makeHuman('police');const sp=c.g.localToWorld(c.out.clone());hm.g.position.set(sp.x,.08,sp.z);scene.add(hm.g);
  const gun=attachGun(hm);gun.guns[0].visible=true;NPC.push({hm,state:'cop',ph:0,t:0,spd:5.6,facing:0,car:c,armed:true,gun,hostile:0,shootT:rnd(.5,1.2)})}
function polVmax(c){const P=POL(),id=c.model.id;let vm=P.vmax[wanted]||32;if(id==='apc')vm=Math.min(vm,36);else if(id==='jeep')vm=Math.min(vm,48);else if(id==='bike'||id==='charger'||id==='polsuv'||id==='border')vm*=1.04;return vm}
function policeSetup(c){const P=POL(),id=c.model.id;let hp=carHP(c.model);c.type='police';c.hpMax=hp;c.hp=hp;c.maxV=polVmax(c);c.shootT=rnd(.4,1.2)}
function polModel(){const w=wanted;if(w<=3)return 0;const pool=[['gto',1],['charger',4],['polsuv',3],['border',1],['bike',3]];if(w>=5)pool.push(['apc',3],['jeep',3]);let t=pool.reduce((s,x)=>s+x[1],0),r=Math.random()*t;for(const x of pool){r-=x[1];if(r<=0)return MI[x[0]]}return 0}
function spawnPolice(near){
  if(MM.on)return;
  const pp=curPos(),s=laneNear(pp.x,pp.z,near?65:90,near?110:150);if(!s)return;
  const mi=polModel(),c=makeCar(mi,mi===0?0xf2f2f2:null,true);place(c,s.x,s.z,s.h);c.v=0;policeSetup(c);return c}
function relocatePolice(c){const pp=player.mode==='car'&&player.car?player.car.pos:player.pos,s=laneNear(pp.x,pp.z,80,130);if(!s)return;place(c,s.x,s.z,s.h);c.v=c.vx=c.vz=0}

/* ---------- pedestrians update ---------- */
function npcUpdate(dt){
  for(let i=NPC.length-1;i>=0;i--){const n=NPC[i],g=n.hm.g;n.t+=dt;
    if(n.state==='walk'&&n.net){n.ph+=dt*n.netSpd*3.6;pose(n.hm,n.ph,n.netSpd?.8:0,0);g.rotation.y=n.facing}
    else if(n.state==='walk'){const tp=MM.on?(n.mt||(n.mt=mmWalkPt(g.position))):nodePos(n.target),dx=tp.x-g.position.x,dz=tp.z-g.position.z,d=Math.hypot(dx,dz);
      if(d<.4){if(MM.on)n.mt=null;else{n.prev=n.node;n.node=n.target;n.target=nextNode(n.node,n.prev)}}
      else{g.position.x+=dx/d*n.spd*dt;g.position.z+=dz/d*n.spd*dt;n.facing+=angDiff(n.facing,Math.atan2(dx,dz))*Math.min(1,dt*8);if(MM.on){const o={x:0,z:0,hit:0};pushOut(g.position.x,g.position.z,.45,o);if(o.hit){g.position.x+=o.x;g.position.z+=o.z;n.mt=null}g.position.y=mmGY(g.position.x,g.position.z,g.position.y,.6)+.08}}
      n.ph+=dt*n.spd*3.6;pose(n.hm,n.ph,.8,0);g.rotation.y=n.facing}
    else if(n.state==='eject'){const u=ease(n.t/.7);g.position.set(lerp(n.from.x,n.to.x,u),lerp(n.from.y,.08,u),lerp(n.from.z,n.to.z,u));pose(n.hm,0,0,1-u);
      if(n.t>=.7){n.state='flee';n.t=0;n.facing=Math.atan2(n.away.x,n.away.z)}}
    else if(n.state==='flee'){g.position.x+=Math.sin(n.facing)*n.spd*dt;g.position.z+=Math.cos(n.facing)*n.spd*dt;if(MM.on)g.position.y=mmGY(g.position.x,g.position.z,g.position.y,.6)+.08;n.ph+=dt*17;pose(n.hm,n.ph,1.1,0);g.rotation.y=n.facing;
      const o={x:0,z:0,hit:0};pushOut(g.position.x,g.position.z,.4,o);if(o.hit){g.position.x+=o.x;g.position.z+=o.z;n.facing+=1.2}
      if(n.t>7){removeNPC(n);addNPC(true);continue}}
    else if(n.state==='armed'){const dx=player.pos.x-g.position.x,dz=player.pos.z-g.position.z,d=Math.hypot(dx,dz);n.hostile-=dt;
      n.facing+=angDiff(n.facing,Math.atan2(dx,dz))*Math.min(1,dt*8);g.rotation.y=n.facing;pose(n.hm,0,0,0);n.hm.armR.rotation.x=-PI/2;if(n.gun)n.gun.guns[0].visible=true;
      n.shootT-=dt;if(n.shootT<=0&&d<40&&state==='play'){n.shootT=rnd(.9,1.7);g.updateMatrixWorld(true);enemyShoot(n.gun.guns[0].localToWorld(MUZ[0].clone()),0)}
      if(n.hostile<=0||d>70){n.state='flee';n.t=0;n.spd=5}}
    else if(n.state==='cop'){if(state!=='play'||wanted<=0||(player.mode==='car'&&player.car&&Math.abs(player.car.v)>7)||player.mode==='anim'){removeNPC(n);continue}
      const tp=player.mode==='car'&&player.car?player.car.pos:player.pos,dx=tp.x-g.position.x,dz=tp.z-g.position.z,d=Math.hypot(dx,dz);
      if(d>.01&&d>(player.mode==='car'?2.3:1.2)){n.facing+=angDiff(n.facing,Math.atan2(dx,dz))*Math.min(1,dt*10);g.position.x+=Math.sin(n.facing)*n.spd*dt;g.position.z+=Math.cos(n.facing)*n.spd*dt;n.ph+=dt*17;pose(n.hm,n.ph,1.1,0)}
      g.rotation.y=n.facing;const o={x:0,z:0,hit:0};pushOut(g.position.x,g.position.z,.4,o);g.position.x+=o.x;g.position.z+=o.z;
      if(wanted>=2&&d<26&&d>5){n.shootT-=dt;n.hm.armR.rotation.x=-PI/2;if(n.shootT<=0){n.shootT=rnd(1,1.8);g.updateMatrixWorld(true);enemyShoot(n.gun.guns[0].localToWorld(MUZ[0].clone()),0)}}
      if(d<(player.mode==='car'?2.4:1.3)&&wanted>0)bust()}
    else if(n.state==='soldier'){soldierUpdate(n,dt)}
    else if(n.state==='dead'){const hm=n.hm;if(hm.fallDir===undefined){hm.fy=g.rotation.y;hm.fallDir=(Math.sin(hm.fy)*Math.sin(n.facing)+Math.cos(hm.fy)*Math.cos(n.facing))>0?1:-1}
      g.rotation.set(0,hm.fy,0);hm.deadU=Math.min(1,n.t/.8);g.position.y=.08+(MM.on?Math.min(mmGY(g.position.x,g.position.z,g.position.y,.8),mmGY(g.position.x+Math.sin(n.facing)*.9,g.position.z+Math.cos(n.facing)*.9,g.position.y,.8),mmGY(g.position.x-Math.sin(n.facing)*.9,g.position.z-Math.cos(n.facing)*.9,g.position.y,.8)):0);const pk=Math.max(0,1-n.t/.7)*2.2;g.position.x+=Math.sin(n.facing)*pk*dt;g.position.z+=Math.cos(n.facing)*pk*dt;if(n.t>14){removeNPC(n);if(n.sold)soldierRespawn.push(40);else addNPC(true);continue}}
    if((n.state==='walk'||n.state==='flee'||n.state==='armed'||n.state==='soldier')){
      for(const c of V){if(!isDyn(c)&&c.type!=='traffic')continue;const sp=Math.hypot(c.vx,c.vz);if(sp<3.5)continue;const dx=g.position.x-c.pos.x,dz=g.position.z-c.pos.z;if(dx*dx+dz*dz>14)continue;
        const f=dx*Math.sin(c.h)+dz*Math.cos(c.h),l=dx*Math.cos(c.h)-dz*Math.sin(c.h);
        if(Math.abs(f)<2.8&&Math.abs(l)<1.5){const dir=V3(c.vx/sp,0,c.vz/sp);g.position.x+=dir.x*1.2;g.position.z+=dir.z*1.2;n.hm.hp=0;killNPC(n,dir,c.type!=='player');if(c.type==='player'){crime(hitCount>=3?2:1);if(hitCount>=6)crime(3);c.vx*=.97;c.vz*=.97}sfxHit(camDist(g.position));break}}}
  }}

/* ---------- input ---------- */
const joy={x:0,y:0},keys={};let joyId=null,lookId=null,lx=0,ly=0,jox=0,joy0=0,gas=0,brk=0,hand=0,horn=0,actReq=false,fireHeld=false,jumpReq=false,runHeld=false,jumpHeld=false;function jumpHeldAny(){return jumpHeld}
const jb=$('jb'),jk=$('jk');
addEventListener('pointerdown',e=>{auResume();if(e.target.closest&&(e.target.closest('.btn')||e.target.closest('#garage,#settings,#cheat')))return;
  if(e.clientX<innerWidth*.45&&joyId===null){joyId=e.pointerId;jox=e.clientX;joy0=e.clientY;jb.style.left=(jox-60)+'px';jb.style.top=(joy0-60)+'px';jb.style.bottom='auto';jb.classList.add('act')}
  else if(lookId===null){lookId=e.pointerId;lx=e.clientX;ly=e.clientY}});
addEventListener('pointermove',e=>{
  if(e.pointerId===joyId){let dx=e.clientX-jox,dy=e.clientY-joy0;const l=Math.hypot(dx,dy),m=50;if(l>m){dx*=m/l;dy*=m/l}joy.x=dx/m;joy.y=-dy/m;jk.style.transform='translate('+dx+'px,'+dy+'px)'}
  else if(e.pointerId===lookId){const k=cam.fp||player.weapon>=0?.0045:.0065;cam.yaw-=(e.clientX-lx)*k;cam.pitch=clamp(cam.pitch-(e.clientY-ly)*.004,-1.3,1.3);lx=e.clientX;ly=e.clientY;cam.idle=0}});
const pup=e=>{if(e.pointerId===joyId){joyId=null;joy.x=joy.y=0;jk.style.transform='';jb.classList.remove('act')}if(e.pointerId===lookId)lookId=null};
addEventListener('pointerup',pup);addEventListener('pointercancel',pup);
function bind(id,dn,upf){const el=$(id);el.addEventListener('pointerdown',e=>{e.stopPropagation();auResume();dn()});const u=()=>upf&&upf();el.addEventListener('pointerup',u);el.addEventListener('pointercancel',u);el.addEventListener('pointerleave',u)}
const ZOOMS=[1,.65,.3,1.5,2.1];let zi=0;
bind('bAct',()=>{actReq=true});bind('bJump',()=>{jumpReq=true;jumpHeld=true},()=>{jumpHeld=false});bind('bRun',()=>{runHeld=true},()=>{runHeld=false});
bind('bView',()=>{cam.fp=!cam.fp;syncWeapon()});
bind('bZoom',()=>{zi=(zi+1)%ZOOMS.length;cam.zoom=ZOOMS[zi];toast('زوم: '+['عادی','نزدیک','خیلی نزدیک','دور','خیلی دور'][zi],1)});
bind('bGun',()=>{if(player.mode!=='foot'&&player.mode!=='car')return;player.weapon=player.weapon===-1?0:player.weapon===0?1:-1;player.reload=0;syncWeapon();if(player.weapon>=0)toast(WEAPONS[player.weapon].name,1)});
bind('bFire',()=>{fireHeld=true},()=>{fireHeld=false});
bind('bGas',()=>{gas=1},()=>{gas=0});bind('bBrk',()=>{brk=1},()=>{brk=0});bind('bHand',()=>{hand=1},()=>{hand=0});bind('bHorn',()=>{horn=1},()=>{horn=0});bind('bNos',()=>{NOS.on=1},()=>{NOS.on=0});bind('bSport',()=>{NOS.sport=NOS.sport?0:1;$('bSport').classList.toggle('on',!!NOS.sport)},null);
addEventListener('keydown',e=>{auResume();keys[e.code]=1;if(e.code==='KeyE'||e.code==='Enter')actReq=true;if(e.code==='Space'&&player.mode==='foot')jumpReq=true;if(e.code==='KeyV'){cam.fp=!cam.fp;syncWeapon()}if(e.code==='KeyQ'){$('bGun').dispatchEvent(new Event('pointerdown'))}if(e.code==='KeyF')fireHeld=true;if(e.code==='KeyH')horn=1});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code==='KeyF')fireHeld=false;if(e.code==='KeyH')horn=0});
addEventListener('contextmenu',e=>e.preventDefault());
function input(){let x=joy.x,y=joy.y;if(keys.KeyA||keys.ArrowLeft)x-=1;if(keys.KeyD||keys.ArrowRight)x+=1;if(keys.KeyW||keys.ArrowUp)y+=1;if(keys.KeyS||keys.ArrowDown)y-=1;return{x:clamp(x,-1,1),y:clamp(y,-1,1)}}

/* ---------- garage / tuning ---------- */
let menuOpen=false;const PAINTS=[0xc0392b,0xe8e8e8,0x1f1f24,0x2563c9,0xe6b800,0x2e8b4a,0xe07020,0x7d3aa8,0xff5fa2,0x14a0a0,0xff0000,0x8b0000,0xb71c1c,0xff6f61,0xffa500,0xffd700,0xf5e050,0xc6ff00,0x7cfc00,0x00c853,0x006400,0x556b2f,0x00ffd5,0x00bcd4,0x00e5ff,0x03a9f4,0x1e88e5,0x0d47a1,0x001f5b,0x3f51b5,0x673ab7,0x9c27b0,0xe040fb,0xff1493,0xf48fb1,0x795548,0x4e342e,0xd7ccc8,0xbdbdbd,0x757575,0x424242,0x000000,0xf5f5f5,0xc0a060,0x708090,0x2f4f4f,0xff3d00,0x39ff14];
const hexs=h=>'#'+h.toString(16).padStart(6,'0');
const UPG={turbo:{n:'ترموشارژر (سرعت و شتاب)',p:[900,1800,3000]},tire:{n:'لاستیک اسپرت (چسبندگی)',p:[500,1000,1800]},nos:{n:'مخزن نیترو (قوی‌تر و طولانی‌تر)',p:[600,1200,2200]}};
/* NEONS/UP0 moved to before SAVE_KEY (used at boot when a saved car has upgrades) */
function applyUp(c,up){c.up=Object.assign({},UP0,up||{});const U=c.up;U.armor=0;U.spoiler=0;U.skirt=0;U.neon=-1;c.accM=1+.12*U.turbo;c.grip=1+.1*U.tire;if(!c.hpBase)c.hpBase=c.hpMax;
  const nm=c.hpBase*(1+.25*U.armor),r=c.hp/c.hpMax;c.hpMax=nm;c.hp=Math.min(nm,r*nm);setEng(c,c.eng||0)}
function buildKit(c){if(c.kit){c.g.remove(c.kit);c.kit.traverse(o=>{if(o.geometry)o.geometry.dispose()});c.kit=null}
  const U=c.up;if(!U||!(U.spoiler||U.skirt||U.neon>=0))return;
  const px=c.g.position.clone(),pr=c.g.rotation.clone();c.g.position.set(0,0,0);c.g.rotation.set(0,0,0);c.g.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(c.g);c.g.position.copy(px);c.g.rotation.copy(pr);c.g.updateMatrixWorld(true);
  const M=wz(c.model),g=new THREE.Group(),hw=(bb.max.x-bb.min.x)/2,zr=bb.min.z,zf=bb.max.z,top=bb.max.y,cb=mat(0x101216),zc=(M._zf+M._zr)/2,len=(M._zf-M._zr)*.9;
  if(U.spoiler){const w=hw*1.55,y=Math.max(top*.82,.95),z=zr+.3;bx(w,.05,.34,cb,0,y,z,g).rotation.x=.1;for(const sd of[-1,1]){bx(.05,.24,.06,cb,sd*w*.33,y-.13,z,g);bx(.04,.15,.34,cb,sd*w/2,y+.03,z,g)}}
  if(U.skirt){for(const sd of[-1,1])bx(.07,.13,len,cb,sd*(hw-.03),.27,zc,g);bx(hw*1.7,.035,.32,cb,0,.14,zf-.12,g);bx(hw*1.4,.05,.25,cb,0,.2,zr+.1,g)}
  if(U.neon>=0){const nm=new THREE.MeshBasicMaterial({color:NEONS[U.neon]});for(const sd of[-1,1])bx(.05,.03,len,nm,sd*(hw-.2),.1,zc,g);bx(hw*1.5,.03,.05,nm,0,.1,zf-.5,g);bx(hw*1.5,.03,.05,nm,0,.1,zr+.5,g)}
  c.g.add(g);c.kit=g}
function buyUp(c,k){if(window.__up&&window.__up(c,k))return;const U=Object.assign({},UP0,c.up||{});
  if(UPG[k]){const u=UPG[k],l=U[k];if(l>=u.p.length)return;if(!spend(u.p[l]))return;U[k]=l+1}
  applyUp(c,U)}
function buildGarage(c){const U=Object.assign({},UP0,c.up||{}),cost=Math.round(80+100*(1-c.hp/c.hpMax)*4),dmg=c.hp<c.hpMax-1||c.shattered||c.dents>0,el=[600,1200,2000];
  const lv=k=>{const u=UPG[k],l=U[k];return '<button data-a="up" data-k="'+k+'">'+u.n+' — '+(l>=u.p.length?'حداکثر ✓':'سطح '+(l+1)+' ($'+u.p[l]+')')+'</button>'};
  $('gbody').innerHTML='<div class="gt">'+c.model.name+(c.reg?' ★ ثبت‌شده':'')+'  —  $'+money+'</div>'+
   '<div class="gr">رنگ بدنه ($150)</div><div class="gs">'+PAINTS.map(h=>'<b data-a="paint" data-v="'+h+'" style="background:'+hexs(h)+(c.paintHex===h?';outline:3px solid #fff':'')+'"></b>').join('')+'</div>'+
   '<div class="gr">رنگ شیشه ($100)</div><div class="gs">'+TINTS.map((t,i)=>'<b data-a="tint" data-v="'+i+'" style="background:'+hexs(t.c)+(c.tint===i?';outline:3px solid #fff':'')+'"></b>').join('')+'</div>'+
   '<div class="gr">قطعات اسپرت</div>'+
   '<button data-a="eng">'+(c.eng>=3?'موتور در بالاترین سطحه ✓':'تقویت موتور سطح '+(c.eng+1)+' ($'+el[c.eng]+')')+'</button>'+lv('turbo')+lv('tire')+lv('nos')+
   '<button data-a="repair">'+(dmg?'تعمیر ($'+cost+')':'ماشین سالمه')+'</button>'+
   '<button data-a="reg">'+(window.__regLabel?window.__regLabel(c):'ثبت')+'</button>'+
   '<button data-a="close" class="gx">بستن</button>'}
function spend(x){if(money<x){toast('پول کافی نداری',2);return false}setMoney(-x);sfxCash();return true}
$('garage').addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(!t)return;const c=player.car,a=t.dataset.a,v=+t.dataset.v;if(a==='close'||!c){menuOpen=false;$('garage').style.display='none';return}
  if(window.__up&&window.__up(c,a,v)){}
  else if(a==='paint'&&c.paintHex!==v&&spend(150))setPaint(c,v);
  else if(a==='tint'&&c.tint!==v&&spend(100))applyTint(c,v);
  else if(a==='up')buyUp(c,t.dataset.k);
  else if(a==='repair'){if(c.hp<c.hpMax-1||c.shattered||c.dents>0){if(spend(Math.round(80+100*(1-c.hp/c.hpMax)*4)))repairCar(c)}}
  else if(a==='eng'){if(c.eng<3){const el=[600,1200,2000];if(spend(el[c.eng]))setEng(c,c.eng+1)}}
  else if(a==='reg'){window.__register&&window.__register(c)}
  if(c.reg)updateReg(c);buildGarage(c);updateBars()});
bind('bMsl',()=>{mslReq=true});bind('bLock',()=>toggleLock());addEventListener('keydown',e=>{if(e.code==='KeyL')toggleLock()});
bind('bGarage',()=>{const c=player.car;if(player.mode==='car'&&c&&Math.abs(c.v)<2&&!c.dead){menuOpen=true;buildGarage(c);$('garage').style.display='block'}});
addEventListener('pagehide',()=>saveGame());document.addEventListener&&document.addEventListener('visibilitychange',()=>{if(document.hidden)saveGame()});
setInterval(saveGame,5000);

/* ---------- interaction ---------- */
function interactTarget(){let best=null,bd=1e9;
  for(const a of AIR){if(a.state!=='parked')continue;const d=Math.hypot(a.pos.x-player.pos.x,a.pos.z-player.pos.z);if(d<(a.type==='heli'?13:11)&&d<bd){bd=d;best={kind:'air',a,label:a.type==='heli'?'سوار شو (هلیکوپتر)':'سوار شو (جنگنده)'}}}
  for(const c of V){if(c.type==='cooldown'||c.type==='burnt'||c.dead||c.noEnter)continue;const d=distP(c.pos);if(d<5&&d<bd){bd=d;best={kind:'car',c,label:c.locked?'شکستن شیشه':'سوار شو'}}}
  for(const s of shops){if(s.cool>0)continue;const d=distP(s);if(d<4.5&&d<bd){bd=d;best={kind:'shop',s,label:'دزدی از مغازه'}}}
  return best}
function robUpdate(dt){const r=player.rob;if(!r){$('prog').style.display='none';return}
  if(player.mode!=='foot'||distP(r.s)>6){player.rob=null;$('prog').style.display='none';return}
  r.t+=dt;$('prog').style.display='block';$('progf').style.width=(r.t/2.4*100)+'%';
  if(r.t>=2.4){window.__rob(r.s);r.s.cool=120;crime(2);alarmT=10;toast('پلیس میاد!',2);player.rob=null;$('prog').style.display='none'}}

/* ---------- player update ---------- */
function playerUpdate(dt){
  const i=input();
  if(time-player.hurtT>0&&player.hurtT>=0){}
  player.hurtT+=dt;if(player.hurtT>8&&player.hp<100&&state==='play'){player.hp=Math.min(100,player.hp+3*dt);updateBars()}
  if(player.mode==='foot'){
    const drawn=player.weapon>=0,f={x:Math.sin(cam.yaw),z:Math.cos(cam.yaw)},r={x:-Math.cos(cam.yaw),z:Math.sin(cam.yaw)};
    let mx=f.x*i.y+r.x*i.x,mz=f.z*i.y+r.z*i.x;const mag=Math.min(1,Math.hypot(mx,mz));
    if(mag>.12){const l=Math.hypot(mx,mz);mx/=l;mz/=l;const sp=((runHeld||keys.ShiftLeft||keys.ShiftRight)?8.4:(drawn?3.4:4.2))*mag*CH.spd;
      if(!drawn)player.facing+=angDiff(player.facing,Math.atan2(mx,mz))*Math.min(1,dt*12);
      player.pos.x+=mx*sp*dt;player.pos.z+=mz*sp*dt;player.speed=sp;player.ph+=dt*sp*1.9}else player.speed=0;
    if(drawn)player.facing+=angDiff(player.facing,cam.yaw)*Math.min(1,dt*14);
    const o={x:0,z:0,hit:0};if(!CH.noclip)pushOut(player.pos.x,player.pos.z,.4,o,player.pos.y>.5?player.pos.y:undefined);player.pos.x+=o.x;player.pos.z+=o.z;
    if(!CH.noclip)for(const c of V){const dx=player.pos.x-c.pos.x,dz=player.pos.z-c.pos.z;if(dx*dx+dz*dz>32)continue;
      for(const z of CZ){const[cx,cz]=circ(c,z),ex=player.pos.x-cx,ez=player.pos.z-cz,d=Math.hypot(ex,ez);if(d<1.4&&d>.001){player.pos.x+=ex/d*(1.4-d);player.pos.z+=ez/d*(1.4-d)}}
      const sp=Math.hypot(c.vx,c.vz);if(sp>3.5&&isDyn(c)&&Math.hypot(dx,dz)<2.6&&(player.carHitCd||0)<=0){player.carHitCd=.8;const nx=c.vx/sp,nz=c.vz/sp;player.pos.x+=nx*1.6;player.pos.z+=nz*1.6;hurt(Math.min(40,sp*1.5),V3(c.pos.x,1,c.pos.z),V3(nx,0,nz))}}
    player.carHitCd=(player.carHitCd||0)-dt;
    clampW(player.pos);let gnd=MM.on?mmGround(player.pos.x,player.pos.z,player.pos.y,.6):0;if(gnd<-500)gnd=player.pos.y-.08;
    if(CH.fly){camera.getWorldDirection(_d);const fy=_d.y,fl=Math.hypot(_d.x,_d.z)||1;let ff=i.y,fr=i.x;const sp2=14*CH.spd;player.pos.x+=(_d.x/fl*ff*Math.sqrt(1-fy*fy)+(-Math.cos(cam.yaw))*fr)*sp2*dt;player.pos.z+=(_d.z/fl*ff*Math.sqrt(1-fy*fy)+Math.sin(cam.yaw)*fr)*sp2*dt;player.pos.y=Math.max(.08+gnd,player.pos.y+(fy*ff*sp2+((jumpHeld||keys.Space)?10:0)-(runHeld?10:0))*dt);if(jumpReq)jumpReq=false;player.vy=0}
    else{if(jumpReq&&player.pos.y<=gnd+.085){player.vy=CH.jump?11:6.3}jumpReq=false;player.vy=(player.vy||0)-19*dt;player.pos.y+=player.vy*dt;if(player.pos.y<.08+gnd){player.pos.y=.08+gnd;player.vy=0}}
    const hm=player.hum;pose(hm,player.ph,clamp(player.speed/8,0,1)*(player.speed>0?1:0),0);hm.g.rotation.y=player.facing;
    if(player.pos.y>.2+gnd){hm.legL.rotation.x=-.8;hm.legR.rotation.x=.35;if(player.weapon<0){hm.armL.rotation.x=-2.5;hm.armR.rotation.x=-2.5}}
    player.kick=Math.max(0,player.kick-dt*2.2);
    if(drawn){camera.getWorldDirection(_d);const phi=Math.asin(clamp(_d.y,-.9,.9));hm.armR.rotation.x=-(PI/2+phi)+player.kick;hm.armL.rotation.x=-(PI/2+phi)+.2+player.kick*.6;hm.armL.rotation.z=-.4}else hm.armL.rotation.z=0;
    if(player.punch>0)player.punch-=dt;
    // weapons
    player.cd-=dt;
    if(drawn){const W=WEAPONS[player.weapon];
      if(player.reload>0){player.reload-=dt;if(player.reload<=0){window.__reload(player.weapon,W.mag)}}
      else if(fireHeld&&player.cd<=0&&player.ammo[player.weapon]>0&&state==='play'&&(W.auto||!player.fireLatch)){fire();player.fireLatch=true}
      if(!fireHeld)player.fireLatch=false}
    // interaction
    $('bJump').style.display=$('bRun').style.display='flex';
    const tg=interactTarget();$('bAct').style.display=tg&&!player.rob?'flex':'none';if(tg)$('bAct').textContent=tg.label;$('car-ui').style.display='none';
    if(actReq&&tg&&state==='play'&&!player.rob){if(tg.kind==='air')startAir(tg.a);else if(tg.kind==='car'){if(tg.c.locked&&!(window.__mine&&window.__mine(tg.c)))startBreak(tg.c);else startEnter(tg.c)}else{player.rob={s:tg.s,t:0};toast('در حال دزدی…',2)}}
    robUpdate(dt);
  }else if(player.mode==='car'){
    const c=player.car;const th=clamp(i.y*(Math.abs(i.y)>.2?1:0)+gas-brk,-1,1),st=Math.abs(i.x)>.08?i.x:0,hb=hand||keys.Space;
    if(c.dead)c.vx=c.vz=0;else drive(c,dt,th,st,hb);
    if(CH.flyCar){c.pos.y=Math.max(MM.on?-1e4:0,c.pos.y+(((jumpHeld||keys.Space||flyUp)?1:0)*14-((runHeld||flyDown)?14:0))*dt);jumpReq=false}else if(!MM.on&&c.pos.y>0)c.pos.y=Math.max(0,c.pos.y-18*dt);
    $('bJump').style.display=$('bRun').style.display=CH.flyCar?'flex':'none';
    c.roll=lerp(c.roll,clamp(st*c.v/c.maxV*.07,-.07,.07),Math.min(1,dt*5));
    $('bMsl').style.display='none';$('fhud').style.display='none';$('bHand').style.display=$('bHorn').style.display=$('bNos').style.display=$('bSport').style.display='flex';
    $('bAct').style.display='flex';$('bAct').textContent='پیاده شو';$('bGarage').style.display=(Math.abs(c.v)<2&&!c.dead)?'flex':'none';$('car-ui').style.display='flex';$('spd').textContent=Math.round(Math.abs(c.v)*3.6);
    {const hm=player.hum,dr=player.weapon>=0;if(dr){camera.getWorldDirection(_d);const phi=Math.asin(clamp(_d.y,-.9,.9));hm.armR.rotation.x=-(PI/2+phi)+player.kick;hm.armL.rotation.x=-1.1}else{hm.armR.rotation.x=-1.1;hm.armL.rotation.x=-1.1}
      player.kick=Math.max(0,player.kick-dt*2.2);player.cd-=dt;
      if(dr){const W=WEAPONS[player.weapon];if(player.reload>0){player.reload-=dt;if(player.reload<=0){window.__reload(player.weapon,W.mag)}}
        else if(fireHeld&&player.cd<=0&&player.ammo[player.weapon]>0&&state==='play'&&!c.dead&&(W.auto||!player.fireLatch)){fire();player.fireLatch=true}
        if(!fireHeld)player.fireLatch=false}}
    if(actReq&&state==='play')startExit(c);missionUpdate(dt);
    $('prog').style.display='none';player.rob=null;
  }else if(player.mode==='jet'){jetUI(dt,i)}
  else{$('bAct').style.display='none';animUpdate(dt)}
  if(player.mode==='foot')missionUpdate(dt);
  if(player.mode!=='car')$('bGarage').style.display='none';
  if(player.mode==='anim'||player.mode==='jet')$('bJump').style.display=$('bRun').style.display='none';if(player.mode==='foot'){$('bMsl').style.display='none';$('fhud').style.display='none'}
  actReq=false}
const _d=V3(0,0,0);

/* ---------- cars update ---------- */
function carsUpdate(dt){
  for(const c of V){c.hitCd-=dt;
    if(c.type==='traffic'&&c.hasDriver){c.fear=Math.max(0,c.fear-dt*.04);if(c.hp<c.hpMax*.18)abandonCar(c);
      else if(c.armedDriver&&c.hostile>0&&state==='play'){c.hostile-=dt;c.shootT-=dt;if(c.shootT<=0&&distP(c.pos)<38){c.shootT=rnd(.9,1.6);c.g.updateMatrixWorld(true);enemyShoot(c.g.localToWorld(V3(1.0,1.15,.4)),0)}}}
    c.beam.visible=NIGHT.f>.25&&c.type!=='burnt'&&!c.dead&&camDist(c.pos)<130;
    if(c.type==='traffic'&&!c.net)(MM.on?mmTrafficAI:trafficAI)(c,dt);
    else if(c.type==='police'||c.type==='cooldown')policeAI(c,dt);
    else if(c.type==='wreck'){drive(c,dt,c.runaway?.6:0,c.runaway?Math.sin(time*.8+c.pos.x*.1)*.12:0,false);if(Math.hypot(c.vx,c.vz)<.4){c.wreckT+=dt;if(c.wasTraffic&&c.hasDriver&&c.hp>c.hpMax*.18&&c.wreckT>1.2){resumeTraffic(c)}else if(c.wreckT>3)c.type='parked'}else c.wreckT=0}
    else if(c.type!=='player'){c.vx=c.vz=c.v=0}
    if(isDyn(c))stepCollide(c,dt);
    const acc=(c.v-c.lastV)/Math.max(dt,.001);c.lastV=c.v;
    c.pitch=lerp(c.pitch,clamp(-acc*.0025,-.05,.05),Math.min(1,dt*6));
    c.spin+=c.v*dt/(c.model.wr||.3);for(const w of c.wheels){w.spin.rotation.x=c.spin;if(w.front)w.steer.rotation.y=-c.steerV*.5}
    c.doorA=lerp(c.doorA,c.doorT,Math.min(1,dt*7));
    if(c.model.doorType==='scissor')c.door.rotation.set(.95*c.doorA,0,0);else c.door.rotation.set(0,-1.15*c.doorA,0);
    if(MM.on)mmCarTerrain(c,dt);c.g.rotation.set(c.pitch+(c.tp||0),c.h,c.roll+(c.tr||0));c.g.visible=camDist(c.pos)<(c.model.kind==='new'&&!/^(polsuv|border|apc|jeep|charger)$/.test(c.model.id)?GFX.heavy:GFX.dist);
    if(c.lights){const f=Math.floor(time*7)%2;c.lights[0].visible=!!f;c.lights[1].visible=!f}}}

/* ---------- wanted ---------- */
function bust(){if(state!=='play'||CH.anti)return;state='busted';bustT=2.8;$('bustTxt').textContent='دستگیر شدی!';$('bust').style.display='flex'}
function respawn(){
  if(player.mode==='jet'&&player.jet){player.jet.state='parked';player.jet.speed=0;player.jet=null;player.mode='foot';player.hum.g.visible=true;scene.add(player.hum.g)}
  for(let i=V.length-1;i>=0;i--)if(V[i].type==='police'||V[i].type==='cooldown')removeV(V[i]);
  for(let i=NPC.length-1;i>=0;i--)if(NPC[i].state==='cop')removeNPC(NPC[i]);
  if(player.mode==='car'&&player.car){const c=player.car;c.type='parked';c.v=0;c.vx=c.vz=0;scene.add(player.hum.g);player.pos=player.hum.g.position}
  player.anim=null;resetPlayer();wanted=0;hitCount=0;evadeT=0;bustHold=0;setMoney(-300);drawStars();syncWeapon();updateBars();$('bust').style.display='none';state='play';cam.yaw=PI/2;cam.idle=0}
function wantedUpdate(dt){
  if(state!=='play')return;
  const P=POL(),pp=curPos();
  if(MM.on&&wanted>0)setWanted(0);if(CH.noPol||MM.on){for(const c of V)if(c.type==='police'||c.type==='cooldown')removeV(c)}
  let near=999,cnt=0;for(const c of V)if(c.type==='police'){cnt++;const d=Math.hypot(c.pos.x-pp.x,c.pos.z-pp.z);near=Math.min(near,d);if(d>P.reloc)relocatePolice(c);c.maxV=polVmax(c)}
  if(wanted>0&&!CH.noPol){
    spawnT-=dt;const want=Math.min(P.cap,Math.round(P.cnt[wanted]*(NIGHT.f>.5?P.night:1)));if(cnt<want&&spawnT<=0){spawnPolice(cnt<2);spawnT=wanted>=3?1.4:2.2}
    if(cnt>=Math.min(want,2)&&near>P.evD){evadeT+=dt;if(evadeT>P.evT){wanted--;evadeT=0;window.__claim('evade');hitCount=Math.max(0,hitCount-2);drawStars();toast(wanted?'یکم دور شدی…':'پلیس رو گم کردی! +$150',3);
      if(!wanted)for(const c of V)if(c.type==='police')c.type='cooldown'}}else evadeT=0;
    if(player.mode==='car'&&player.car){const sp=Math.abs(player.car.v);if(sp<3&&near<12)bustHold+=dt;else bustHold=Math.max(0,bustHold-dt*2)}else bustHold=0;
  }
  let tr=0;for(const c of V)if(c.type==='traffic')tr++;if(tr<(MM.on?MM.traffic:75+Math.round(NIGHT.f*30))&&Math.random()<dt*6)addTraffic(true);
  let np=0;for(const n of NPC)if(n.state!=='dead')np++;if(np<(MM.on?MM.npc:70+Math.round(NIGHT.f*35))&&Math.random()<dt*3)addNPC(true);
  for(const c of V)if((c.type==='traffic'||c.type==='parked')&&!c.reg&&Math.hypot(c.pos.x-pp.x,c.pos.z-pp.z)>700)removeV(c);
  for(const s of shops){if(s.cool>0)s.cool-=dt;s.mk.visible=!MM.on&&s.cool<=0;}
  if(alarmT>0){alarmT-=dt;if(((alarmT*3)|0)!==(((alarmT+dt)*3)|0))sfxBeep()}}

/* ---------- day / night ---------- */
const skyU={top:{value:new THREE.Color(0x3a82d0)},hor:{value:new THREE.Color(0x9ccff0)}};
const skyM=new THREE.Mesh(new THREE.SphereGeometry(325,24,14),new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,fog:false,vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 top;uniform vec3 hor;varying vec3 vP;void main(){float h=clamp(normalize(vP).y,0.,1.);vec3 c=mix(hor,top,pow(h,.55));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'}));
skyM.renderOrder=-10;skyM.frustumCulled=false;scene.add(skyM);
const _t1=new THREE.Color(0x3a82d0),_t2=new THREE.Color(0x4a3a7a),_t3=new THREE.Color(0x050a1e),_tt=new THREE.Color(),_sc=new THREE.Color(),_sdk=new THREE.Color(0xff9a55),_sday=new THREE.Color(0xfff4e0),_hd=new THREE.Color(0xe4f1ff),_hn=new THREE.Color(0x3a4a78),_hc=new THREE.Color();
function updateSky(dayAmt,dusk){_tt.copy(_t3).lerp(_t1,dayAmt);if(dusk>0)_tt.lerp(_t2,dusk*.5);skyU.top.value.copy(_tt);skyU.hor.value.copy(_sk);skyM.position.copy(camera.position)}
const NIGHT={f:0,tod:9.5,dx:.8,dy:.9};
const SKY_DAY=new THREE.Color(0x9ccff0),SKY_DUSK=new THREE.Color(0xe8956a),SKY_NIGHT=new THREE.Color(0x060a1a),_sk=new THREE.Color();let clockT=0;
function dayNight(dt){
  if(!CH.freeze)NIGHT.tod=(NIGHT.tod+dt/45)%24;const a=(NIGHT.tod-6)/12*PI,sa=Math.sin(a),dayAmt=clamp(sa*2.2+.35,0,1),night=1-dayAmt;NIGHT.f=night;NIGHT.dx=Math.cos(a)*.9;NIGHT.dy=sa;
  const dusk=clamp(1-Math.abs(sa)/.4,0,1);_sk.copy(SKY_NIGHT).lerp(SKY_DAY,dayAmt);if(dusk>0)_sk.lerp(SKY_DUSK,dusk*.5);
  scene.background.copy(_sk);scene.fog.color.copy(_sk);
  hemi.intensity=.16+.5*dayAmt;sun.intensity=2.1*dayAmt;moonL.intensity=.6*night;renderer.toneMappingExposure=lerp(1.25,.78,dayAmt);_sc.copy(_sday).lerp(_sdk,dusk*.85);sun.color.copy(_sc);hemi.color.copy(_hd).lerp(_hn,night);updateSky(dayAmt,dusk);
  winMats[0].emissiveIntensity=winMats[1].emissiveIntensity=night*1.25;bulbMat.color.setRGB(.42+.58*night,.4+.55*night,.31+.45*night);glowMat.opacity=night*.8;BEAMMAT.opacity=night*.55;BLOBMAT.opacity=.12+.45*dayAmt;
  starsM.opacity=clamp((night-.45)*2,0,1);stars.position.copy(camera.position);
  const cp=camera.position;sunMesh.position.set(cp.x+Math.cos(a)*.9*285,cp.y+sa*285*.95,cp.z+90);moonMesh.position.set(cp.x-Math.cos(a)*.9*285,cp.y-sa*285*.95,cp.z-90);
  sunMesh.visible=sa>-.06;moonMesh.visible=sa<.08;
  const c=player.mode==='car'?player.car:null;
  if(c&&night>.3&&!c.dead){c.g.updateMatrixWorld(true);const p=c.g.localToWorld(V3(0,.9,1.8)),t=c.g.localToWorld(V3(0,0,16));headSpot.position.copy(p);headSpot.target.position.copy(t);headSpot.intensity=night*3.6}else headSpot.intensity=0;
  clockT-=dt;if(clockT<=0){clockT=1;const h=Math.floor(NIGHT.tod),m=Math.floor((NIGHT.tod-h)*60);$('clock').textContent=(h<10?'0':'')+h+':'+(m<10?'0':'')+m}}
const sunAt=(x,z)=>{const cy=MM.on?curPos().y:0;sun.position.set(x+NIGHT.dx*70,Math.max(25,NIGHT.dy*100)+cy,z+35);sun.target.position.set(x,cy,z)};

/* ---------- camera ---------- */
function cameraUpdate(dt){
  if(player.mode==='jet'&&player.jet){jetCamera(dt);return}
  if(scene.fog.far!==310){scene.fog.far=310;scene.fog.near=110;camera.far=340;camera.updateProjectionMatrix()}
  const fpOn=cam.fp&&(player.mode==='foot'||player.mode==='car');player.hum.g.visible=!fpOn||false;
  if(fpOn&&player.mode==='car')player.hum.g.visible=false;
  let sx=0,sy=0;if(!SET.shake)shake=0;if(shake>0){sx=(Math.random()-.5)*shake*.5;sy=(Math.random()-.5)*shake*.5;shake=Math.max(0,shake-dt*1.4)}
  if(fpOn){let e;
    if(player.mode==='car'&&player.car){const c=player.car;c.g.updateMatrixWorld(true);e=c.g.localToWorld(c.eye.clone());cam.idle+=dt;if(cam.idle>1.1)cam.yaw+=angDiff(cam.yaw,c.h)*(1-Math.exp(-dt*2.5))}
    else e=V3(player.pos.x,player.pos.y+1.52,player.pos.z);
    cam.fov=lerp(cam.fov,player.weapon>=0?58:72,Math.min(1,dt*5));if(Math.abs(camera.fov-cam.fov)>.1){camera.fov=cam.fov;camera.updateProjectionMatrix()}
    const cp=cam.pitch;camera.position.set(e.x+sx,e.y+sy,e.z);camera.lookAt(e.x+Math.sin(cam.yaw)*Math.cos(cp),e.y+Math.sin(cp),e.z+Math.cos(cam.yaw)*Math.cos(cp));
    sunAt(e.x,e.z);return}
  let tx,ty,tz,dist;
  if(player.mode==='car'&&player.car){const c=player.car,k3=c.model.cam3;if(k3){const sh=Math.sin(c.h),ch=Math.cos(c.h);tx=c.pos.x+k3.t[0]*ch+k3.t[2]*sh;tz=c.pos.z-k3.t[0]*sh+k3.t[2]*ch;ty=c.pos.y+k3.t[1];dist=(k3.dist+Math.abs(c.v)*.06)*cam.zoom}else{tx=c.pos.x;ty=c.pos.y+1.4;tz=c.pos.z;dist=(8.5+Math.abs(c.v)*.06)*cam.zoom}
    cam.idle+=dt;if(cam.idle>1.1)cam.yaw+=angDiff(cam.yaw,c.h)*(1-Math.exp(-dt*2.5));cam.fov=lerp(cam.fov,60+Math.abs(c.v)*.35,Math.min(1,dt*3))}
  else{tx=player.pos.x;ty=player.pos.y+1.47;tz=player.pos.z;dist=(player.weapon>=0?4:5.8)*cam.zoom;cam.fov=lerp(cam.fov,player.weapon>=0?55:60,Math.min(1,dt*3))}
  if(Math.abs(camera.fov-cam.fov)>.1){camera.fov=cam.fov;camera.updateProjectionMatrix()}
  const el0=(player.mode==='car'&&player.car&&player.car.model.cam3)?player.car.model.cam3.el:.32,el=clamp(el0-cam.pitch,-.2,1.2),cx=tx-Math.sin(cam.yaw)*Math.cos(el)*dist,cy=ty+Math.sin(el)*dist+.3,cz=tz-Math.cos(cam.yaw)*Math.cos(el)*dist;
  const k=1-Math.exp(-dt*14);camera.position.x=lerp(camera.position.x,cx,k)+sx;camera.position.y=Math.max(.6+(MM.on?mmGround(cx,cz,cy,3):0),lerp(camera.position.y,cy,k))+sy;camera.position.z=lerp(camera.position.z,cz,k);
  camera.lookAt(tx,ty,tz);sunAt(tx,tz)}

/* ---------- audio update ---------- */
function audioUpdate(dt){if(!AU.ctx)return;const x=AU.ctx,t=x.currentTime;
  if(player.mode==='jet'&&player.jet){const j=player.jet;AU.eng.o.frequency.setTargetAtTime(55+j.speed*1.6,t,.08);AU.eng2.o.frequency.setTargetAtTime(28+j.speed*.8,t,.08);AU.eng.g.gain.setTargetAtTime(.05+.08*j.thr,t,.1);AU.eng2.g.gain.setTargetAtTime(.04+.05*j.thr,t,.1);AU.skid.gain.setTargetAtTime(.04+.1*j.thr,t,.1);AU.horn.g.gain.setTargetAtTime(0,t,.05);AU.horn2.g.gain.setTargetAtTime(0,t,.05);AU.siren.g.gain.setTargetAtTime(0,t,.1);return}
  const c=player.mode==='car'?player.car:null;
  if(c&&!c.dead){const th=Math.min(1,Math.abs(c.v)/c.maxV);AU.eng.o.frequency.setTargetAtTime(38+Math.abs(c.v)*3.4,t,.05);AU.eng2.o.frequency.setTargetAtTime(19+Math.abs(c.v)*1.7,t,.05);AU.eng.g.gain.setTargetAtTime(.018+.025*th+(gas?.008:0),t,.1);AU.eng2.g.gain.setTargetAtTime(.02+.016*th,t,.1);
    AU.skid.gain.setTargetAtTime(Math.abs(c.v)>5?clamp((c.slip-2.5)/10,0,.16):0,t,.05)}
  else{AU.eng.g.gain.setTargetAtTime(0,t,.1);AU.eng2.g.gain.setTargetAtTime(0,t,.1);AU.skid.gain.setTargetAtTime(0,t,.05)}
  const hg=(horn&&c)?.06:0;AU.horn.g.gain.setTargetAtTime(hg,t,.02);AU.horn2.g.gain.setTargetAtTime(hg,t,.02);
  let near=999,np=null;for(const p of V)if(p.type==='police'||p.type==='cooldown'){const d=camDist(p.pos);if(d<near){near=d;np=p}}
  if(np){AU.siren.o.frequency.setValueAtTime(760+260*Math.sin(time*5),t);AU.siren.g.gain.setTargetAtTime(Math.pow(clamp(1-near/120,0,1),1.8)*.045,t,.05);
    if(AU.pan){const rx=np.pos.x-camera.position.x,rz=np.pos.z-camera.position.z,l=Math.hypot(rx,rz)||1;AU.pan.pan.setTargetAtTime(clamp((rx*-Math.cos(cam.yaw)+rz*Math.sin(cam.yaw))/l,-1,1),t,.05)}}
  else AU.siren.g.gain.setTargetAtTime(0,t,.1)}

/* ---------- minimap ---------- */
const mm=$('mm'),mg=mm.getContext('2d');
function drawMap(){const s=mm.width,k=s/(HALF-BZMIN+60),zc=(BZMIN-30+HALF+30)/2,px=x=>s/2+x*k,pz=y=>s/2+(y-zc)*k;
  mg.clearRect(0,0,s,s);mg.fillStyle='rgba(15,18,25,.55)';mg.fillRect(0,0,s,s);mg.fillStyle='rgba(255,255,255,.07)';mg.fillRect(px(-HALF-6),pz(-HALF-6),(HALF+6)*2*k,(HALF+6)*2*k);
  mg.fillStyle='rgba(255,255,255,.12)';mg.fillRect(px(BASE.x0),pz(BASE.z0),(BASE.x1-BASE.x0)*k,(BASE.z1-BASE.z0)*k);mg.fillStyle='rgba(255,255,255,.3)';mg.fillRect(px(72),pz(BASE.z0+40),36*k,(BASE.z1-BASE.z0-100)*k);
  mg.strokeStyle='rgba(255,255,255,.38)';mg.lineWidth=1;
  for(let i=-N;i<=N;i++){mg.beginPath();mg.moveTo(px(i*C),pz(-HALF));mg.lineTo(px(i*C),pz(HALF));mg.moveTo(px(-HALF),pz(i*C));mg.lineTo(px(HALF),pz(i*C));mg.stroke()}
  mg.beginPath();mg.moveTo(px(0),pz(-HALF));mg.lineTo(px(0),pz(BZ1));mg.stroke();
  for(const sh of shops){mg.fillStyle=sh.cool>0?'#666':'#ffd24a';mg.fillRect(px(sh.x)-3,pz(sh.z)-3,6,6)}
  for(const c of V)if(c.type==='police'){mg.fillStyle=Math.floor(time*6)%2?'#f33':'#36f';mg.fillRect(px(c.pos.x)-3,pz(c.pos.z)-3,6,6)}
  for(const a of AIR)if(a.state==='enemy'||a.state==='falling'){mg.fillStyle='#f33';mg.beginPath();mg.moveTo(px(a.pos.x),pz(a.pos.z)-6);mg.lineTo(px(a.pos.x)+5,pz(a.pos.z)+5);mg.lineTo(px(a.pos.x)-5,pz(a.pos.z)+5);mg.fill()}
  for(const k2 in MS){mg.fillStyle=coolLeft(k2)>0?'#555':'#'+MS[k2].col.toString(16).padStart(6,'0');mg.beginPath();mg.arc(px(MS[k2].x),pz(MS[k2].z),5,0,7);mg.fill()}
  if(mis){const q=mis.type==='race'?mis.cps[mis.i]:mis.dest;mg.fillStyle='#2DD4BF';mg.beginPath();mg.arc(px(q.x),pz(q.z),6,0,7);mg.fill()}
  const pp=curPos(),ang=player.mode==='car'&&player.car?player.car.h:(player.mode==='jet'&&player.jet?player.jet.yaw:player.facing);
  mg.save();mg.translate(px(pp.x),pz(pp.z));mg.rotate(PI-ang);mg.fillStyle='#2DD4BF';mg.beginPath();mg.moveTo(0,-8);mg.lineTo(5,7);mg.lineTo(-5,7);mg.closePath();mg.fill();mg.restore()}

let last=performance.now(),mmT=0;
function loop(now){
  requestAnimationFrame(loop);
  const dt=Math.min(.05,(now-last)/1000);last=now;if(menuOpen){if(MM.pv){mmPvCam();renderer.render(MM.pv.scene,MM.pv.cam);return}if(MM.ed)mmEdCam();occlUpdate();rigsUpdate();renderer.render(scene,camera);return}time+=dt;missilesUpdate(dt);if(!MM.on){airDirector(dt);baseUpdate(dt)}
  if(state==='busted'){bustT-=dt;if(bustT<=0){respawn()}}
  dayNight(dt);playerUpdate(dt);carsUpdate(dt);npcUpdate(dt);wantedUpdate(dt);carDrain(dt);particlesUpdate(dt);fxUpdate(dt);cameraUpdate(dt);bldUpdate(dt);lockHud();audioUpdate(dt);
  if(player.weapon>=0&&player.mode==='foot')syncAim();
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').style.opacity=0}
  mmT+=dt;if(mmT>.12){mmT=0;drawMap()}mmTick(dt);flyUi();
  occlUpdate();rigsUpdate();renderer.render(scene,camera)}
function syncAim(){if(!fpGuns[player.weapon])return;if(SET.shake){fpG.position.z=-.42+player.kick*.6;fpG.rotation.x=-player.kick*1.2}else{fpG.position.z=-.42;fpG.rotation.x=0}}
/* ---------- settings / cheats / missions ---------- */
/* ---------- MOD MANAGER ---------- */
const MDB={db:null,
 open(){return this.db?Promise.resolve(this.db):new Promise((res,rej)=>{const r=indexedDB.open('sf_mods',1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('meta',{keyPath:'id'});d.createObjectStore('data',{keyPath:'id'})};r.onsuccess=()=>{this.db=r.result;res(r.result)};r.onerror=()=>rej(r.error)})},
 async tx(st,mode,fn){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction(st,mode),q=fn(t);t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
 all(){return this.tx('meta','readonly',t=>t.objectStore('meta').getAll())},
 getData(id){return this.tx('data','readonly',t=>t.objectStore('data').get(id))},
 async put(meta,files){await this.tx(['meta','data'],'readwrite',t=>{t.objectStore('data').put({id:meta.id,files});t.objectStore('meta').put(meta)})},
 putMeta(meta){return this.tx('meta','readwrite',t=>t.objectStore('meta').put(meta))},
 async del(id){await this.tx(['meta','data'],'readwrite',t=>{t.objectStore('meta').delete(id);t.objectStore('data').delete(id)})}};
try{MDB.all().then(l=>{MM.list=(l||[]).sort((a,b)=>a.t-b.t)}).catch(()=>{})}catch(e){}
let flyUp=false,flyDown=false,FLYUI=null;
function flyUi(){const on=CH.flyCar&&player.mode==='car'&&!menuOpen;
  if(!FLYUI){if(!on)return;const mk=(txt,top,set)=>{const b=document.createElement('div');b.textContent=txt;b.style.cssText='position:fixed;right:14px;top:'+top+'%;width:72px;height:72px;border-radius:50%;background:rgba(45,212,191,.35);border:2px solid #2DD4BF;color:#fff;font:700 15px inherit;font-family:inherit;display:none;align-items:center;justify-content:center;text-align:center;z-index:60;touch-action:none;user-select:none';
      const st=v=>e=>{e.preventDefault();e.stopPropagation();set(v)};b.addEventListener('pointerdown',st(true));['pointerup','pointercancel','pointerleave'].forEach(n=>b.addEventListener(n,st(false)));document.body.appendChild(b);return b};
    FLYUI=[mk('▲ بالا',30,v=>{flyUp=v}),mk('▼ پایین',50,v=>{flyDown=v})]}
  FLYUI.forEach(b=>{b.style.display=on?'flex':'none'});if(!on){flyUp=flyDown=false}}
const MMT={map:'نقشه',car:'ماشین',obj:'آبجکت'};
const mmEsc=s=>String(s).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
async function mmLoadRoot(rec,files){if(!files){const d=await MDB.getData(rec.id);if(!d)throw new Error('فایل مد پیدا نشد');files=d.files}return ModGLB.load(files)}
function mmFit(root,o,target){const g=new THREE.Group();g.add(root);root.position.set(0,0,0);root.scale.set(1,1,1);root.rotation.set(0,((o.rot||0)%360)*PI/180,0);
  const bbOf=()=>{g.updateMatrixWorld(true);return new THREE.Box3().setFromObject(g)};let bb=bbOf();
  if(target==='car'&&(bb.max.x-bb.min.x)>(bb.max.z-bb.min.z)){root.rotation.y+=PI/2;bb=bbOf()}
  let k=o.scale||1;
  if(target==='car')k=(o.len||4.6)/Math.max(.01,bb.max.z-bb.min.z);
  else if(target==='obj')k=(o.size||4)/Math.max(.01,Math.max(bb.max.x-bb.min.x,bb.max.y-bb.min.y,bb.max.z-bb.min.z));
  root.scale.set(k*(o.sx||1),k*(o.sy||1),k*(o.sz||1));bb=bbOf();
  root.position.set(-(bb.min.x+bb.max.x)/2,-bb.min.y+(o.dy||0),-(bb.min.z+bb.max.z)/2);
  return{g,bb:bbOf()}}
function mmCam3(o){const k=o.cam3;if(!k||!k.p||!k.t)return null;const B=Math.max(.8,Math.hypot(k.p[0]-k.t[0],k.p[2]-k.t[2])),Hh=k.p[1]-k.t[1]-.3;return{t:k.t.slice(),dist:Math.hypot(B,Hh),el:Math.atan2(Hh,B)}}
async function mmCarMI(rec){if(MM.carMI[rec.id]!==undefined)return MM.carMI[rec.id];
  const root=await mmLoadRoot(rec),{g,bb}=mmFit(root,rec.opts,'car'),W=bb.max.x-bb.min.x,H=bb.max.y,L=bb.max.z-bb.min.z,hw=W/2;
  const M={id:'mod_'+rec.id,name:rec.name,vmax:rec.opts.vmax||45,hinge:[hw,0,L*.12],doorType:'swing',seat:[hw*.4,-.3,L*.02],out:[hw+.8,0,L*.05],eye:(rec.opts.eye&&rec.opts.eye.length===3)?rec.opts.eye.slice():[hw*.4,Math.max(.9,H*.78),L*.05],wheels:[],cat:'civ',H,hw,len:L,span:W,zfront:L/2,rw:1,wr:.33,parts:[],mats:{},kind:'new',locked:0,modRoot:g,cam3:mmCam3(rec.opts)};
  const mi=MODS.length;MODS.push(M);MI[M.id]=mi;MM.carMI[rec.id]=mi;return mi}
function mmClearObjs(){for(const o of MM.objs){scene.remove(o.g);if(o.col){const i=colliders.indexOf(o.col);if(i>=0)colliders.splice(i,1)}}MM.objs.length=0;CGN=-1}
async function mmSpawnObj(rec){const root=await mmLoadRoot(rec),{g,bb}=mmFit(root,rec.opts,'obj'),p=curPos(),a=cam.yaw,x=p.x+Math.sin(a)*10,z=p.z+Math.cos(a)*10;
  g.position.set(x,MM.on?mmGround(x,z,p.y,1.5):0,z);g.traverse(m=>{if(m.isMesh){m.castShadow=SET.gfx!=='low';m.receiveShadow=true}});scene.add(g);
  const o={g,col:null};if(rec.opts.col!==false){o.col={x0:x+bb.min.x,x1:x+bb.max.x,z0:z+bb.min.z,z1:z+bb.max.z,h:g.position.y+bb.max.y};colliders.push(o.col);CGN=-1}
  MM.objs.push(o);toast('آبجکت قرار داده شد',1.5)}
function mmSpot(dmin,dmax,r){const p=curPos();for(let n=0;n<30;n++){const a=Math.random()*PI*2,d=rnd(dmin,dmax),x=p.x+Math.sin(a)*d,z=p.z+Math.cos(a)*d;
    if(x<MM.b.x0||x>MM.b.x1||z<MM.b.z0||z>MM.b.z1)continue;const o={x:0,z:0,hit:0};pushOut(x,z,r,o);if(o.hit)continue;return{x,z}}return null}
function mmCarSpot(){const s=mmSpot(35,130,2.8);if(!s)return null;if(V.some(o=>Math.hypot(o.pos.x-s.x,o.pos.z-s.z)<8))return null;const h=rnd(0,PI*2);return{x:s.x,z:s.z,h,dir:{x:Math.sin(h),z:Math.cos(h)}}}
function mmWalkPt(p){for(let n=0;n<8;n++){const a=Math.random()*PI*2,d=rnd(6,28),x=p.x+Math.sin(a)*d,z=p.z+Math.cos(a)*d;
    if(x<MM.b.x0||x>MM.b.x1||z<MM.b.z0||z>MM.b.z1)continue;const o={x:0,z:0,hit:0};pushOut(x,z,.6,o);if(!o.hit)return{i:0,j:0,a:0,b:0,x,z}}
  return{i:0,j:0,a:0,b:0,x:p.x+rnd(-3,3),z:p.z+rnd(-3,3)}}
function mmTrafficAI(c,dt){let d=c.dir;c.turnCd=(c.turnCd||0)-dt;
  const ax=c.pos.x+d.x*7,az=c.pos.z+d.z*7,o={x:0,z:0,hit:0};pushOut(ax,az,1.8,o);
  const out=ax<MM.b.x0||ax>MM.b.x1||az<MM.b.z0||az>MM.b.z1;
  if((o.hit||out)&&c.turnCd<=0){const a=Math.atan2(d.x,d.z)+(Math.random()<.5?-1:1)*rnd(1.1,2.5);c.dir=d={x:Math.sin(a),z:Math.cos(a)};c.turnCd=1.5}
  const cp=curPos();if(Math.hypot(c.pos.x-cp.x,c.pos.z-cp.z)>170)c.rm=true;
  let front=999;const dd=c.dir;
  for(const o2 of V){if(o2===c)continue;const dx=o2.pos.x-c.pos.x,dz=o2.pos.z-c.pos.z,f=dx*dd.x+dz*dd.z,l=Math.abs(dx*dd.z-dz*dd.x);if(f>0&&f<16&&l<2.5&&o2.type!=='parked'&&o2.type!=='locked')front=Math.min(front,f)}
  if(player.mode==='foot'){const dx=player.pos.x-c.pos.x,dz=player.pos.z-c.pos.z,f=dx*dd.x+dz*dd.z,l=Math.abs(dx*dd.z-dz*dd.x);if(f>0&&f<12&&l<2)front=Math.min(front,f)}
  const cr=c.cruise*(c.fear>.25?2.0:1);let tgt=cr;if(front<7)tgt=0;else if(front<15)tgt=4;
  if(c.wait>3.5)tgt=cr*.6;c.wait=(c.v<.5&&tgt===0)?c.wait+dt:0;if(c.wait>6)c.wait=0;
  c.v+=clamp(tgt-c.v,-30*dt,8*dt);c.pos.x+=dd.x*c.v*dt;c.pos.z+=dd.z*c.v*dt;c.vx=dd.x*c.v;c.vz=dd.z*c.v;
  c.h+=angDiff(c.h,Math.atan2(dd.x,dd.z))*(1-Math.exp(-dt*7))}
function mmGround(x,z,y,step,low){const T=MM.T;if(!T)return 0;const fx=(x-T.gx0)/T.cs-.5,fz=(z-T.gz0)/T.cs-.5,ix=Math.floor(fx),iz=Math.floor(fz),tx=fx-ix,tz=fz-iz,lim=y+step;
  const pick=(i,j)=>{if(i<0||j<0||i>=T.nx||j>=T.nz)return NaN;const c=j*T.nx+i;let r=T.L0[c];if(r!==r)return NaN;if(low)return r;if(r>lim)return r>lim+3?NaN:r;let v=T.L1[c];if(v===v&&v<=lim){r=v;v=T.L2[c];if(v===v&&v<=lim)r=v}return r};
  const a=pick(ix,iz),b=pick(ix+1,iz),c=pick(ix,iz+1),d=pick(ix+1,iz+1);let s=0,n=0;
  if(a===a){s+=a;n++}if(b===b){s+=b;n++}if(c===c){s+=c;n++}if(d===d){s+=d;n++}
  if(!n){for(let r=2;r<=3&&!n;r++){for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;const v=pick(ix+di,iz+dj);if(v===v){s+=v;n++}}}if(n)return s/n;return low?0:(T.base===undefined?0:T.base)}const m=s/n,A=a===a?a:m,B=b===b?b:m,C=c===c?c:m,D=d===d?d:m;
  return(A*(1-tx)+B*tx)*(1-tz)+(C*(1-tx)+D*tx)*tz}
function mmGY(x,z,y,st){const v=mmGround(x,z,y,st);return v<-500?y-.08:v}
function mmCarTerrain(c,dt){const s=Math.sin(c.h),co=Math.cos(c.h),L=(c.model.len||4.4)*.4,W=(c.model.hw||.95)*.8,init=!c.tInit,y0=c.pos.y+.6,x=c.pos.x,z=c.pos.z;
  const gF=mmGround(x+s*L,z+co*L,y0,.8,init),gB=mmGround(x-s*L,z-co*L,y0,.8,init),gR=mmGround(x+co*W,z-s*W,y0,.8,init),gL=mmGround(x-co*W,z+s*W,y0,.8,init),gC=mmGround(x,z,y0,.8,init);
  let ty=(gF+gB+gR+gL+gC)/5;if(ty<-300)ty=c.pos.y;const k=init?1:Math.min(1,dt*14);c.tInit=1;
  if(CH.flyCar&&c===player.car){if(c.pos.y<ty)c.pos.y=ty;c.tp=lerp(c.tp||0,0,k);c.tr=lerp(c.tr||0,0,k);return}
  if(c.pos.y>ty+.5&&c.v!==undefined&&Math.abs(c.pos.y-ty)>3){c.pos.y=Math.max(ty,c.pos.y-22*dt)}else c.pos.y=lerp(c.pos.y,ty,k);
  c.tp=lerp(c.tp||0,-Math.atan2(gF-gB,2*L),k);c.tr=lerp(c.tr||0,Math.atan2(gR-gL,2*W),k)}
async function mmBake(g,bb,walls){
  const W=bb.max.x-bb.min.x,D=bb.max.z-bb.min.z,cs=Math.max(.5,Math.sqrt(W*D/1.6e6)),gx0=bb.min.x-2,gz0=bb.min.z-2,nx=Math.ceil((W+4)/cs)+1,nz=Math.ceil((D+4)/cs)+1,N=nx*nz;
  const L0=new Float32Array(N).fill(NaN),L1=new Float32Array(N).fill(NaN),L2=new Float32Array(N).fill(NaN),T={gx0,gz0,nx,nz,cs,L0,L1,L2};
  const wallHi=walls?new Float32Array(N).fill(-1e9):null,meshes=[];
  g.updateMatrixWorld(true);g.traverse(m=>{if(m.isMesh&&m.geometry&&m.geometry.attributes.position&&!(m.material&&m.material.transparent&&m.material.opacity<.6)&&!(m.material&&m.material.side===THREE.BackSide)&&!/sky|cloud/i.test(m.name||''))meshes.push(m)});
  let budget=0;
  let total=0,done=0;meshes.forEach(m=>{total+=m.geometry.index?m.geometry.index.count/3:m.geometry.attributes.position.count/3});total*=walls?2:1;
  const ins=(ci,h)=>{const a=L0[ci],b=L1[ci],c=L2[ci];
    if(a!==a){L0[ci]=h;return}if(Math.abs(a-h)<.3){if(h>a)L0[ci]=h;return}
    if(b===b&&Math.abs(b-h)<.3){if(h>b)L1[ci]=h;return}if(c===c&&Math.abs(c-h)<.3){if(h>c)L2[ci]=h;return}
    if(h<a){L2[ci]=b;L1[ci]=a;L0[ci]=h;return}if(b!==b){L1[ci]=h;return}if(h<b){L2[ci]=b;L1[ci]=h;return}if(c!==c)L2[ci]=h};
  const cl=(v,m)=>v<0?0:v>m?m:v;let lastYield=0;
  for(let pass=0;pass<(walls?2:1);pass++){
    for(const m of meshes){const pos=m.geometry.attributes.position.array,ix=m.geometry.index,idx=ix?ix.array:null,e=m.matrixWorld.elements,nt=idx?idx.length/3:pos.length/9;
      const e0=e[0],e1=e[1],e2=e[2],e4=e[4],e5=e[5],e6=e[6],e8=e[8],e9=e[9],e10=e[10],e12=e[12],e13=e[13],e14=e[14];
      for(let t=0;t<nt;t++){
        const a=idx?idx[t*3]*3:t*9,b=idx?idx[t*3+1]*3:t*9+3,c=idx?idx[t*3+2]*3:t*9+6;
        const px0=pos[a],py0=pos[a+1],pz0=pos[a+2],px1=pos[b],py1=pos[b+1],pz1=pos[b+2],px2=pos[c],py2=pos[c+1],pz2=pos[c+2];
        const ax=e0*px0+e4*py0+e8*pz0+e12,ay=e1*px0+e5*py0+e9*pz0+e13,az=e2*px0+e6*py0+e10*pz0+e14;
        const bx=e0*px1+e4*py1+e8*pz1+e12,by=e1*px1+e5*py1+e9*pz1+e13,bz=e2*px1+e6*py1+e10*pz1+e14;
        const cx=e0*px2+e4*py2+e8*pz2+e12,cy=e1*px2+e5*py2+e9*pz2+e13,cz=e2*px2+e6*py2+e10*pz2+e14;
        const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nX=uy*vz-uz*vy,nY=uz*vx-ux*vz,nZ=ux*vy-uy*vx,nl=Math.sqrt(nX*nX+nY*nY+nZ*nZ);
        if(nl<1e-9)continue;const ny=Math.abs(nY/nl);
        if(pass===0){
          if(ny<=.2)continue;
          const minx=Math.min(ax,bx,cx),maxx=Math.max(ax,bx,cx),minz=Math.min(az,bz,cz),maxz=Math.max(az,bz,cz);
          const i0=cl(Math.floor((minx-gx0)/cs),nx-1),i1=cl(Math.floor((maxx-gx0)/cs),nx-1),j0=cl(Math.floor((minz-gz0)/cs),nz-1),j1=cl(Math.floor((maxz-gz0)/cs),nz-1);
          if(i0===i1&&j0===j1){ins(j0*nx+i0,(ay+by+cy)/3);continue}
          const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;const inv=1/d;let any=false;const cells=(i1-i0+1)*(j1-j0+1);budget+=cells;const st=(budget>1.5e8&&cells>4000)?Math.ceil(Math.sqrt(cells/4000)):1;
          for(let j=j0;j<=j1;j+=st){const pz=gz0+(j+.5)*cs;for(let i=i0;i<=i1;i+=st){const px=gx0+(i+.5)*cs,l1=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))*inv,l2=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))*inv,l3=1-l1-l2;
            if(l1<-.001||l2<-.001||l3<-.001)continue;ins(j*nx+i,l1*ay+l2*by+l3*cy);any=true}}
          if(!any)ins(cl(Math.floor(((az+bz+cz)/3-gz0)/cs),nz-1)*nx+cl(Math.floor(((ax+bx+cx)/3-gx0)/cs),nx-1),(ay+by+cy)/3)
        }else{
          if(ny>.2)continue;const y0=Math.min(ay,by,cy),y1=Math.max(ay,by,cy);if(y1-y0<.5)continue;
          const el=Math.max(Math.hypot(ux,uy,uz),Math.hypot(vx,vy,vz),Math.hypot(cx-bx,cy-by,cz-bz)),n=Math.min(24,Math.max(2,Math.ceil(el/(cs*.5))));
          for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,w=1-u-v,px=w*ax+u*bx+v*cx,pz=w*az+u*bz+v*cz,ci=Math.floor((pz-gz0)/cs)*nx+Math.floor((px-gx0)/cs),fi=Math.floor((px-gx0)/cs),fj=Math.floor((pz-gz0)/cs);
            if(fi<0||fj<0||fi>=nx||fj>=nz)continue;let rel=false;const a0=L0[ci];
            if(a0!==a0)rel=true;else{const b0=L1[ci],c0=L2[ci];rel=(y0<=a0+1.2&&y1>=a0+.5)||(b0===b0&&y0<=b0+1.2&&y1>=b0+.5)||(c0===c0&&y0<=c0+1.2&&y1>=c0+.5)}
            if(rel&&y1>wallHi[ci])wallHi[ci]=y1}
        }
      }
      done+=nt;if(done-lastYield>250000){lastYield=done;mmBusy('ساخت زمین و برخورد… '+Math.min(99,Math.round(done/Math.max(1,total)*100))+'٪');await new Promise(r=>setTimeout(r,0))}
    }
  }
  // fill small holes
  for(let pass=0;pass<(budget>1.5e8?4:2);pass++){const nl=L0.slice(),need=budget>1.5e8?2:5;for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const c=j*nx+i;if(L0[c]===L0[c])continue;let s=0,n=0;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const v=L0[c+dj*nx+di];if(v===v){s+=v;n++}}if(n>=need)nl[c]=s/n}L0.set(nl)}
  const cols=[];
  if(walls){
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const c=j*nx+i,h=L0[c];if(h!==h)continue;
      if(i+1<nx){const n=c+1,o=L0[n];if(o===o){const dh=Math.abs(h-o);if(dh>1.3*cs&&dh<60){const lo=h<o?c:n;wallHi[lo]=Math.max(wallHi[lo],Math.max(h,o))}}}
      if(j+1<nz){const n=c+nx,o=L0[n];if(o===o){const dh=Math.abs(h-o);if(dh>1.3*cs&&dh<60){const lo=h<o?c:n;wallHi[lo]=Math.max(wallHi[lo],Math.max(h,o))}}}}
    let prev=new Map();
    for(let j=0;j<nz;j++){const cur=new Map();let i=0;
      while(i<nx){if(wallHi[j*nx+i]<-1e8){i++;continue}let s=i,hi=wallHi[j*nx+i];while(i+1<nx&&wallHi[j*nx+i+1]>-1e8&&Math.abs(wallHi[j*nx+i+1]-hi)<1.5){i++;hi=Math.max(hi,wallHi[j*nx+i])}
        const key=s+'_'+i,pr=prev.get(key);
        if(pr&&Math.abs(pr.h-hi)<1.5){pr.z1=gz0+(j+1)*cs;pr.h=Math.max(pr.h,hi);cur.set(key,pr)}
        else{const r={x0:gx0+s*cs,x1:gx0+(i+1)*cs,z0:gz0+j*cs,z1:gz0+(j+1)*cs,h:hi};cols.push(r);cur.set(key,r)}
        i++}
      prev=cur}
    if(cols.length>80000)cols.length=80000}
  return{T,cols}}
/* ---- camera editor: first person (red box) + third person (blue camera box / yellow target box) ---- */
let EDUI=null;
const CAM3D={p:[0,4.37,-8.07],t:[0,1.4,0]};
function mmEdSel(){const ed=MM.ed;return ed.mode==='fp'?ed.box:(ed.sel==='t'?ed.tbox:ed.cbox)}
function mmEdClamp(l,which){const M=MM.ed.M;
  if(which==='eye'){l.x=clamp(l.x,-M.hw*1.3,M.hw*1.3);l.y=clamp(l.y,.2,M.H*1.3);l.z=clamp(l.z,-M.len*.6,M.len*.6)}
  else if(which==='cam'){l.y=clamp(l.y,.4,14);l.x=MM.ed.tbox.position.x;l.z=clamp(l.z,-30,MM.ed.tbox.position.z-.8)}
  else{l.x=clamp(l.x,-M.hw*2.5,M.hw*2.5);l.y=clamp(l.y,.2,M.H*2+3);l.z=clamp(l.z,-M.len,M.len)}}
function mmEdMove(l){const ed=MM.ed;
  if(ed.mode==='fp'){mmEdClamp(l,'eye');ed.box.position.copy(l)}
  else if(ed.sel==='t'){mmEdClamp(l,'tgt');const dx=l.x-ed.tbox.position.x;ed.tbox.position.copy(l);ed.cbox.position.x+=dx;if(ed.cbox.position.z>l.z-.8)ed.cbox.position.z=l.z-.8}
  else{mmEdClamp(l,'cam');ed.cbox.position.copy(l)}}
function mmEdMode(m){const ed=MM.ed;ed.mode=m;ed.prev=false;camera.fov=60;camera.updateProjectionMatrix();
  ed.box.visible=m==='fp';ed.cbox.visible=ed.tbox.visible=ed.line.visible=m==='tp';
  $('edprev').textContent='پیش‌نمایش';$('edfp').style.background=m==='fp'?'#2f9a55':'#2a6bb5';$('edtp').style.background=m==='tp'?'#2f9a55':'#2a6bb5';
  $('edsel').style.display=m==='tp'?'inline-block':'none';$('edsel').textContent=ed.sel==='t'?'در حال تنظیم: نقطه نگاه (زرد)':'در حال تنظیم: دوربین (آبی)';
  ed.dist=m==='tp'?Math.max(10,ed.M.len*2.6):Math.max(6,ed.M.len*1.6)}
function mmEdUI(){if(EDUI)return EDUI;
  const d=document.createElement('div');d.id='edui';d.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:9500;display:none;direction:rtl;color:#fff;font-family:inherit';
  const bs='background:#2a6bb5;color:#fff;border:0;border-radius:10px;padding:10px 11px;font:700 13px inherit;font-family:inherit;touch-action:none;user-select:none';
  const nb=[['جلو','z',1],['عقب','z',-1],['چپ','x',1],['راست','x',-1],['بالا','y',1],['پایین','y',-1]].map(a=>'<button style="'+bs+'" data-n="'+a[1]+'" data-s="'+a[2]+'">'+a[0]+'</button>').join('');
  d.innerHTML='<div id="edpad" style="position:absolute;left:0;top:0;right:0;bottom:0;touch-action:none"></div>'+
   '<div id="edtop" style="position:absolute;top:8px;left:8px;right:8px;text-align:center;font-size:13px;pointer-events:none;text-shadow:0 1px 3px #000,0 0 6px #000"></div>'+
   '<div id="edbar" style="position:absolute;left:0;right:0;bottom:0;padding:8px;background:#000b;display:flex;flex-wrap:wrap;gap:6px;justify-content:center">'+
   '<button style="'+bs+'" data-a="mfp" id="edfp">اول‌شخص</button><button style="'+bs+'" data-a="mtp" id="edtp">سوم‌شخص</button><button style="'+bs+';background:#b8860b;display:none" data-a="sel" id="edsel">دوربین</button>'+nb+
   '<button style="'+bs+'" data-a="zin">زوم +</button><button style="'+bs+'" data-a="zout">زوم −</button>'+
   '<button style="'+bs+';background:#7c3aed" data-a="prev" id="edprev">پیش‌نمایش</button>'+
   '<button style="'+bs+';background:#2f9a55" data-a="save">ذخیره</button><button style="'+bs+';background:#b53030" data-a="cancel">انصراف</button></div>';
  document.body.appendChild(d);EDUI=d;
  const pad=d.querySelector('#edpad'),ptr=new Map();let lastPinch=0,nudgeT=0;
  const pinch=()=>{const a=[...ptr.values()];return Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};
  const scr=b=>{const v=b.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight}};
  const syncSel=()=>{$('edsel').textContent=MM.ed.sel==='t'?'در حال تنظیم: نقطه نگاه (زرد)':'در حال تنظیم: دوربین (آبی)'};
  pad.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();try{pad.setPointerCapture(e.pointerId)}catch(x){}ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});const ed=MM.ed;if(!ed||ed.prev)return;
    if(ptr.size===1){ed.drag=false;const cand=ed.mode==='fp'?[['e',ed.box]]:[['c',ed.cbox],['t',ed.tbox]];let best=null,bd=60;
      for(const[k,b]of cand){const s=scr(b),dd=Math.hypot(e.clientX-s.x,e.clientY-s.y);if(dd<bd){bd=dd;best=k}}
      if(best){ed.drag=true;if(best==='c'){ed.sel='c';syncSel()}else if(best==='t'){ed.sel='t';syncSel()}}}
    else{ed.drag=false;lastPinch=pinch()}});
  pad.addEventListener('pointermove',e=>{e.stopPropagation();const ed=MM.ed,pt=ptr.get(e.pointerId);if(!ed||!pt||ed.prev)return;const dx=e.clientX-pt.x,dy=e.clientY-pt.y;pt.x=e.clientX;pt.y=e.clientY;
    if(ptr.size>=2){const n=pinch();if(lastPinch)ed.dist=clamp(ed.dist*lastPinch/n,2,60);lastPinch=n;return}
    if(ed.drag){const sb=mmEdSel(),rc=new THREE.Raycaster();rc.setFromCamera({x:e.clientX/innerWidth*2-1,y:-(e.clientY/innerHeight)*2+1},camera);
      const wp=sb.getWorldPosition(new THREE.Vector3()),pl=new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),wp),hp=new THREE.Vector3();
      if(rc.ray.intersectPlane(pl,hp)){ed.c.g.updateMatrixWorld(true);mmEdMove(ed.c.g.worldToLocal(hp))}}
    else{ed.yaw-=dx*.008;ed.pitch=clamp(ed.pitch+dy*.006,-.15,1.35)}});
  const up=e=>{e.stopPropagation();ptr.delete(e.pointerId);lastPinch=0;if(MM.ed&&ptr.size===0)MM.ed.drag=false};
  pad.addEventListener('pointerup',up);pad.addEventListener('pointercancel',up);
  const bar=d.querySelector('#edbar'),stopN=()=>{if(nudgeT){clearInterval(nudgeT);nudgeT=0}};
  bar.addEventListener('pointerdown',e=>{e.stopPropagation();const t=e.target.closest('button');if(!t||!MM.ed)return;
    if(t.dataset.n){stopN();const k=t.dataset.n,sg=+t.dataset.s,f=()=>{if(!MM.ed)return;const l=mmEdSel().position.clone();l[k]+=sg*.02;mmEdMove(l)};f();nudgeT=setInterval(f,35)}});
  ['pointerup','pointercancel','pointerleave'].forEach(n=>bar.addEventListener(n,stopN));
  bar.addEventListener('click',async e=>{e.stopPropagation();const t=e.target.closest('button');if(!t||!t.dataset.a||!MM.ed)return;const ed=MM.ed,a=t.dataset.a;
    if(a==='zin')ed.dist=clamp(ed.dist*.8,2,60);else if(a==='zout')ed.dist=clamp(ed.dist*1.25,2,60);
    else if(a==='mfp')mmEdMode('fp');else if(a==='mtp')mmEdMode('tp');
    else if(a==='sel'){ed.sel=ed.sel==='t'?'c':'t';syncSel()}
    else if(a==='prev'){ed.prev=!ed.prev;const fp=ed.mode==='fp';ed.box.visible=fp&&!ed.prev;ed.cbox.visible=ed.tbox.visible=ed.line.visible=!fp&&!ed.prev;camera.fov=ed.prev&&fp?72:60;camera.updateProjectionMatrix();$('edprev').textContent=ed.prev?'برگشت به ویرایش':'پیش‌نمایش'}
    else if(a==='cancel')mmEdEnd();
    else if(a==='save'){const p=ed.box.position,cp=ed.cbox.position,tp=ed.tbox.position,r=v=>+v.toFixed(3);
      ed.rec.opts.eye=[r(p.x),r(p.y),r(p.z)];ed.rec.opts.cam3={p:[r(cp.x),r(cp.y),r(cp.z)],t:[r(tp.x),r(tp.y),r(tp.z)]};
      try{await MDB.putMeta(ed.rec)}catch(x){}delete MM.carMI[ed.rec.id];mmEdEnd();toast('دید اول‌شخص و سوم‌شخص ذخیره شد',2.5)}});
  return d}
function mmEdCam(){const ed=MM.ed;if(!ed)return;const c=ed.c;c.g.updateMatrixWorld(true);
  const cp=ed.cbox.position,tp=ed.tbox.position,ln=ed.line.geometry.attributes.position;ln.setXYZ(0,cp.x,cp.y,cp.z);ln.setXYZ(1,tp.x,tp.y,tp.z);ln.needsUpdate=true;
  if(ed.prev){
    if(ed.mode==='fp'){const p=ed.box.position,e=c.g.localToWorld(p.clone()),f=c.g.localToWorld(p.clone().add(V3(0,0,5)));camera.position.copy(e);camera.lookAt(f)}
    else{const B=Math.max(.8,tp.z-cp.z),Hh=cp.y-tp.y-.3,e=c.g.localToWorld(V3(tp.x,tp.y+Hh+.3,tp.z-B)),f=c.g.localToWorld(tp.clone());camera.position.copy(e);camera.lookAt(f)}}
  else{const t=c.g.localToWorld(V3(0,ed.M.H*.45,0)),cpch=Math.cos(ed.pitch);camera.position.set(t.x+Math.sin(ed.yaw)*cpch*ed.dist,t.y+Math.sin(ed.pitch)*ed.dist,t.z+Math.cos(ed.yaw)*cpch*ed.dist);camera.lookAt(t)}
  const f3=v=>v.x.toFixed(2)+' , '+v.y.toFixed(2)+' , '+v.z.toFixed(2);
  $('edtop').textContent=ed.mode==='fp'?(ed.prev?'پیش‌نمایش اول‌شخص — از جای باکس قرمز':'باکس قرمز = چشم راننده. بکشش یا با دکمه‌ها جابه‌جا کن. ('+f3(ed.box.position)+')')
   :(ed.prev?'پیش‌نمایش سوم‌شخص — همون زاویه پیش‌فرض بازی':'باکس آبی = دوربین، باکس زرد = جایی که دوربین بهش نگاه می‌کنه. هر کدوم رو بکش یا از دکمه‌ها جابه‌جا کن.')}
async function mmEdStart(rec){closePanels();toast('در حال بارگذاری…',3);
  try{const mi=await mmCarMI(rec),M=MODS[mi],p=curPos(),a=cam.yaw,x=p.x+Math.sin(a)*9,z=p.z+Math.cos(a)*9;
    const c=makeCar(mi,0x8899aa);place(c,x,z,a+PI);c.type='parked';c.locked=true;c.pos.y=MM.on?mmGround(x,z,p.y,1.5):0;
    const mk=(col,sx,sy,sz,op)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthTest:false}));m.renderOrder=999;return m};
    const box=mk(0xff2020,.3,.22,.3,.8),ar=new THREE.Mesh(new THREE.ConeGeometry(.09,.3,8),box.material);ar.rotation.x=PI/2;ar.position.z=.28;ar.renderOrder=999;box.add(ar);box.position.set(M.eye[0],M.eye[1],M.eye[2]);
    const c3=(rec.opts.cam3&&rec.opts.cam3.p&&rec.opts.cam3.t)?rec.opts.cam3:CAM3D;
    const cbox=mk(0x2a8bff,.45,.32,.45,.85),tbox=mk(0xffd21f,.3,.3,.3,.9);cbox.position.set(c3.p[0],c3.p[1],c3.p[2]);tbox.position.set(c3.t[0],c3.t[1],c3.t[2]);
    const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));const line=new THREE.Line(lg,new THREE.LineBasicMaterial({color:0xffffff,depthTest:false}));line.renderOrder=998;line.frustumCulled=false;
    c.g.add(box,cbox,tbox,line);
    MM.ed={rec,M,c,box,cbox,tbox,line,mode:'fp',sel:'c',yaw:c.h+PI*.65,pitch:.25,dist:Math.max(6,M.len*1.6),prev:false,drag:false};
    const ui=mmEdUI();ui.style.display='block';menuOpen=true;mmEdMode('fp');camera.fov=60;camera.updateProjectionMatrix();
  }catch(err){toast('خطا: '+(err.message||err),4)}}
function mmEdEnd(){const ed=MM.ed;if(!ed)return;removeV(ed.c);[ed.box,ed.cbox,ed.tbox].forEach(b=>{b.geometry.dispose();b.material.dispose()});ed.line.geometry.dispose();MM.ed=null;if(EDUI)EDUI.style.display='none';
  camera.fov=60;camera.updateProjectionMatrix();MM.view='manage';MM.msg='';mmRender();openPanel('modp')}
/* ---- size preview (separate scene, reference person/car, grid, live dimensions) ---- */
let PVUI=null;
const PVD={scale:{d:1,k:'mul',t:'اندازه کلی'},size:{d:4,k:'mul',t:'اندازه (متر)'},len:{d:4.6,k:'add',st:.1,min:.5,t:'طول (متر)'},sx:{d:1,k:'mul',t:'عرض ×'},sy:{d:1,k:'mul',t:'ارتفاع ×'},sz:{d:1,k:'mul',t:'طول ×'},dy:{d:0,k:'add',st:.1,t:'ارتفاع از زمین (متر)'},rot:{d:0,k:'rot',t:'چرخش (درجه)'}};
const PVK={map:['scale','sx','sy','sz','dy','rot'],car:['len','sx','sy','sz','dy','rot'],obj:['size','sx','sy','sz','dy','rot']};
const pvGet=(o,k)=>o[k]===undefined?PVD[k].d:o[k];
function pvFmt(k,v){return k==='rot'?Math.round(v)+'°':(k==='dy'||k==='len')?v.toFixed(2):v>=100?v.toFixed(0):v.toFixed(2)}
function pvApply(k,dir){const pv=MM.pv;if(!pv)return;const o=pv.opts,d=PVD[k];let v=pvGet(o,k);
  if(d.k==='mul')v=clamp(v*Math.pow(1.05,dir),.001,1e6);else if(d.k==='add')v=Math.max(d.min===undefined?-1e4:d.min,v+dir*d.st);else v=((v+dir*15)%360+360)%360;
  o[k]=v;mmPvRefresh()}
function pvQuick(f){const pv=MM.pv;if(!pv)return;const k=PVK[pv.type][0],o=pv.opts;o[k]=Math.max(PVD[k].min||.001,pvGet(o,k)*f);mmPvRefresh()}
function pvPerson(){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:0xff7a18,transparent:true,opacity:.95,depthTest:false});
  const b=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,1.5,10),m);b.position.y=.75;const h=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),m);h.position.y=1.66;
  b.renderOrder=h.renderOrder=998;g.add(b,h);return g}
function pvCarRef(){const m=new THREE.MeshBasicMaterial({color:0x5ec8ff,transparent:true,opacity:.35,depthTest:false}),b=new THREE.Mesh(new THREE.BoxGeometry(1.9,1.4,4.6),m);b.position.y=.7;b.renderOrder=997;return b}
function mmPvRefresh(){const pv=MM.pv;if(!pv)return;
  if(pv.g)pv.scene.remove(pv.g);if(pv.grid){pv.scene.remove(pv.grid);pv.grid.geometry.dispose()}if(pv.refs)pv.scene.remove(pv.refs);
  const{g,bb}=mmFit(pv.root,pv.opts,pv.type);pv.g=g;pv.bb=bb;pv.scene.add(g);
  const W=bb.max.x-bb.min.x,H=bb.max.y-bb.min.y,D=bb.max.z-bb.min.z,mx=Math.max(W,H,D,.5),steps=[.5,1,2,5,10,20,50,100,200,500,1000,2000];let st=steps[steps.length-1];for(const s of steps)if(s>=mx/14){st=s;break}
  const S=Math.max(st*2,Math.ceil(mx*1.6/st/2)*st*2);pv.grid=new THREE.GridHelper(S,Math.round(S/st),0xffffff,0x7788aa);pv.grid.position.y=.02;pv.scene.add(pv.grid);
  const refs=new THREE.Group(),px=pv.type==='map'?0:bb.max.x+1.3;if(pv.mode!=='spawn'){const p=pvPerson();p.position.set(px,0,pv.type==='map'?0:bb.min.z+.5);refs.add(p);
  if(pv.type!=='car'){const c=pvCarRef();c.position.set(pv.type==='map'?5:bb.min.x-2.5,.7,0);refs.add(c)}}pv.scene.add(refs);pv.refs=refs;
  pv.cen=V3((bb.min.x+bb.max.x)/2,(bb.min.y+bb.max.y)/2,(bb.min.z+bb.max.z)/2);if(!pv.dist)pv.dist=mx*1.5+3;pv.mx=mx;
  pv.info='عرض '+W.toFixed(1)+' × ارتفاع '+H.toFixed(1)+' × طول '+D.toFixed(1)+' متر'+(pv.type==='map'?' — مساحت '+(W*D/1e4).toFixed(2)+' هکتار':'')+' | هر خونه شبکه = '+st+' متر | نارنجی = آدم ۱.۸ متری'+(pv.type!=='car'?'، آبی = ماشین':'');
  for(const k of PVK[pv.type]){const e=$('pv_'+k);if(e)e.textContent=pvFmt(k,pvGet(pv.opts,k))}}
function mmPvCam(){const pv=MM.pv;if(!pv)return;const c=pv.cam,cp=Math.cos(pv.pitch);c.aspect=innerWidth/innerHeight;c.near=Math.max(.02,pv.dist*.01);c.far=pv.dist*80+pv.mx*3;c.updateProjectionMatrix();
  c.position.set(pv.cen.x+Math.sin(pv.yaw)*cp*pv.dist,pv.cen.y+Math.sin(pv.pitch)*pv.dist,pv.cen.z+Math.cos(pv.yaw)*cp*pv.dist);c.lookAt(pv.cen);if(pv.mk){const k=clamp(pv.dist/40,1,40);pv.mk.scale.setScalar(k);pv.mk.rotation.y=pv.yaw0||0}const t=$('pvtop');if(t)t.textContent=pv.mode==='spawn'&&pv.mk?('نقطه اسپان: '+pv.mk.position.x.toFixed(1)+' , '+pv.mk.position.y.toFixed(1)+' , '+pv.mk.position.z.toFixed(1)+' — نشانگر قرمز رو بکش. دکمه‌های جهت مشخص می‌کنن پلیر رو به کدوم سمت بایسته.'):(pv.info||'')}
function mmPvUI(){if(PVUI)return PVUI;
  const d=document.createElement('div');d.id='pvui';d.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:9500;display:none;direction:rtl;color:#fff;font-family:inherit';
  d.innerHTML='<div id="pvpad" style="position:absolute;left:0;top:0;right:0;bottom:0;touch-action:none"></div><div id="pvtop" style="position:absolute;top:8px;left:8px;right:8px;text-align:center;font-size:13px;pointer-events:none;text-shadow:0 1px 3px #000,0 0 6px #000"></div><div id="pvbar" style="position:absolute;left:0;right:0;bottom:0;max-height:46vh;overflow:auto;padding:8px;background:#000c"></div>';
  document.body.appendChild(d);PVUI=d;
  const pad=d.querySelector('#pvpad'),ptr=new Map();let lp=0;const pin=()=>{const a=[...ptr.values()];return Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};
  pad.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();try{pad.setPointerCapture(e.pointerId)}catch(x){}ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});if(ptr.size===2)lp=pin();const pv=MM.pv;if(pv){pv.dragMk=false;if(pv.mode==='spawn'&&pv.mk&&ptr.size===1){const v=pv.mk.getWorldPosition(new THREE.Vector3()).project(pv.cam),sx=(v.x+1)/2*innerWidth,sy=(1-v.y)/2*innerHeight;pv.dragMk=Math.hypot(e.clientX-sx,e.clientY-sy)<90}}});
  pad.addEventListener('pointermove',e=>{e.stopPropagation();const pv=MM.pv,pt=ptr.get(e.pointerId);if(!pv||!pt)return;const dx=e.clientX-pt.x,dy=e.clientY-pt.y;pt.x=e.clientX;pt.y=e.clientY;
    if(ptr.size>=2){const n=pin();if(lp)pv.dist=clamp(pv.dist*lp/n,.5,pv.mx*40+20);lp=n;return}
    if(pv.dragMk){const rc=new THREE.Raycaster();rc.setFromCamera({x:e.clientX/innerWidth*2-1,y:-(e.clientY/innerHeight)*2+1},pv.cam);let x=pv.mk.position.x,z=pv.mk.position.z,y=pv.mk.position.y;
      for(let it=0;it<3;it++){const pl=new THREE.Plane(new THREE.Vector3(0,1,0),-y),hp=new THREE.Vector3();if(!rc.ray.intersectPlane(pl,hp))return;x=clamp(hp.x,pv.bb.min.x,pv.bb.max.x);z=clamp(hp.z,pv.bb.min.z,pv.bb.max.z);y=mmGround(x,z,0,0,true)}
      pv.mk.position.set(x,y,z);return}
    pv.yaw-=dx*.008;pv.pitch=clamp(pv.pitch+dy*.006,-.2,1.5)});
  const up=e=>{e.stopPropagation();ptr.delete(e.pointerId);lp=0;if(MM.pv)MM.pv.dragMk=false};pad.addEventListener('pointerup',up);pad.addEventListener('pointercancel',up);
  const bar=d.querySelector('#pvbar');let rep=0;const stop=()=>{if(rep){clearInterval(rep);rep=0}};
  bar.addEventListener('pointerdown',e=>{e.stopPropagation();const t=e.target.closest('button[data-p]');if(!t)return;stop();const k=t.dataset.p,dr=+t.dataset.d;pvApply(k,dr);rep=setInterval(()=>pvApply(k,dr),80)});
  ['pointerup','pointercancel','pointerleave'].forEach(n=>bar.addEventListener(n,stop));
  bar.addEventListener('click',async e=>{e.stopPropagation();const t=e.target.closest('button');if(!t||!MM.pv)return;
    if(t.dataset.q){pvQuick(+t.dataset.q)}
    else if(t.dataset.z){const pv=MM.pv;pv.dist=clamp(pv.dist*(+t.dataset.z),.5,pv.mx*40+20)}
    else if(t.dataset.a==='yawm'&&MM.pv)MM.pv.yaw0=(MM.pv.yaw0||0)-PI/12;else if(t.dataset.a==='yawp'&&MM.pv)MM.pv.yaw0=(MM.pv.yaw0||0)+PI/12;
    else if(t.dataset.a==='ctr'&&MM.pv&&MM.pv.mk){const pv=MM.pv;pv.mk.position.set(0,mmGround(0,0,0,0,true),0)}
    else if(t.dataset.a==='ok')mmPvEnd(true);else if(t.dataset.a==='cancel')mmPvEnd(false)});
  return d}
async function mmPvStart(rec,mode){const p=MM.pending,type=rec?rec.type:p.type,opts=Object.assign({},rec?rec.opts:p.opts),spawnMode=mode==='spawn';
  MM.msg='در حال بارگذاری پیش‌نمایش…';mmRender();let root;
  try{root=await(rec?mmLoadRoot(rec):ModGLB.load(p.files))}catch(e){MM.msg='خطا: '+(e.message||e);mmRender();return}
  MM.msg='';closePanels();const sc=new THREE.Scene();sc.background=new THREE.Color(0x9ccff0);sc.add(new THREE.HemisphereLight(0xffffff,0x667788,1.25));const dl=new THREE.DirectionalLight(0xffffff,.9);dl.position.set(60,120,40);sc.add(dl);
  MM.pv={rec,type,opts,root,scene:sc,cam:new THREE.PerspectiveCamera(55,1,.1,1000),yaw:.8,pitch:spawnMode?.95:.45,dist:0,cen:V3(0,0,0),mx:10,g:null,grid:null,refs:null,mode:spawnMode?'spawn':'size',mk:null,yaw0:0,dragMk:false};
  const ui=mmPvUI(),bs='background:#2a6bb5;color:#fff;border:0;border-radius:9px;padding:9px 12px;font:700 14px inherit;font-family:inherit;touch-action:none;user-select:none',
   rows=PVK[type].map(k=>'<div style="display:flex;align-items:center;gap:6px;margin:4px 0"><span style="flex:1;font-size:13px">'+PVD[k].t+'</span><button style="'+bs+'" data-p="'+k+'" data-d="-1">−</button><b id="pv_'+k+'" style="min-width:64px;text-align:center;font-size:14px"></b><button style="'+bs+'" data-p="'+k+'" data-d="1">+</button></div>').join('');
  ui.querySelector('#pvbar').innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px"><button style="'+bs+';background:#555" data-q="0.1">÷۱۰</button><button style="'+bs+';background:#555" data-q="0.5">÷۲</button><button style="'+bs+';background:#555" data-q="2">×۲</button><button style="'+bs+';background:#555" data-q="10">×۱۰</button><button style="'+bs+';background:#555" data-z="0.75">زوم +</button><button style="'+bs+';background:#555" data-z="1.33">زوم −</button></div>'+rows+
   '<div style="display:flex;gap:8px;margin-top:6px"><button style="'+bs+';background:#2f9a55;flex:1" data-a="ok">تأیید</button><button style="'+bs+';background:#b53030;flex:1" data-a="cancel">انصراف</button></div>';
  if(spawnMode){ui.querySelector('#pvbar').innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px"><button style="'+bs+';background:#555" data-a="yawm">جهت ⟲</button><button style="'+bs+';background:#555" data-a="yawp">جهت ⟳</button><button style="'+bs+';background:#555" data-a="ctr">مرکز مپ</button><button style="'+bs+';background:#555" data-z="0.75">زوم +</button><button style="'+bs+';background:#555" data-z="1.33">زوم −</button></div><div style="display:flex;gap:8px"><button style="'+bs+';background:#2f9a55;flex:1" data-a="ok">ذخیره نقطه اسپان</button><button style="'+bs+';background:#b53030;flex:1" data-a="cancel">انصراف</button></div>'}
  ui.style.display='block';menuOpen=true;mmPvRefresh();
  if(spawnMode){mmBusy('آماده‌سازی زمین…');await new Promise(r=>setTimeout(r,30));try{const bk=await mmBake(MM.pv.g,MM.pv.bb,false);MM.pv.T=bk.T;MM.T=bk.T;bk.T.base=0}catch(e){}mmBusy(null);
    const sw=opts.spawn,sx=sw?sw.x:0,sz=sw?sw.z:0,m=new THREE.Group(),mt=new THREE.MeshBasicMaterial({color:0xff2020,transparent:true,opacity:.85,depthTest:false});
    const pil=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,4,10),mt);pil.position.y=2;const ball=new THREE.Mesh(new THREE.SphereGeometry(.45,12,10),mt);ball.position.y=4.2;
    const ar=new THREE.Mesh(new THREE.ConeGeometry(.35,1.3,10),mt);ar.rotation.x=PI/2;ar.position.set(0,.3,1.4);const per=pvPerson();m.add(pil,ball,ar,per);m.children.forEach(c=>{c.renderOrder=999});
    m.position.set(sx,mmGround(sx,sz,0,0,true),sz);MM.pv.mk=m;MM.pv.yaw0=sw?(sw.yaw||0):0;MM.pv.scene.add(m);MM.pv.cen=V3(sx,m.position.y,sz)}}
function mmPvEnd(ok){const pv=MM.pv;if(!pv)return;MM.pv=null;if(pv.mode==='spawn'){MM.T=null;if(pv.mk)pv.scene.remove(pv.mk)}if(PVUI)PVUI.style.display='none';pv.scene.remove(pv.g);if(pv.grid)pv.grid.geometry.dispose();
  const finish=async()=>{if(ok&&pv.mode==='spawn'&&pv.rec&&pv.mk){pv.rec.opts.spawn={x:+pv.mk.position.x.toFixed(2),z:+pv.mk.position.z.toFixed(2),yaw:+(pv.yaw0||0).toFixed(3)};try{await MDB.putMeta(pv.rec)}catch(x){}MM.msg='نقطه اسپان ذخیره شد'}else if(ok){if(pv.rec){Object.assign(pv.rec.opts,pv.opts);try{await MDB.putMeta(pv.rec)}catch(x){}delete MM.carMI[pv.rec.id];MM.msg='اندازه ذخیره شد'}else if(MM.pending){Object.assign(MM.pending.opts,pv.opts);MM.msg='اندازه‌ها اعمال شد'}}else MM.msg='';
    if(!pv.rec&&MM.pending)MM.view='import';else MM.view='manage';mmRender();openPanel('modp')};finish()}
function mmTick(dt){if(!MM.on)return;
  {const cp=curPos();if(MM.sp&&(cp.y<-8||cp.x<MM.b.x0-25||cp.x>MM.b.x1+25||cp.z<MM.b.z0-25||cp.z>MM.b.z1+25)){teleport(MM.sp.x,MM.sp.z);toast('از مپ افتادی — برگشتی به نقطه شروع',3)}}
  for(const s of shops)s.mk.visible=false;
  for(const k in MS){MS[k].mk.visible=false;MS[k].lb.visible=false}cpMark.forEach(m=>{m.visible=false});
  for(let i=V.length-1;i>=0;i--)if(V[i].rm)removeV(V[i]);
  const p=curPos();for(let i=NPC.length-1;i>=0;i--){const n=NPC[i];if(n.state==='walk'&&Math.hypot(n.hm.g.position.x-p.x,n.hm.g.position.z-p.z)>150)removeNPC(n)}}
function mmFindSpawn(){for(let r=0;r<=80;r+=4){for(let k=0;k<(r?12:1);k++){const a=k/12*PI*2,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(x<MM.b.x0+3||x>MM.b.x1-3||z<MM.b.z0+3||z>MM.b.z1-3)continue;const o={x:0,z:0,hit:0};pushOut(x,z,3,o);if(o.hit)continue;if(MM.T){const T=MM.T,ci=Math.floor((z-T.gz0)/T.cs)*T.nx+Math.floor((x-T.gx0)/T.cs);if(!(T.L0[ci]===T.L0[ci]))continue}return{x,z}}}return{x:0,z:0}}
let MMLOAD=null;
function mmBusy(txt){if(!MMLOAD){const d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:9400;background:#000b;color:#fff;display:none;align-items:center;justify-content:center;flex-direction:column;font:700 17px inherit;font-family:inherit;direction:rtl;text-align:center;padding:20px';document.body.appendChild(d);MMLOAD=d}
  if(txt===null){MMLOAD.style.display='none';return}MMLOAD.style.display='flex';MMLOAD.innerHTML='<div>'+mmEsc(txt)+'</div><div style="width:min(60vw,260px);height:5px;background:#ffffff30;border-radius:3px;margin-top:14px;overflow:hidden"><div style="height:100%;width:40%;background:#2DD4BF;border-radius:3px;animation:mmslide 1s linear infinite"></div></div><style>@keyframes mmslide{0%{margin-left:-40%}100%{margin-left:100%}}</style>'}
async function mmEnterMap(rec,files,root){
  if(MM.busy)return;if(player.mode!=='foot'&&player.mode!=='car'){MM.msg='اول از جنگنده/هلیکوپتر پیاده شو';mmRender();return}
  MM.busy=true;closePanels();menuOpen=true;mmBusy('خواندن مدل مپ…');await new Promise(r=>setTimeout(r,30));
  try{if(!root)root=await mmLoadRoot(rec,files)}catch(e){MM.busy=false;mmBusy(null);menuOpen=false;MM.msg='خطا: '+(e.message||e);MM.view='manage';mmRender();openPanel('modp');return}
  try{
  mmClearObjs();if(MM.on)mmLeaveMap(true);
  const o=rec.opts,{g,bb}=mmFit(root,o,'map'),q=GFXQ[SET.gfx]||GFXQ.mid;
  g.traverse(m=>{if(!m.isMesh)return;const b=new THREE.Box3().setFromObject(m),sx=b.max.x-b.min.x,sy=b.max.y-b.min.y,sz=b.max.z-b.min.z;m.receiveShadow=true;m.castShadow=q.shadow&&Math.max(sx,sz)<60&&sy>.5&&sx*sz<2500});
  mmBusy('ساخت زمین و برخورد…');await new Promise(r=>setTimeout(r,30));const bake=await mmBake(g,bb,o.col!==false),cols=bake.cols;
  if(o.ground===true){const gm=new THREE.Mesh(new THREE.PlaneGeometry(6000,6000),new THREE.MeshLambertMaterial({color:0x56684a}));gm.rotation.x=-PI/2;gm.position.y=-.05;gm.receiveShadow=true;g.add(gm)}
  MM.b={x0:bb.min.x,x1:bb.max.x,z0:bb.min.z,z1:bb.max.z};
  const pc=(player.mode==='car'&&player.car)?player.car:null;
  MM.stash={V:V.filter(c=>c!==pc),NPC:NPC.slice(),AIR:AIR.slice()};
  MM.stash.V.forEach(c=>{c.g.visible=false});MM.stash.NPC.forEach(n=>{n.hm.g.visible=false});MM.stash.AIR.forEach(a=>{a.g.visible=false});
  V.length=0;if(pc)V.push(pc);NPC.length=0;AIR.length=0;
  MM.colSave=colliders.slice();colliders.length=0;cols.forEach(c=>colliders.push(c));CGN=-1;
  MM.group=g;scene.add(g);WORLDOBJ.forEach(w=>{w.visible=false});
  MM.fog={n:scene.fog.near,f:scene.fog.far,cf:camera.far};const diag=Math.hypot(bb.max.x-bb.min.x,bb.max.z-bb.min.z);
  scene.fog.far=clamp(diag*.8,310,900);scene.fog.near=scene.fog.far*.35;camera.far=scene.fog.far+60;camera.updateProjectionMatrix();
  bake.T.base=(o.ground===true)?0:-1000;if(wanted>0)setWanted(0);MM.T=bake.T;MM.on=true;let sp=null;const sw=o.spawn;
  if(sw&&sw.x>=MM.b.x0&&sw.x<=MM.b.x1&&sw.z>=MM.b.z0&&sw.z<=MM.b.z1){const q={x:0,z:0,hit:0};pushOut(sw.x,sw.z,.6,q);if(!q.hit)sp={x:sw.x,z:sw.z}}
  const usedSw=!!sp;if(!sp)sp=mmFindSpawn();MM.sp=sp;START.x=sp.x;START.z=sp.z;teleport(sp.x,sp.z);
  if(usedSw&&sw.yaw!==undefined){cam.yaw=sw.yaw;player.facing=sw.yaw;if(pc)pc.h=sw.yaw}
  MM.traffic=Math.max(0,Math.min(80,o.traffic|0));MM.npc=Math.max(0,Math.min(80,o.npc|0));
  for(let i=0;i<MM.npc;i++)addNPC(false);for(let i=0;i<MM.traffic;i++)addTraffic(false);
  MM.busy=false;MM.msg='';mmBusy(null);closePanels();toast('وارد مپ «'+rec.name+'» شدی — برای برگشت: تنظیمات ← بازگشت به شهر',4);
  }catch(e){MM.busy=false;mmBusy(null);menuOpen=false;MM.msg='خطا در ساخت مپ: '+(e.message||e);try{if(MM.on)mmLeaveMap(true)}catch(x){}MM.view='manage';mmRender();openPanel('modp')}}
function mmLeaveMap(silent){if(!MM.on)return;mmClearObjs();
  const pc=(player.mode==='car'&&player.car)?player.car:null;
  for(const c of V.slice())if(c!==pc)removeV(c);for(const n of NPC.slice())removeNPC(n);for(const a of AIR.slice())removeAir(a);
  if(MM.group){scene.remove(MM.group);MM.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}});MM.group=null}
  colliders.length=0;if(MM.colSave)MM.colSave.forEach(b=>colliders.push(b));CGN=-1;MM.colSave=null;
  WORLDOBJ.forEach(w=>{w.visible=true});
  const s=MM.stash;MM.stash=null;if(s){s.V.forEach(c=>{c.g.visible=true;V.push(c)});s.NPC.forEach(n=>{n.hm.g.visible=true;NPC.push(n)});s.AIR.forEach(a=>{a.g.visible=true;AIR.push(a)})}
  if(MM.fog){scene.fog.near=MM.fog.n;scene.fog.far=MM.fog.f;camera.far=MM.fog.cf;camera.updateProjectionMatrix();MM.fog=null}
  if(pc){pc.tp=pc.tr=0;pc.tInit=0;pc.pos.y=0}START.x=START0.x;START.z=START0.z;MM.T=null;MM.on=false;MM.traffic=MM.npc=0;MM.b={x0:-1e5,x1:1e5,z0:-1e5,z1:1e5};
  if(!silent){teleport(START.x,START.z);toast('برگشتی به شهر',2.5)}}
function mmRender(){const b=$('mbody');if(!b)return;
  let h='<div class="gt">'+(MM.view==='spawn'?'Mod Manager — اسپان':'Mod Manager')+'</div>';
  if(MM.msg)h+='<div class="gr" style="color:#fbbf24">'+mmEsc(MM.msg)+'</div>';
  const inp=(k,t,v,st)=>'<div class="gs2" style="align-items:center"><span style="min-width:120px;font-size:13px">'+t+'</span><input type="number" step="'+(st||1)+'" data-o="'+k+'" value="'+v+'"></div>';
  if(MM.view==='import'&&MM.pending){const p=MM.pending,o=p.opts;
    h+='<div class="gr">نام</div><div class="gs2"><input data-o="name" value="'+mmEsc(p.name)+'"></div>';
    h+='<div class="gr">این فایل چیه؟</div><div class="gs2">'+['map','car','obj'].map(t=>'<button data-m="type" data-v="'+t+'"'+(p.type===t?' class="on"':'')+'>'+MMT[t]+'</button>').join('')+'</div>';
    const rot='<div class="gr">چرخش</div><div class="gs2">'+[0,90,180,270].map(v=>'<button data-m="rot0" data-v="'+v+'"'+((o.rot||0)===v?' class="on"':'')+'>'+v+'°</button>').join('')+'</div>';
    const tg=(k,t)=>{const on=k==='ground'?o.ground===true:o[k]!==false;return'<button data-m="tog" data-k="'+k+'"'+(on?' class="on"':'')+'>'+t+': '+(on?'روشن':'خاموش')+'</button>'};
    if(p.type==='map'){h+=inp('scale','اندازه (ضریب)',o.scale,.1)+inp('dy','ارتفاع زمین (متر)',o.dy||0,.5)+rot+tg('ground','زمین تخت زیر مپ (فقط اگه مپ زمین نداره)')+tg('col','برخورد با ساختمان‌ها')+inp('traffic','ترافیک (تعداد ماشین، ۰ = بدون)',o.traffic)+inp('npc','NPC (تعداد آدم، ۰ = بدون)',o.npc)}
    else if(p.type==='car'){h+=inp('len','طول ماشین (متر)',o.len,.1)+inp('vmax','سرعت نهایی',o.vmax)+rot}
    else{h+=inp('size','اندازه (متر)',o.size,.5)+rot+tg('col','برخورد')}
    h+='<button data-m="pv" style="background:#7c3aed">پیش‌نمایش و تنظیم اندازه (با آدم و ماشین مرجع)</button><button data-m="ok">'+(p.type==='map'?'افزودن و ورود به مپ':p.type==='car'?'افزودن ماشین':'افزودن آبجکت')+'</button><button data-m="cancel" class="gx">لغو</button>'}
  else{
    if(MM.view==='manage')h+='<button data-m="pick">افزودن مد (انتخاب فایل glb / gltf)</button>';
    if(MM.on)h+='<button data-m="city" class="gx2">بازگشت به شهر</button>';
    const L=MM.list.filter(r=>MM.view==='manage'||r.type!=='map');
    if(!L.length)h+='<div class="gr">'+(MM.view==='manage'?'هنوز مدی اضافه نکردی':'هنوز ماشین یا آبجکتی اضافه نکردی')+'</div>';
    for(const r of L){const mb=(r.size/1048576).toFixed(1);
      h+='<div class="gr">'+mmEsc(r.name)+' — '+MMT[r.type]+(MM.view==='manage'?' ('+mb+' MB)':'')+'</div><div class="gs2">';
      if(r.type==='map')h+='<button data-m="enter" data-id="'+r.id+'">ورود به مپ</button>'+(MM.view==='manage'?'<button data-m="spawned" data-id="'+r.id+'">تنظیم نقطه اسپان</button>':'');
      else h+='<button data-m="spawn" data-id="'+r.id+'">'+(r.type==='car'?'اسپان':'قرار دادن')+'</button>';
      if(MM.view==='manage'){h+='<button data-m="pvrec" data-id="'+r.id+'">پیش‌نمایش اندازه</button>';if(r.type==='car')h+='<button data-m="edit" data-id="'+r.id+'">تنظیم دید اول‌شخص / سوم‌شخص</button>';if(r.type!=='map')h+='<button data-m="rot" data-id="'+r.id+'">چرخش ۹۰°</button>';h+='<button data-m="del" data-id="'+r.id+'" class="gx2">حذف</button>'}
      h+='</div>'}
    if(MM.view==='spawn'&&MM.list.some(r=>r.type==='obj'))h+='<button data-m="clr" class="gx">پاک کردن آبجکت‌های گذاشته‌شده</button>';
    h+='<button data-m="close" class="gx">بستن</button>'}
  b.innerHTML=h}
function mmPick(){const fi=document.createElement('input');fi.type='file';fi.multiple=true;fi.style.display='none';document.body.appendChild(fi);
  fi.onchange=async()=>{const fl=[...fi.files];fi.remove();if(!fl.length)return;MM.msg='در حال خواندن فایل…';mmRender();
    try{const files=[];for(const f of fl)files.push({name:f.name,buf:await f.arrayBuffer()});
      const m=files.find(f=>/\.glb$/i.test(f.name))||files.find(f=>/\.gltf$/i.test(f.name));
      if(!m){MM.msg='فایل glb یا gltf انتخاب کن';mmRender();return}
      MM.pending={files,name:m.name.replace(/\.[^.]+$/,''),type:'map',opts:{scale:1,rot:0,dy:0,ground:false,col:true,traffic:0,npc:0,len:4.6,vmax:45,size:4}};MM.msg='';MM.view='import';mmRender()}
    catch(e){MM.msg='خطا در خواندن فایل';mmRender()}};
  fi.click()}
async function mmImportOk(){const p=MM.pending;if(!p)return;MM.msg='در حال بررسی فایل…';mmRender();let root;
  try{root=await ModGLB.load(p.files)}catch(e){MM.msg='خطا: '+(e.message||e);mmRender();return}
  const meta={id:'m'+Date.now().toString(36),name:p.name||'بدون نام',type:p.type,opts:Object.assign({},p.opts),size:p.files.reduce((s,f)=>s+f.buf.byteLength,0),t:Date.now()};
  try{await MDB.put(meta,p.files)}catch(e){MM.msg='ذخیره نشد (حافظه پر شده؟)';mmRender();return}
  MM.list.push(meta);MM.pending=null;MM.view='manage';
  if(meta.type==='map')await mmEnterMap(meta,null,root);
  else{MM.msg=meta.type==='car'?'ماشین اضافه شد. توی تنظیمات کد modmanager رو بزن تا اسپانش کنی.':'آبجکت اضافه شد. توی تنظیمات کد modmanager رو بزن تا بذاریش.';mmRender()}}
$('modp').addEventListener('input',e=>{const t=e.target,p=MM.pending;if(!p||!t.dataset||!t.dataset.o)return;if(t.dataset.o==='name')p.name=t.value;else p.opts[t.dataset.o]=+t.value});
$('modp').addEventListener('click',async e=>{const t=e.target.closest('[data-m]');if(!t)return;const a=t.dataset.m,id=t.dataset.id,rec=id&&MM.list.find(r=>r.id===id);
  if(a==='close'){closePanels();return}
  if(a==='pick')mmPick();
  else if(a==='city'){closePanels();mmLeaveMap();saveGame()}
  else if(a==='type'){MM.pending.type=t.dataset.v;mmRender()}
  else if(a==='rot0'){MM.pending.opts.rot=+t.dataset.v;mmRender()}
  else if(a==='tog'){const o=MM.pending.opts,k=t.dataset.k;o[k]=k==='ground'?!(o.ground===true):o[k]===false;mmRender()}
  else if(a==='cancel'){MM.pending=null;MM.view='manage';MM.msg='';mmRender()}
  else if(a==='ok')mmImportOk();
  else if(a==='enter'&&rec)mmEnterMap(rec);
  else if(a==='edit'&&rec)mmEdStart(rec);
  else if(a==='pv')mmPvStart(null);
  else if(a==='pvrec'&&rec)mmPvStart(rec);
  else if(a==='spawned'&&rec)mmPvStart(rec,'spawn');
  else if(a==='spawn'&&rec){closePanels();toast('در حال بارگذاری…',3);try{if(rec.type==='car'){const mi=await mmCarMI(rec);spawnCheatCar(mi,false)}else await mmSpawnObj(rec)}catch(err){toast('خطا: '+(err.message||err),4)}}
  else if(a==='rot'&&rec){rec.opts.rot=((rec.opts.rot||0)+90)%360;await MDB.putMeta(rec);delete MM.carMI[rec.id];MM.msg='چرخش: '+rec.opts.rot+'° — دوباره اسپان کن';mmRender()}
  else if(a==='del'&&rec){await MDB.del(rec.id);MM.list=MM.list.filter(r=>r!==rec);delete MM.carMI[rec.id];mmRender()}
  else if(a==='clr'){mmClearObjs();toast('آبجکت‌ها پاک شدن',1.5)}});
function closePanels(){menuOpen=false;['settings','cheat','garage','modp'].forEach(i=>$(i).style.display='none')}
function openPanel(id){menuOpen=true;['settings','cheat','garage','modp'].forEach(i=>$(i).style.display=i===id?'block':'none');}
const POLNAME={easy:'آسون',medium:'متوسط',hard:'سخت'};
function buildSettings(){$('sbody').innerHTML='<div class="gt">تنظیمات</div>'+
  '<button data-s="shake">لرزش دوربین: '+(SET.shake?'روشن':'خاموش')+'</button>'+
  '<div class="gr">سختی پلیس</div><div class="gs2">'+['easy','medium','hard'].map(k=>'<button data-s="pol" data-v="'+k+'"'+(SET.pol===k?' class="on"':'')+'>'+POLNAME[k]+'</button>').join('')+'</div>'+
  '<div class="gr">کیفیت گرافیک</div><div class="gs2">'+['low','mid','high'].map(k=>'<button data-s="gfx" data-v="'+k+'"'+(SET.gfx===k?' class="on"':'')+'>'+GFXN[k]+'</button>').join('')+'</div>'+
  '<button data-s="mm">Mod Manager</button>'+(MM.on?'<button data-s="city" class="gx2">بازگشت به شهر</button>':'')+
  '<div class="gr">کد چیت</div><div class="gs2"><input id="cc" placeholder="چیت کد" autocomplete="off"><button data-s="code">ثبت</button></div>'+
  (()=>{const sl=(k,t)=>'<div class="gs2" style="align-items:center;gap:8px"><span style="min-width:54px">'+t+'</span><input type="range" min="0" max="100" value="'+SET[k]+'" data-r="'+k+'" style="flex:1"><span id="v_'+k+'" style="min-width:26px">'+SET[k]+'</span></div>';return '<div class="gr">تمرکز ایم جنگنده (وقتی کسی دنبالت نیست)</div>'+sl('aimCar','ماشین')+sl('aimNpc','آدم')+sl('aimBld','ساختمان')})()+'<button data-s="close" class="gx">ادامه بازی</button>'}
$('sbody').addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.r){SET[t.dataset.r]=+t.value;const l=$('v_'+t.dataset.r);if(l)l.textContent=t.value;saveGame()}});
$('settings').addEventListener('click',e=>{const t=e.target.closest('[data-s]');if(!t)return;const a=t.dataset.s;
  if(a==='close'){closePanels();saveGame();return}
  if(a==='shake'){SET.shake=!SET.shake;if(!SET.shake)shake=0}
  else if(a==='pol'){SET.pol=t.dataset.v;toast('پلیس: '+POLNAME[SET.pol],2)}
  else if(a==='gfx'){SET.gfx=t.dataset.v;applyGfx();toast('گرافیک: '+GFXN[SET.gfx],2)}
  else if(a==='mm'){MM.view='manage';MM.msg='';mmRender();openPanel('modp');return}
  else if(a==='city'){closePanels();mmLeaveMap();saveGame();return}
  else if(a==='code'){const v=($('cc').value||'').trim();if(v.toLowerCase()==='modmanager'){MM.view='spawn';MM.msg='';mmRender();openPanel('modp');return}if(v.toLowerCase()==='modmenu'){CH.on=true;$('bCheat').style.display='flex';toast('منوی چیت فعال شد',2.5);saveGame();closePanels();return}else toast('کد اشتباهه',2)}
  saveGame();buildSettings()});
bind('bSet',()=>{buildSettings();openPanel('settings')});
bind('bCheat',()=>{buildCheat();openPanel('cheat')});
/* cheat helpers */
function cheatOff(){for(const k of['god','carGod','vis','noPol','anti','fly','flyCar','noclip','ammo','expl','jump','freeze'])CH[k]=false;CH.spd=1;CH.cspd=1}
function setWanted(n){wanted=n;evadeT=0;drawStars();if(!n)for(const c of V)if(c.type==='police')c.type='cooldown'}
function curPos(){return player.mode==='car'&&player.car?player.car.pos:(player.mode==='jet'&&player.jet?player.jet.pos:player.pos)}
function spawnCheatCar(mi,police){const p=curPos(),a=cam.yaw,x=p.x+Math.sin(a)*9,z=p.z+Math.cos(a)*9,c=police?makeCar(0,0xf2f2f2,true):makeCar(mi,pick(COLS));place(c,x,z,a);c.type='parked';c.locked=false;if(police){c.hpMax=c.hp=carHP(c.model)}c.g.position.y=0;toast('ماشین ساخته شد',1.5)}
function teleport(x,z){const c=player.mode==='car'&&player.car,gy=MM.on?mmGround(x,z,0,0,true):0;if(c){c.pos.set(x,gy,z);c.vx=c.vz=c.v=0;c.tInit=0}else{player.pos.set(x,.08+gy,z)}}
function explodeAt(p){emit('fire',p,16,7,3,.5,.8,-2);emit('smoke',p,8,4,3,.9,1.6,-1);emit('spark',p,12,9,3,.07,.6,8);sfxBoom(camDist(p));if(camDist(p)<30)shake=Math.max(shake,.35);
  for(const n of NPC)if(n.state!=='dead'&&Math.hypot(n.hm.g.position.x-p.x,n.hm.g.position.z-p.z)<5)killNPC(n,V3(n.hm.g.position.x-p.x,0,n.hm.g.position.z-p.z).normalize(),false);
  for(const o of V)if(Math.hypot(o.pos.x-p.x,o.pos.z-p.z)<6.5)damageCar(o,200,V3(o.pos.x,.7,o.pos.z),V3(o.pos.x-p.x,0,o.pos.z-p.z).normalize());
  for(const a of AIR){if(a.state==='dead'||a===player.jet)continue;if(a.pos.distanceTo(p)<14){damageAir(a,160,null);if(a.state==='falling')crashAir(a)}}
  if(Math.hypot(player.pos.x-p.x,player.pos.z-p.z)<4&&player.mode==='foot')hurt(25,null,null)}
const TP=[['مرکز شهر',0,30],['ساحل',0,HALF+12],['منطقه صنعتی',400,-200],['محل شروع',START.x,START.z]];
function buildCheat(){const tg=(k,t)=>'<button data-c="'+k+'"'+(CH[k]?' class="on"':'')+'>'+t+(CH[k]?' ✓':'')+'</button>';
  $('cbody').innerHTML='<div class="gt">منوی چیت — $'+money+'</div>'+
  '<div class="gr">ماشین بساز</div><div class="gs2">'+MODS.map((m,i)=>(m.cat==='air'||m.modRoot)?'':'<button data-c="car" data-v="'+i+'">'+m.name+'</button>').join('')+'<button data-c="jet" data-v="f22">F-22</button><button data-c="jet" data-v="fighter2">Fighter</button><button data-c="jet" data-v="heli">هلیکوپتر</button>'+'<button data-c="car" data-v="-1">ماشین پلیس</button></div>'+
  '<div class="gr">ستاره‌ی پلیس</div><div class="gs2">'+[0,1,2,3,4,5,6].map(n=>'<button data-c="stars" data-v="'+n+'">'+n+' ★</button>').join('')+'</div>'+
  '<div class="gs2">'+tg('noPol','بدون پلیس')+tg('anti','ضد دستگیری')+'<button data-c="clear">پلیس‌ها ولم کنن</button></div>'+
  '<div class="gr">جون و آسیب</div><div class="gs2">'+tg('god','جون بی‌نهایت')+tg('carGod','جون ماشین بی‌نهایت')+tg('vis','آسیب ظاهری (جون ثابت)')+'<button data-c="heal">پر کردن جون</button><button data-c="fix">تعمیر ماشین</button></div>'+
  '<div class="gr">حرکت</div><div class="gs2">'+tg('fly','پرواز پلیر')+tg('flyCar','پرواز ماشین')+tg('noclip','Noclip')+tg('jump','پرش بلند')+'</div>'+
  '<div class="gr">سرعت پلیر</div><div class="gs2">'+[1,2,4].map(v=>'<button data-c="spd" data-v="'+v+'"'+(CH.spd===v?' class="on"':'')+'>×'+v+'</button>').join('')+'</div>'+
  '<div class="gr">سرعت ماشین</div><div class="gs2">'+[1,1.5,2.5].map(v=>'<button data-c="cspd" data-v="'+v+'"'+(CH.cspd===v?' class="on"':'')+'>×'+v+'</button>').join('')+'</div>'+
  '<div class="gr">تیر و اسلحه</div><div class="gs2">'+tg('ammo','مهمات بی‌نهایت')+tg('expl','تیر انفجاری')+'</div>'+
  '<div class="gr">پول</div><div class="gs2"><input id="mval" type="number" placeholder="مقدار"><button data-c="money">تنظیم</button><button data-c="addm">+۱۰۰۰۰</button></div>'+
  '<div class="gr">زمان بازی ('+Math.floor(NIGHT.tod)+':00)</div><div class="gs2"><button data-c="time" data-v="8">صبح</button><button data-c="time" data-v="12">ظهر</button><button data-c="time" data-v="18">عصر</button><button data-c="time" data-v="23">شب</button>'+tg('freeze','ثابت نگه دار')+'</div>'+
  '<div class="gr">تلپورت</div><div class="gs2">'+TP.map((t,i)=>'<button data-c="tp" data-v="'+i+'">'+t[0]+'</button>').join('')+'</div>'+
  '<button data-c="hide" class="gx">بستن موقت</button><button data-c="off" class="gx2">بستن کامل</button>'}
$('cheat').addEventListener('click',e=>{const t=e.target.closest('[data-c]');if(!t)return;const a=t.dataset.c,v=+t.dataset.v;
  if(a==='hide'){closePanels();return}
  if(a==='off'){cheatOff();CH.on=false;$('bCheat').style.display='none';closePanels();toast('چیت‌ها غیرفعال شدن',2);return}
  if(['god','carGod','vis','noPol','anti','fly','flyCar','noclip','ammo','expl','jump','freeze'].indexOf(a)>=0){CH[a]=!CH[a];
    if(a==='noPol'&&CH.noPol){for(const c of V)if(c.type==='police'||c.type==='cooldown')removeV(c);for(let i=NPC.length-1;i>=0;i--)if(NPC[i].state==='cop')removeNPC(NPC[i])}
    if(a==='fly'&&!CH.fly){player.vy=0}}
  else if(a==='car'){spawnCheatCar(v,v<0)}
  else if(a==='stars')setWanted(v);
  else if(a==='jet'){const p=curPos(),a2=makeAir(t.dataset.v);a2.pos.set(p.x+Math.sin(cam.yaw)*30,0,p.z+Math.cos(cam.yaw)*30);a2.yaw=cam.yaw;airOrient(a2);toast('جنگنده ساخته شد',2)}
  else if(a==='clear'){setWanted(0);for(const c of V)if(c.type==='police')c.type='cooldown'}
  else if(a==='heal'){player.hp=100;updateBars()}
  else if(a==='fix'){if(player.car){repairCar(player.car);updateBars()}}
  else if(a==='spd')CH.spd=v;else if(a==='cspd')CH.cspd=v;
  else if(a==='money'){const m=Math.max(0,Math.floor(+($('mval').value||0)));money=0;setMoney(m)}
  else if(a==='addm')setMoney(10000);
  else if(a==='time')NIGHT.tod=v;
  else if(a==='tp'){teleport(TP[v][1],TP[v][2]);closePanels()}
  buildCheat()});

/* ---------- missions ---------- */
const COOLMS=30*60*1000;
const MS={race:{x:80,z:40,col:0x3aa0ff,name:'مسابقه',pay:1500},chase:{x:-80,z:-120,col:0x3aff7a,name:'حمل بار',pay:1700}};
function labelSprite(txt,col){const cv=document.createElement('canvas');cv.width=256;cv.height=64;const g=cv.getContext('2d');g.fillStyle='rgba(0,0,0,.6)';g.fillRect(0,0,256,64);g.fillStyle='#'+col.toString(16).padStart(6,'0');g.font='bold 34px Tahoma,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,34);
  const t=mkTex(cv),s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,fog:false,depthTest:false}));s.scale.set(11,2.75,1);return s}
for(const k in MS){const m=MS[k];m.mk=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,22,12,1,true),new THREE.MeshBasicMaterial({color:m.col,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide}));m.mk.position.set(m.x,11,m.z);scene.add(m.mk);
  m.lb=labelSprite(m.name,m.col);m.lb.position.set(m.x,16,m.z);scene.add(m.lb)}
const cpMark=[0,1].map(i=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(i?2:3.2,i?2:3.2,26,14,1,true),new THREE.MeshBasicMaterial({color:i?0x66ccff:0xffd24a,transparent:true,opacity:i?.25:.5,depthWrite:false,side:THREE.DoubleSide}));m.visible=false;scene.add(m);return m});
let mis=null;
const coolLeft=k=>Math.max(0,(COOL[k]||0)-Date.now());
function nearMission(){if(MM.on)return null;const p=curPos();for(const k in MS)if(Math.hypot(p.x-MS[k].x,p.z-MS[k].z)<9)return k;return null}
function startMission(k){
  if(mis){toast('یه ماموریت فعاله',2);return}
  const left=coolLeft(k);if(left>0){toast('تا '+Math.ceil(left/60000)+' دقیقه‌ی دیگه نمیشه',3);return}
  if(player.mode!=='car'||!player.car){toast('برای این ماموریت باید توی ماشین باشی',3);return}
  const c=player.car,m=MS[k];
  if(k==='race'){const cps=[];let cur={x:m.x,z:m.z},tot=0;for(let n=0;n<6;n++){let best=null;for(let t=0;t<30;t++){const i=ri(-4,4),j=ri(-4,4),d=Math.hypot(i*C-cur.x,j*C-cur.z);if(d>200&&d<480&&!cps.some(q=>q.x===i*C&&q.z===j*C)){best={x:i*C,z:j*C,d};break}}
      if(!best)best={x:ri(-3,3)*C,z:ri(-3,3)*C,d:300};cps.push(best);tot+=best.d;cur=best}
    mis={type:'race',cps,i:0,t:tot/24+40,car:c};toast('مسابقه شروع شد! چک‌پوینت‌ها رو بگیر',4)}
  else{let dest=null;for(let t=0;t<40;t++){const i=ri(-5,5),j=ri(-5,5),d=Math.hypot(i*C-m.x,j*C-m.z);if(d>350){dest={x:i*C,z:j*C};break}}dest=dest||{x:400,z:400};
    mis={type:'chase',dest,t:320,car:c};crime(2);toast('بار رو گرفتی ولی پلیس فهمید! برسونش مقصد',5)}
}
function missionEnd(ok,msg){const k=mis.type;if(ok){window.__claim('mission_'+k);COOL[k]=Date.now()+COOLMS;toast(msg,5)}else toast(msg,4);mis=null;cpMark.forEach(m=>m.visible=false);$('mis').style.display='none';saveGame()}
function missionUpdate(dt){
  const near=nearMission(),bm=$('bMis');
  if(!mis&&near&&state==='play'&&!menuOpen){const k=near,left=coolLeft(k);bm.style.display='flex';bm.textContent=left>0?'تا '+Math.ceil(left/60000)+' دقیقه دیگه':(k==='race'?'شروع مسابقه':'برداشتن بار');bm.dataset.k=k}else bm.style.display='none';
  for(const k in MS){const cd=coolLeft(k)>0;MS[k].mk.material.opacity=cd?.1:.4;MS[k].lb.visible=!cd||near===k}
  if(!mis){$('mis').style.display='none';return}
  mis.t-=dt;const p=curPos();
  if(state!=='play'||mis.car.dead){missionEnd(false,'ماموریت شکست خورد');return}
  if(mis.t<=0){missionEnd(false,'وقت تموم شد');return}
  let txt;
  if(mis.type==='race'){const cp=mis.cps[mis.i],d=Math.hypot(p.x-cp.x,p.z-cp.z);
    cpMark[0].visible=true;cpMark[0].position.set(cp.x,13,cp.z);const nx=mis.cps[mis.i+1];cpMark[1].visible=!!nx;if(nx)cpMark[1].position.set(nx.x,13,nx.z);
    if(d<15){mis.i++;sfxBeep();if(mis.i>=mis.cps.length){missionEnd(true,'مسابقه رو بردی!');return}}
    txt='مسابقه — چک‌پوینت '+(mis.i+1)+'/'+mis.cps.length+' — '+Math.round(d)+'m — '+Math.ceil(mis.t)+'s'}
  else{const d=Math.hypot(p.x-mis.dest.x,p.z-mis.dest.z);cpMark[0].visible=true;cpMark[0].position.set(mis.dest.x,13,mis.dest.z);cpMark[1].visible=false;
    if(d<15){missionEnd(true,'بار رو رسوندی!');return}
    txt='حمل بار — مقصد '+Math.round(d)+'m — '+Math.ceil(mis.t)+'s'}
  $('mis').style.display='block';$('mis').textContent=txt}
bind('bMis',()=>{const k=$('bMis').dataset.k;if(k)startMission(k)});
/* ---------- army base / aircraft / missiles ---------- */
const AIR=[],MSL=[];let airT=0,baseAlert=false,soldierRespawn=[];
function crimeMil(n){if(CH.noPol||MM.on)return;if(n>wanted){wanted=Math.min(6,n);evadeT=0;drawStars();if(n>=4)toast(['','','','','پایگاه ارتش! ۴ ستاره','تیراندازی تو پایگاه! ۵ ستاره','جنگنده دزدیدی! ۶ ستاره!!'][Math.min(6,n)],4)}}
function makeAir(id){const mi=MI[id],M=MODS[mi],g=new THREE.Group();g.rotation.order='YXZ';
  for(const p of M.parts){const m=getMat(mi,p.mat,true);g.add(new THREE.Mesh(partGeo(p),m))}
  scene.add(g);const heli=id==='heli';
  const a={g,id,pos:g.position,yaw:0,pitch:0,roll:0,speed:0,thr:0,hp:heli?180:150,type:heli?'heli':'jet',state:'parked',cd:rnd(2,5),gcd:0,t:0,vy:0,M,model:M,bursts:0,breakT:0,breakDir:1,disc:null,deadT:0,home:null,mslAmmo:12};
  if(heli){const d=new THREE.Mesh(new THREE.CircleGeometry(7.5,24),new THREE.MeshBasicMaterial({color:0xcfd6dc,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false}));d.rotation.x=-PI/2;d.position.y=(M.H||3.6)+.2;g.add(d);a.disc=d}
  AIR.push(a);return a}
function removeAir(a){scene.remove(a.g);const i=AIR.indexOf(a);if(i>=0)AIR.splice(i,1)}
function airOrient(a){a.g.rotation.set(-a.pitch,a.yaw,a.roll)}
function spawnBaseAir(){const spots=[['f22',80,-600],['fighter2',100,-600],['f22',90,-634],['heli',135,-612]];
  for(const[id,x,z]of spots){const a=makeAir(id);a.pos.set(x,0,z);a.yaw=PI;a.home={x,z};airOrient(a)}}
function spawnBaseVehicles(){const spots=[['apc',-60,BZ1-60],['apc',-60,BZ1-90],['jeep',-20,BZ1-50],['jeep',-5,BZ1-70],['jeep',-20,BZ1-95],['jeep',45,BZ1-50]];
  for(const[id,x,z]of spots){const c=makeCar(MI[id],null);place(c,x,z,rnd(0,6.28));c.type='parked';c.locked=false;c.mil=true}}
/* soldiers */
function patrolPoint(){for(let n=0;n<40;n++){const x=rnd(BASE.x0+14,BASE.x1-14),z=rnd(BASE.z0+14,BASE.z1-20),o={x:0,z:0,hit:0};pushOut(x,z,1.6,o);if(!o.hit)return{x,z}}return{x:0,z:BZ1-40}}
function addSoldier(){const hm=makeHuman('military');
  const p=patrolPoint();hm.g.position.set(p.x,.08,p.z);scene.add(hm.g);const gun=attachGun(hm);gun.guns[1].visible=true;
  const n={hm,state:'soldier',sold:true,ph:Math.random()*6,spd:1.6,t:0,facing:rnd(0,6),armed:true,gun,hostile:0,shootT:rnd(.5,1.5),patrol:patrolPoint(),wait:0};NPC.push(n);return n}
function soldierUpdate(n,dt){const g=n.hm.g,pp=curPos(),dx=pp.x-g.position.x,dz=pp.z-g.position.z,d=Math.hypot(dx,dz);
  const alert=baseAlert&&d<110;
  if(alert){n.facing+=angDiff(n.facing,Math.atan2(dx,dz))*Math.min(1,dt*9);g.rotation.y=n.facing;n.hm.armR.rotation.x=-PI/2;n.shootT-=dt;
    if(d>30){g.position.x+=Math.sin(n.facing)*3.6*dt;g.position.z+=Math.cos(n.facing)*3.6*dt;n.ph+=dt*13;pose(n.hm,n.ph,.9,0);n.hm.armR.rotation.x=-PI/2}else pose(n.hm,0,0,0),n.hm.armR.rotation.x=-PI/2;
    if(n.shootT<=0&&state==='play'){n.shootT=rnd(.35,.8);g.updateMatrixWorld(true);enemyShoot(n.gun.guns[1].localToWorld(MUZ[1].clone()),0,POL().shoot>.7?1:.8)}
    const o={x:0,z:0,hit:0};pushOut(g.position.x,g.position.z,.4,o);g.position.x+=o.x;g.position.z+=o.z;return}
  const tx=n.patrol.x-g.position.x,tz=n.patrol.z-g.position.z,td=Math.hypot(tx,tz);
  if(td<1.5){n.wait-=dt;pose(n.hm,0,0,0);if(n.wait<=0){n.patrol=patrolPoint();n.wait=rnd(1,6)}}
  else{n.facing+=angDiff(n.facing,Math.atan2(tx,tz))*Math.min(1,dt*6);g.position.x+=Math.sin(n.facing)*n.spd*dt;g.position.z+=Math.cos(n.facing)*n.spd*dt;n.ph+=dt*n.spd*3.6;pose(n.hm,n.ph,.8,0);
    const o={x:0,z:0,hit:0};pushOut(g.position.x,g.position.z,.4,o);if(o.hit){g.position.x+=o.x;g.position.z+=o.z;n.patrol=patrolPoint()}}
  g.rotation.y=n.facing}
/* air damage / crash */
function damageAir(a,amt,pt){if(a.state==='dead'||a.state==='falling')return;a.hp-=amt;if(pt)emit('spark',pt,4,3,2,.06,.3,9);
  if(a===player.jet)updateBars();
  if(a.hp<=0){if(a===player.jet)crashAir(a);else{a.state='falling';a.vy=0;a.fallSpin=rnd(-2,2)}}}
function crashAir(a){const p=a.pos.clone();p.y=Math.max(1,p.y);emit('fire',p,30,10,5,.7,1,-2);emit('smoke',p,16,6,3,1,2.4,-1);emit('spark',p,22,14,5,.08,.8,8);sfxBoom(camDist(p));if(camDist(p)<30)shake=Math.max(shake,.7);
  a.g.visible=false;a.state='dead';a.deadT=0;blast(p,16,90,true);
  if(a===player.jet){player.jet=null;player.mode='foot';player.pos.set(a.pos.x,.08,a.pos.z);player.hum.g.visible=true;scene.add(player.hum.g);player.hp=Math.min(player.hp,1);hurt(100,null,null)}}
function blast(p,r,dmg,fromAir,excl){
  for(const n of NPC)if(n.state!=='dead'&&Math.hypot(n.hm.g.position.x-p.x,n.hm.g.position.z-p.z)<r*.7)killNPC(n,V3(n.hm.g.position.x-p.x,0,n.hm.g.position.z-p.z).normalize(),!!fromAir);
  for(const o of V){const d=Math.hypot(o.pos.x-p.x,o.pos.z-p.z);if(d<r)damageCar(o,(dmg*(1-d/r)+10)*4,V3(o.pos.x,.7,o.pos.z),V3(o.pos.x-p.x,0,o.pos.z-p.z).normalize())}
  for(const a of AIR){if(a.state==='dead'||a===excl)continue;const d=a.pos.distanceTo(p);if(d<r)damageAir(a,dmg*(1-d/r)+10,null)}
  const pp=curPos();if(player.mode==='foot'&&Math.hypot(pp.x-p.x,pp.z-p.z)<r*.7)hurt(40*(1-Math.hypot(pp.x-p.x,pp.z-p.z)/(r*.7)),null,null)}
/* missiles */
const MSLG=new THREE.BoxGeometry(.4,.4,2.2),MSLM=basic(0xfff0c0);
function fireMissile(from,dir,tgt,owner,lk){let m=MSL.find(x=>!x.on);if(!m){if(MSL.length>16)return;m={mesh:new THREE.Mesh(MSLG,MSLM),on:false};scene.add(m.mesh);MSL.push(m)}
  m.on=true;m.lock=!!lk;m.owner=owner;m.pos=from.clone();m.dir=dir.clone().normalize();m.tgt=tgt;m.life=owner==='player'?(lk?14:9):12;m.speed=owner==='player'?150:92;m.mesh.visible=true;m.mesh.position.copy(m.pos);m.mesh.lookAt(m.pos.clone().add(m.dir));sfxShot(camDist(from),0)}
function missilesUpdate(dt){for(const m of MSL){if(!m.on)continue;m.life-=dt;
  if(m.tgt&&m.tgt.pos&&!(m.tgt.state==='dead'||m.tgt.dead)){const d=m.tgt.pos.clone();if(!(m.tgt.type==='jet'||m.tgt.type==='heli'))d.y+=1;d.sub(m.pos);const dist=d.length();d.normalize();m.dir.lerp(d,Math.min(1,dt*(m.lock?9:m.owner==='player'?3.2:1.2))).normalize();
    if(dist<(m.tgt.type==='jet'?9:6)){explM(m,m.tgt);continue}}
  m.pos.addScaledVector(m.dir,m.speed*dt);m.mesh.position.copy(m.pos);m.mesh.lookAt(m.pos.clone().add(m.dir));
  if(Math.random()<.7)emit('smoke',m.pos,1,.4,.2,.5,.8,0);
  let hit=m.pos.y<0.3||m.life<=0,hb=null;if(!hit)for(const b of colliders){if(m.pos.x>b.x0&&m.pos.x<b.x1&&m.pos.z>b.z0&&m.pos.z<b.z1&&m.pos.y<(b.h||60)){hit=true;hb=b;break}}
  if(!hit&&m.owner==='player')for(const a of AIR){if(a===player.jet||a.state==='dead')continue;if(a.pos.distanceTo(m.pos)<8){explM(m,a);hit=false;break}}
  if(!hit&&m.owner==='enemy'&&player.mode==='jet'&&player.jet&&player.jet.pos.distanceTo(m.pos)<8){explM(m,player.jet);continue}
  if(hit&&m.on)explM(m,null,hb)}}
function explM(m,tg,hb){m.on=false;if(!hb&&tg&&tg.bld)hb=tg;if(hb&&hb.bld&&m.owner==='player')hitBuilding(hb,m);m.mesh.visible=false;const p=m.pos.clone();emit('fire',p,18,8,3,.6,.8,-2);emit('smoke',p,10,5,3,.9,1.8,-1);emit('spark',p,14,10,3,.07,.6,8);sfxBoom(camDist(p));if(camDist(p)<30)shake=Math.max(shake,.4);
  if(tg&&(tg.type==='jet'||tg.type==='heli')){damageAir(tg,m.owner==='player'?110:38,null)}
  blast(p,m.owner==='player'?13:11,m.owner==='player'?80:50,false,tg)}
/* player flight */
function startAir(a){if(!a.hpMax){a.hpMax=a.type==='heli'?3000:5000;a.hp=a.hpMax}a.state='player';player.jet=a;player.mode='jet';player.hum.g.visible=false;player.weapon=-1;syncWeapon();a.thr=0;a.speed=0;crimeMil(6);cam.yaw=a.yaw;updateBars()}
function exitAir(a){const rx=Math.cos(a.yaw)*9,rz=-Math.sin(a.yaw)*9;a.state='parked';a.speed=0;a.thr=0;player.jet=null;player.mode='foot';player.pos.set(a.pos.x+rx,.08,a.pos.z+rz);player.hum.g.visible=true;scene.add(player.hum.g);player.hum.g.rotation.set(0,0,0);player.facing=a.yaw;pose(player.hum,0,0,0);syncWeapon()}
function heliPhys(dt,i,a){
  const up=(gas?1:0)+(keys.ShiftLeft?1:0)-(brk?1:0)-(keys.ControlLeft?1:0),air=a.pos.y>.3;
  const dmax=a.pos.y<10?-5:-14;a.vy=lerp(a.vy||0,up>0?18:up<0?dmax:0,Math.min(1,dt*1.6));
  const f=air?i.y:0;a.speed=lerp(a.speed,f>0?f*70:f*25,Math.min(1,dt*1.1));
  a.yaw-=(air?i.x:0)*1.25*dt;a.roll=lerp(a.roll,air?i.x*.38:0,Math.min(1,dt*3));a.pitch=lerp(a.pitch,air?-f*.3:0,Math.min(1,dt*2.2));
  a.pos.x+=Math.sin(a.yaw)*a.speed*dt;a.pos.z+=Math.cos(a.yaw)*a.speed*dt;a.pos.y+=a.vy*dt;
  if(a.pos.y<=0){a.pos.y=0;if(a.vy<-12){crashAir(a);return}a.vy=Math.max(a.vy,0)}
  if(a.pos.y>600)a.pos.y=600;a.thr=clamp(.5+up*.5,0,1);
  if(a.pos.y<70)for(const b of colliders){if(a.pos.x>b.x0-3&&a.pos.x<b.x1+3&&a.pos.z>b.z0-3&&a.pos.z<b.z1+3&&a.pos.y<(b.h||60)+1.5&&a.speed>12){crashAir(a);return}}}
function jetUpdate(dt,i){
  const a=player.jet;if(!a){return}
  const air=a.pos.y>1.2;let cp=1;
  if(a.type==='heli'){heliPhys(dt,i,a);cp=Math.cos(a.pitch)}else{
  a.thr=clamp(a.thr+((gas?1:0)+(keys.ShiftLeft?1:0)-(brk?1:0)-(keys.ControlLeft?1:0))*.5*dt,0,1);
  const tgt=a.thr*135+(air?30:0);a.speed+=clamp(tgt-a.speed,-24*dt,30*dt);
  a.yaw-=i.x*(air?.75:.2)*dt*(a.speed>20?1:0);a.roll=lerp(a.roll,air?i.x*.95:0,Math.min(1,dt*4));
  const py=Math.abs(i.y)>.08?i.y:0;a.pitch=clamp(a.pitch+py*.95*dt+(py?0:-a.pitch*.5*dt),-1.05,1.05);
  if(!air&&a.speed<58&&a.pitch>.02)a.pitch=.02;
  let vy=0;if(air&&a.speed<44){a.pitch-=.8*dt;vy=-(44-a.speed)*.45}
  cp=Math.cos(a.pitch);a.pos.x+=Math.sin(a.yaw)*cp*a.speed*dt;a.pos.z+=Math.cos(a.yaw)*cp*a.speed*dt;a.pos.y+=(Math.sin(a.pitch)*a.speed+vy)*dt;
  if(a.pos.y<0){if((a.pitch<-.38&&a.speed>75)||(Math.abs(a.roll)>.7&&a.speed>55)){crashAir(a);return}a.pos.y=0;if(a.pitch<0)a.pitch=0}
  if(a.pos.y>1500)a.pos.y=1500;
  if(a.pos.y<60)for(const b of colliders){if(a.pos.x>b.x0-3&&a.pos.x<b.x1+3&&a.pos.z>b.z0-3&&a.pos.z<b.z1+3&&a.pos.y<(b.h||60)+1.5&&a.speed>14){crashAir(a);return}}
  }
  airOrient(a);aimUpdate(a);
  a.cd-=dt;a.gcd-=dt;
  if(fireHeld&&a.gcd<=0&&state==='play'){a.gcd=.07;camera.getWorldDirection(_d);const f=V3(Math.sin(a.yaw)*cp,Math.sin(a.pitch),Math.cos(a.yaw)*cp);a.g.updateMatrixWorld(true);const o=a.g.localToWorld(V3(0,.2,5)),f2=gunDir(a,f),h=castRay(o,f2,800,null);tracer(o,h.point,0xffd060);flash(o);sfxShot(0,1);applyHit(h,f2,16,true);if(CH.expl)explodeAt(h.point);if(inBase(a.pos.x,a.pos.z))crimeMil(5)}
  if(mslReq){mslReq=false;if(a.cd<=0&&a.mslAmmo>0){a.cd=1;a.mslAmmo--;a.g.updateMatrixWorld(true);const f=V3(Math.sin(a.yaw)*cp,Math.sin(a.pitch),Math.cos(a.yaw)*cp);let tg=lockPick(a,f),fd=lockDir(a,tg,f),best=.45;
      const cand=[...AIR.filter(x=>x!==a&&(x.state==='enemy'||x.state==='falling')).map(x=>({pos:x.pos,type:x.type,state:x.state,ref:x})),...V.filter(v=>v.type==='police').map(v=>({pos:v.pos,type:'car'}))];
      for(const c of []){const d=c.pos.clone().sub(a.pos),l=d.length();if(l<30||l>1100)continue;const ang=d.normalize().angleTo(f);if(ang<best){best=ang;tg=c.ref||c}}
      fireMissile(a.g.localToWorld(V3(0,-.8,3)),fd,tg,'player',!!tg);if(inBase(a.pos.x,a.pos.z))crimeMil(5);toast('موشک '+a.mslAmmo+'/12',.8)}}
  $('fhud').textContent=Math.round(a.speed*3.6)+' km/h | ارتفاع '+Math.round(a.pos.y)+' | گاز '+Math.round(a.thr*100)+'%';
  if(actReq&&state==='play'&&a.pos.y<1.5&&a.speed<8)exitAir(a)}
let mslReq=false;

/* ===== aim assist / lock ===== */
let lockOn=false,lockT=null,softT=null;
function tAlive(c){return !!c&&c.state!=='dead'&&!c.dead&&!(c.bld&&c.bld.gone)}
function candEach(a,fn){
  for(const x of AIR)if(x!==a&&x.state!=='dead')fn(x);
  for(const v of V)if(v!==player.car&&!v.dead)fn(v);
  for(const n of NPC)if(n.state!=='dead'&&n.state!=='eject')fn(n._w||(n._w={pos:n.hm.g.position,type:'npc',get state(){return n.state}}));
  for(const b of colliders)if(b.bld&&!b.bld.gone&&b.h>7)fn(b)}
const _rd=new THREE.Vector3();
function refDir(a){const dy=Math.abs(angDiff(cam.yaw,a.yaw));if(cam.fp||dy<.25)return fwdOf(a);const cp=Math.cos(a.pitch*Math.cos(dy));return V3(Math.sin(cam.yaw)*cp,Math.sin(a.pitch*Math.cos(dy)),Math.cos(cam.yaw)*cp)}
function dogfight(a){for(const x of AIR)if(x!==a&&x.state==='enemy'&&x.pos.distanceTo(a.pos)<2400)return true;return false}
function mulOf(c,dog,a){const air=c.type==='jet'||c.type==='heli';if(air)return dog?1.6:1;
  let m=c.mi!==undefined?SET.aimCar/50*2.4:(c.type==='npc'?SET.aimNpc/50*1.4:(c.bld?SET.aimBld/50:1));
  if(dog)m=a.pos.y<90?Math.min(m,.28):0;return m}
function pickAim(a,f,maxAng){let best=null,bs=0;const dog=dogfight(a);
  candEach(a,c=>{const mul=mulOf(c,dog,a);if(mul<=.01)return;const dx=c.pos.x-a.pos.x,dy=c.pos.y-a.pos.y+(c.type==='bld'||c.type==='jet'||c.type==='heli'?0:1),dz=c.pos.z-a.pos.z,l=Math.hypot(dx,dy,dz);if(l<20||l>1600)return;
    const cs=(dx*f.x+dy*f.y+dz*f.z)/l,lim=maxAng*mul;if(cs<Math.cos(lim))return;const sc=1-Math.acos(Math.min(1,cs))/lim-(l>700?.03:0);if(sc>bs){bs=sc;best=c}});return best}
function aimDir(a,t){const d=V3(t.pos.x-a.pos.x,t.pos.y-a.pos.y+((t.type==='bld'||t.type==='jet'||t.type==='heli')?0:1),t.pos.z-a.pos.z);return d.normalize()}
function fwdOf(a){const cp=Math.cos(a.pitch);return V3(Math.sin(a.yaw)*cp,Math.sin(a.pitch),Math.cos(a.yaw)*cp)}
function aimUpdate(a){
  if(lockOn&&(!tAlive(lockT)||lockT.pos.distanceTo(a.pos)>2400)){lockOn=false;lockT=null;toast('قفل هدف باز شد',1)}
  if(lockOn){softT=lockT;return}
  const f=refDir(a),dog=dogfight(a);
  if(softT&&tAlive(softT)){const m=mulOf(softT,dog,a),d=aimDir(a,softT),l=softT.pos.distanceTo(a.pos);if(m>.01&&d.dot(f)>Math.cos(.34*m)&&l<1700&&l>15)return}
  softT=pickAim(a,f,.15)}
function lockPick(a,f){if(lockOn&&tAlive(lockT))return lockT;if(softT&&tAlive(softT))return softT;return pickAim(a,refDir(a),.5)}
function lockDir(a,t,f){if(!t)return f;const d=aimDir(a,t);if(lockOn||d.dot(f)<Math.cos(1.1))return d;return f}
function gunDir(a,f){const t=lockOn&&tAlive(lockT)?lockT:(softT&&tAlive(softT)?softT:null);if(!t)return f;const d=aimDir(a,t);
  if(d.dot(f)>Math.cos(1.2))return d;
  d.x+=rnd(-.09,.09);d.y+=rnd(-.09,.09);d.z+=rnd(-.09,.09);return d.normalize()}
function toggleLock(){if(player.mode!=='jet'||!player.jet)return;const a=player.jet;
  if(lockOn){lockOn=false;lockT=null;toast('قفل هدف باز شد',1);return}
  const t=softT&&tAlive(softT)?softT:pickAim(a,refDir(a),.6);
  if(t){lockOn=true;lockT=t;toast('🔒 هدف قفل شد',1.2)}else toast('هدفی جلوت نیست',1)}
function lockHud(){const el=$('lockMk'),bl=$('bLock');
  if(player.mode!=='jet'||!player.jet){lockOn=false;lockT=null;softT=null;el.style.display='none';bl.style.display='none';return}
  bl.style.display='flex';bl.classList.toggle('on',lockOn);
  const t=lockOn?lockT:softT;if(!t||!tAlive(t)){el.style.display='none';return}
  const p=V3(t.pos.x,t.pos.y+((t.type==='bld'||t.type==='jet'||t.type==='heli')?0:1),t.pos.z).project(camera);
  if(p.z>1||p.z<-1){el.style.display='none';return}
  el.style.display='block';el.style.left=((p.x*.5+.5)*innerWidth)+'px';el.style.top=((-p.y*.5+.5)*innerHeight)+'px';el.className=lockOn?'lk':''}
/* ===== building collapse ===== */
const BCOL=[];
function hitBuilding(b,m){const B=b.bld;if(!B||B.t>=0||B.gone)return;B.hits++;const f=Math.min(1,B.hits/B.need);
  const ca=bW[B.li].gm.geometry.attributes.color;if(!B.c0)B.c0=ca.array.slice(B.s*3,(B.s+B.n)*3);
  const k=1-.6*f;for(let i=0;i<B.c0.length;i++)ca.array[B.s*3+i]=B.c0[i]*k;ca.needsUpdate=true;
  emit('fire',m.pos,10,6,3,.6,1.2,-1);emit('smoke',m.pos,10,3,3,1.2,3,-.4);
  if(B.hits>=B.need){B.t=0;b.state='dead';BCOL.push(b);
    const x0=b.x0-3,x1=b.x1+3,z0=b.z0-3,z1=b.z1+3;
    for(const n of NPC){const p=n.hm.g.position;if(n.state!=='dead'&&p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1)killNPC(n,V3(0,0,1),true)}
    for(const o of V){if(o.pos.x>x0&&o.pos.x<x1&&o.pos.z>z0&&o.pos.z<z1)damageCar(o,600,V3(o.pos.x,.7,o.pos.z),V3(0,0,1))}
    const pp=curPos();if(player.mode==='foot'&&pp.x>x0&&pp.x<x1&&pp.z>z0&&pp.z<z1)hurt(70,null,null);
    sfxBoom(camDist(m.pos));if(camDist(m.pos)<30)shake=Math.max(shake,1.2);crime(3);toast('ساختمون فروریخت!',2)}
  else toast('ساختمون '+B.hits+'/'+B.need,.9)}
function bldUpdate(dt){if(!BCOL.length)return;
  for(let k=BCOL.length-1;k>=0;k--){const b=BCOL[k],B=b.bld;B.t+=dt;const p=Math.min(1,B.t/5),e=p*p,sc=1-e,jit=(1-p)*.35*Math.sin(B.t*40);
    const ga=bW[B.li].gm.geometry.attributes.position;if(!B.p0){B.p0=ga.array.slice(B.s*3,(B.s+B.n)*3);if(B.pn)B.q0=bP.gm.geometry.attributes.position.array.slice(B.ps*3,(B.ps+B.pn)*3)}
    for(let i=0;i<B.n;i++){const j=i*3;ga.array[B.s*3+j]=B.p0[j]+jit;ga.array[B.s*3+j+1]=p>=1?-40:B.p0[j+1]*sc;ga.array[B.s*3+j+2]=B.p0[j+2]}ga.needsUpdate=true;
    if(B.pn){const gb=bP.gm.geometry.attributes.position;for(let i=0;i<B.pn;i++){const j=i*3;gb.array[B.ps*3+j]=B.q0[j]+jit;gb.array[B.ps*3+j+1]=p>=1?-40:B.q0[j+1]*sc;gb.array[B.ps*3+j+2]=B.q0[j+2]}gb.needsUpdate=true}
    b.h=Math.max(.6,B.h*sc);shake=Math.max(shake,.45*(1-p));
    if(Math.random()<.9)emit('dust',V3(rnd(b.x0,b.x1),rnd(.5,Math.max(1,b.h)),rnd(b.z0,b.z1)),3,5,2,1.4,2.2,0);
    if(p>=1){B.gone=true;const ci=colliders.indexOf(b);if(ci>=0)colliders.splice(ci,1);BCOL.splice(k,1)}}}
/* enemy aircraft AI */
function airAI(a,dt){const T=curPos(),dx=T.x-a.pos.x,dz=T.z-a.pos.z,d2=Math.hypot(dx,dz),dist=Math.hypot(d2,T.y-a.pos.y);a.t+=dt;a.cd-=dt;a.gcd-=dt;
  if(a.state==='falling'){a.vy-=22*dt;a.pos.y+=a.vy*dt;a.yaw+=a.fallSpin*dt;a.roll+=2*dt;a.pitch=lerp(a.pitch,-.6,dt);a.pos.x+=Math.sin(a.yaw)*30*dt;a.pos.z+=Math.cos(a.yaw)*30*dt;if(Math.random()<.5)emit('fire',a.pos,1,2,1,.5,.5,-1);emit('smoke',a.pos,1,1,1,.8,1.2,-1);
    airOrient(a);if(a.pos.y<=0){a.pos.y=0;crashAir(a)}return}
  if(a.type==='jet'){
    const yawTo=Math.atan2(dx,dz);let want=yawTo;if(a.breakT>0){a.breakT-=dt;want=a.yaw+a.breakDir*1.2}else if(d2<130){a.breakT=3.2;a.breakDir=Math.random()<.5?1:-1}
    a.yaw+=clamp(angDiff(a.yaw,want),-1,1)*1.3*dt;a.roll=lerp(a.roll,clamp(angDiff(a.yaw,want),-1,1)*.9,Math.min(1,dt*3));
    const alt=a.breakT>0?150:Math.max(70,T.y+90);a.pitch=lerp(a.pitch,clamp((alt-a.pos.y)/220,-.5,.5),Math.min(1,dt*1.5));
    a.speed=lerp(a.speed,a.breakT>0?125:100,Math.min(1,dt));const cp=Math.cos(a.pitch);a.pos.x+=Math.sin(a.yaw)*cp*a.speed*dt;a.pos.z+=Math.cos(a.yaw)*cp*a.speed*dt;a.pos.y=Math.max(40,a.pos.y+Math.sin(a.pitch)*a.speed*dt);
    airOrient(a);const ang=Math.abs(angDiff(a.yaw,yawTo));
    if(dist>160&&dist<800&&ang<.45&&a.cd<=0&&state==='play'){a.cd=rnd(6,9);a.g.updateMatrixWorld(true);const tg=player.mode==='jet'?player.jet:{pos:T,type:'ground'};const f=T.clone().sub(a.pos).normalize();fireMissile(a.g.localToWorld(V3(0,-.8,3)),f,tg,'enemy');if(player.mode==='jet')toast('⚠ موشک به سمتته!',1.5)}
    if(dist<320&&ang<.2&&a.gcd<=0&&state==='play'){a.bursts++;a.gcd=.14;if(a.bursts>9){a.bursts=0;a.gcd=3}a.g.updateMatrixWorld(true);enemyShoot(a.g.localToWorld(V3(0,.3,6)),0,1.15)}}
  else{/* helicopter */
    const gx=T.x+Math.cos(a.t*.22)*34,gz=T.z+Math.sin(a.t*.22)*34,gy=Math.max(38,T.y+32);
    const k=1-Math.exp(-dt*.7);a.pos.x+=(gx-a.pos.x)*k;a.pos.z+=(gz-a.pos.z)*k;a.pos.y+=(gy-a.pos.y)*k;
    a.yaw+=clamp(angDiff(a.yaw,Math.atan2(dx,dz)),-1,1)*1.4*dt;a.pitch=lerp(a.pitch,-.12,dt);a.roll=lerp(a.roll,Math.sin(a.t*.7)*.08,dt);airOrient(a);
    if(a.disc)a.disc.rotation.z+=dt*30;
    if(d2<150&&a.gcd<=0&&state==='play'){a.bursts++;a.gcd=.2;if(a.bursts>7){a.bursts=0;a.gcd=2.2}a.g.updateMatrixWorld(true);enemyShoot(a.g.localToWorld(V3(0,-.4,4)),0,.85)}}}
function airDirector(dt){
  const want=wanted>=6&&!CH.noPol;
  for(const a of AIR.slice()){
    if(a.state==='enemy'||a.state==='falling'){if(!want&&a.state==='enemy'){a.leave=(a.leave||0)+dt;if(a.leave>8)removeAir(a);continue}airAI(a,dt)}
    else if(a.state==='dead'){a.deadT+=dt;if(a.home&&a.deadT>70){a.state='parked';a.g.visible=true;a.pos.set(a.home.x,0,a.home.z);a.yaw=PI;a.pitch=0;a.roll=0;a.speed=0;a.hp=a.hpMax||150;airOrient(a)}else if(!a.home&&a.deadT>5)removeAir(a)}
    else if(a.state==='parked'&&a.disc===null){airOrient(a)}}
  if(want){airT-=dt;const nj=AIR.filter(a=>a.state==='enemy'&&a.type==='jet').length,nh=AIR.filter(a=>a.state==='enemy'&&a.type==='heli').length;
    if(airT<=0&&(nj<2||nh<2)){airT=4;const T=curPos(),ang=Math.random()*6.28,r=rnd(650,900),id=nj<2?(Math.random()<.5?'f22':'fighter2'):'heli',a=makeAir(id);
      a.state='enemy';a.pos.set(T.x+Math.sin(ang)*r,id==='heli'?70:140,T.z+Math.cos(ang)*r);a.yaw=ang+PI;a.speed=id==='heli'?0:100;a.hp=id==='heli'?180:150;airOrient(a)}}}
function baseUpdate(dt){
  const pp=player.mode==='jet'&&player.jet?player.jet.pos:curPos(),inb=inBase(pp.x,pp.z);
  if(inb&&state==='play'&&!(player.mode==='jet'&&player.jet.pos.y>60))crimeMil(4);
  baseAlert=wanted>=4||inb&&wanted>=4;
  if(state==='play'&&wanted<4&&inb)baseAlert=true;
  for(let i=soldierRespawn.length-1;i>=0;i--){soldierRespawn[i]-=dt;if(soldierRespawn[i]<=0){soldierRespawn.splice(i,1);addSoldier()}}}

function jetUI(dt,i){jetUpdate(dt,i);const a=player.jet,g=a&&a.pos.y<1.5&&a.speed<8;
  $('bAct').style.display=g?'flex':'none';$('bAct').textContent='پیاده شو';$('car-ui').style.display='flex';$('bHand').style.display=$('bHorn').style.display=$('bNos').style.display=$('bSport').style.display='none';$('bGarage').style.display='none';$('spd').textContent='';$('bMsl').style.display='flex';$('fhud').style.display='block';
  const fb=$('bFire');fb.style.display='flex';fb.style.right='auto';fb.style.left='190px';fb.style.bottom='40px';fb.style.width=fb.style.height='84px';$('xhair').style.display='block';$('bJump').style.display=$('bRun').style.display='none'}
function jetCamera(dt){const a=player.jet;if(!a)return;player.hum.g.visible=false;
  const ff=310+Math.min(900,a.pos.y*5);if(Math.abs(scene.fog.far-ff)>8){scene.fog.far=ff;scene.fog.near=ff*.36;camera.far=ff+80;camera.updateProjectionMatrix()}
  let sx=0,sy=0;if(!SET.shake)shake=0;if(shake>0){sx=(Math.random()-.5)*shake*.6;sy=(Math.random()-.5)*shake*.6;shake=Math.max(0,shake-dt*1.4)}
  const cp=Math.cos(a.pitch);
  if(cam.fp){a.g.updateMatrixWorld(true);const ce=a.M.ceye||[0,1.2,3],e=a.g.localToWorld(V3(ce[0],ce[1],ce[2]));camera.position.set(e.x+sx,e.y+sy,e.z);camera.lookAt(e.x+Math.sin(a.yaw)*cp,e.y+Math.sin(a.pitch),e.z+Math.cos(a.yaw)*cp);sunAt(e.x,e.z);return}
  cam.idle+=dt;if(cam.idle>.6)cam.yaw+=angDiff(cam.yaw,a.yaw)*(1-Math.exp(-dt*2.4));
  const dist=(34+a.speed*.06)*cam.zoom,el=clamp(.2-a.pitch*.35+cam.pitch*.4,-.1,1.1);
  const tx=a.pos.x,ty=a.pos.y+3.5,tz=a.pos.z,cx=tx-Math.sin(cam.yaw)*Math.cos(el)*dist,cy=ty+Math.sin(el)*dist,cz=tz-Math.cos(cam.yaw)*Math.cos(el)*dist;
  const k=1-Math.exp(-dt*9);camera.position.x=lerp(camera.position.x,cx,k)+sx;camera.position.y=Math.max(1,lerp(camera.position.y,cy,k))+sy;camera.position.z=lerp(camera.position.z,cz,k);camera.lookAt(tx,ty,tz);sunAt(tx,tz);
  cam.fov=lerp(cam.fov,60+a.speed*.12,Math.min(1,dt*3));if(Math.abs(camera.fov-cam.fov)>.1){camera.fov=cam.fov;camera.updateProjectionMatrix()}}
for(let i=0;i<34;i++)addSoldier();spawnBaseVehicles();spawnBaseAir();

drawStars();setMoney(0);updateBars();syncWeapon();toast('نزدیک ماشین قرمز برو و «سوار شو» رو بزن. ماشین گرون‌قیمت‌ها قفلن!',7);
setTimeout(()=>{const e=$('credit');if(e)e.style.opacity=0},10000);
requestAnimationFrame(loop);
window.__eject=c=>{const h=player.hum.g;scene.add(h);h.position.set(c.pos.x+Math.cos(c.h)*2.5,.08,c.pos.z-Math.sin(c.h)*2.5);h.rotation.set(0,c.h,0);h.visible=true;player.mode='foot';player.car=null;player.anim=null;player.pos=h.position;menuOpen=false;$('garage').style.display='none';updateBars();syncWeapon()};
window.__mp={scene,makeHuman,makeCar,pose,MODS,V,player,hurt,damageCar,tracer,flash,sfxShot,sfxHit,sfxCrash,emit,camDist,attachGun,shops,toast,sfxCash,setMoney,syncWeapon,NPC,addNPC,removeNPC,removeV,place,damageNPC,explodeCar,laneSpot,LANE,setEng,setPaint,applyTint,startEnter};
window.__game={V,NPC,player,cam,shops,get wanted(){return wanted},get state(){return state},keys,joy,startEnter,startBreak,interactTarget,fire,castRay,damageCar,hurt,killNPC,explodeCar,crime,syncWeapon,MODS,makeCar,place,dentCar,shatterGlass,enemyShoot,applyHit,AIR,MSL,MI,inBase,startAir,airDirector,get baseAlert(){return baseAlert},crimeMil,makeAir,CH,SET,COOL,startMission,get mis(){return mis},setWanted,spawnCheatCar,explodeAt,POL,NIGHT,missionEnd,curPos};
})();

