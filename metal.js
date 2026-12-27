/* The greeting and the big asterisk as metal objects. The real <h1> stays in the page and gives every letter its place.
   glyphs.json: letter outlines (Inter Display, Pretendard, Noto Sans JP/SC, all SIL OFL), 1000 units per em. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const hero=document.querySelector('.hero'),h1=hero.querySelector('h1'),lede=hero.querySelector('.lede'),next=hero.querySelector('.next');
const glyphs=await(await fetch('glyphs.json?v=1')).json();
const canvas=document.createElement('canvas');canvas.className='metal';canvas.setAttribute('aria-hidden','true');
const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
gl.setClearColor(0,0);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(24,1,10,9000);

/* studio: dark room, a few soft light panels */
{
  const s=new T.Scene(),add=(c,w,h,x,y,z)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c,c,c*1.01),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
  s.add(new T.Mesh(new T.SphereGeometry(30,32,16),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 p;
    float band(float a,float c,float w){return exp(-pow((a-c)/w,2.));}
    void main(){vec3 d=normalize(p);float a=atan(d.x,d.z),g=mix(.015,.3,smoothstep(-.6,.95,d.y));
      float f=smoothstep(-.95,-.45,d.y)*smoothstep(.75,.2,d.y);
      /* straight ahead stays dark so the flat faces keep their contrast; the bright strips sit to the sides and light the round edges */
      g+=f*(.16*band(a,.08,.1)+.12*band(a,-.4,.08)+1.7*band(a,-1.05,.13)+2.*band(a,1.,.13)+.8*band(a,-1.5,.1)+.9*band(a,1.45,.12)+.8*band(abs(a),2.3,.3));
      gl_FragColor=vec4(vec3(g),1.);}`})));
  add(5,16,5,0,14,9);add(3.2,5,16,-13,3,5);add(1.5,22,2,0,-9,12);add(4,10,4,-6,9,-12);
  const p=new T.PMREMGenerator(gl);scene.environment=p.fromScene(s,.015).texture;p.dispose();
}
const metal=new T.MeshStandardMaterial({color:0xd6d6d6,metalness:1,roughness:.14});

/* extrude with a round edge; normals come from the outline itself, so straight strokes shade evenly and curves stay smooth */
/* slim: how far each side moves in when the letter turns thin; kept as a morph target */
function solid(shapes,depth,b,slim){
  const P=[],N=[],M=[],S=8,tb=8,tri=(a,b,c)=>{for(const v of [a,b,c]){P.push(v[0],v[1],v[2]);N.push(v[3],v[4],v[5]);if(slim)M.push(v[6]-v[0],v[7]-v[1],v[8]-v[2])}};
  const put=(w,d)=>{const t=Math.max(0,d-w.far);return[w.p.x-w.mx*d+w.tx*t,w.p.y-w.my*d+w.ty*t]};
  for(const sh of shapes){
    const e=sh.extractPoints(14),clean=(q,ccw)=>{q=q.filter((p,i)=>p.distanceTo(q[(i+1)%q.length])>.6);return T.ShapeUtils.isClockWise(q)===ccw?q.reverse():q};
    const outer=clean(e.shape,true),holes=e.holes.map(h=>clean(h,false)),rings=[];
    for(const q of [outer,...holes]){
      const n=q.length,E=q.map((p,i)=>{const r=q[(i+1)%n],l=p.distanceTo(r);return{x:(r.y-p.y)/l,y:-(r.x-p.x)/l,l}});
      const V=q.map((p,i)=>{
        const a=E[(i+n-1)%n],c=E[i],d=a.x*c.x+a.y*c.y,k=1/Math.max(.35,1+d);
        let u=a,v=c;
        if(d>.8)u=v=a.l>3*c.l?a:c.l>3*a.l?c:(h=>({x:(a.x+c.x)/h,y:(a.y+c.y)/h}))(Math.hypot(a.x+c.x,a.y+c.y));
        return{p,mx:(a.x+c.x)*k,my:(a.y+c.y)*k,u,v,tx:0,ty:0,far:1e9,end:d<.5&&a.x*c.y-a.y*c.x>0,bend:d<.5};
      });
      /* points close to an outer corner slide back along the outline with it, otherwise the end of a stroke folds over */
      V.forEach((w,i)=>{if(!w.end)return;for(const dir of [1,-1])for(let j=1,far=0;j<n/2;j++){
        const e=E[(i+(dir>0?j-1:-j)+n*2)%n],q=V[(i+dir*j+n*2)%n];far+=e.l;if(q.bend||far>45)break;
        if(far<q.far){q.far=far;q.tx=-e.y*dir;q.ty=e.x*dir}}});
      /* profile from the back edge over the side to the front edge */
      const prof=[];
      for(let s=0;s<=S;s++){const t=(s/S-1)*Math.PI/2;prof.push([Math.cos(t),Math.sin(t),-depth/2])}
      for(let s=0;s<=S;s++){const t=s/S*Math.PI/2;prof.push([Math.cos(t),Math.sin(t),depth/2])}
      const at=(w,m,[c,z,o])=>[...put(w,b*(1-c)),o+z*b,m.x*c,m.y*c,z,...put(w,slim+tb*(1-c)),o*.5+z*tb];
      for(let i=0;i<n;i++){const A=V[i],B=V[(i+1)%n];
        for(let s=0;s<prof.length-1;s++){const a=at(A,A.v,prof[s]),c=at(B,B.u,prof[s]),d=at(B,B.u,prof[s+1]),e=at(A,A.v,prof[s+1]);tri(a,c,d);tri(a,d,e)}}
      rings.push(...V);
    }
    /* the flat face, cut to the inset outline so it never covers the round edge */
    let k=0;const inset=q=>q.map(()=>{const v=rings[k++];return new T.Vector2(...put(v,b*.8))}),fo=inset(outer),fh=holes.map(inset);
    for(const [a,c,d] of T.ShapeUtils.triangulateShape(fo,fh))for(const z of [1,-1]){
      const w=i=>[...put(rings[i],b),z*(depth/2+b),0,0,z,...put(rings[i],slim+tb),z*(depth/4+tb)];
      z>0?tri(w(a),w(c),w(d)):tri(w(a),w(d),w(c));
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
  if(slim){g.morphAttributes.position=[new T.Float32BufferAttribute(M,3)];g.morphTargetsRelative=true}
  return g;
}
const cache=new Map();
function shape(key,depth,bevel,slim=0){
  const id=key+depth;if(cache.has(id))return cache.get(id);
  const g=glyphs[key];if(!g)return null;
  const path=new T.ShapePath();
  for(const m of g[1].matchAll(/([MLQCZ])([^MLQCZ]*)/g)){const v=m[2].trim().split(/\s+/).map(Number);if(m[1]==='M')path.moveTo(...v);else if(m[1]==='L')path.lineTo(...v);else if(m[1]==='Q')path.quadraticCurveTo(...v);else if(m[1]==='C')path.bezierCurveTo(...v)}
  /* the outer outline is the one with the largest area; its direction tells holes from bodies */
  let big=0;path.subPaths.forEach(s=>{const r=T.ShapeUtils.area(s.getPoints());if(Math.abs(r)>Math.abs(big))big=r});
  const e=solid(path.toShapes(big>0),depth,bevel,slim);
  const c=new T.Box3().setFromBufferAttribute(e.attributes.position).getCenter(new T.Vector3());e.translate(-c.x,-c.y,-c.z);
  const r={g:e,x:c.x,y:c.y};cache.set(id,r);return r;
}

const text=new T.Group(),star=new T.Mesh(shape('*',84,25).g,metal);scene.add(text,star);
let W=0,H=0,on=true,show=false,mx=0,my=0,tx=0,ty=0,spin=0,last=0;
let reach=1,near=false,px=0,py=0;
export function layout(){
  if(!h1.offsetParent||!h1.firstChild)return;
  const R=hero.getBoundingClientRect(),em=parseFloat(getComputedStyle(h1).fontSize),k=em/1000,lang=document.documentElement.lang.slice(0,2);
  W=R.width;H=R.height;reach=em*1.9;
  gl.setPixelRatio(Math.min(devicePixelRatio||1,2));gl.setSize(W,H,false);
  cam.aspect=W/H;cam.position.z=H/2/Math.tan(cam.fov*Math.PI/360);cam.far=cam.position.z*3;cam.updateProjectionMatrix();
  text.clear();
  const node=h1.firstChild,s=node.data,r=document.createRange();
  for(let i=0;i<s.length;i++){
    if(!s[i].trim())continue;
    r.setStart(node,i);r.setEnd(node,i+1);
    const b=r.getBoundingClientRect(),cjk=s.charCodeAt(i)>0x2fff,q=shape(glyphs[lang+s[i]]?lang+s[i]:s[i],cjk?44:46,cjk?22:31,cjk?(lang==='ko'?22:16):28);
    if(!q)continue;
    const m=new T.Mesh(q.g,metal);m.scale.setScalar(k);
    m.position.set(b.left-R.left+q.x*k-W/2,H/2-(b.top-R.top+b.height*.8007-q.y*k),0);
    m.frustumCulled=false;m.userData.u=(b.left+b.width/2-R.left)/W;text.add(m);
  }
  /* the asterisk floats in the free space above the greeting */
  const top=Math.max(lede.getBoundingClientRect().bottom,next.getBoundingClientRect().bottom)-R.top,bot=h1.getBoundingClientRect().top-R.top,gap=bot-top,wide=W>700;
  const size=Math.min(gap*(wide?.96:.72),W*(wide?.3:.62));
  star.visible=size>70;star.scale.setScalar(size/520);
  star.position.set(wide?W*.18:W*.08,H/2-(top+gap*(wide?.46:.5)),0);
  if(!show){show=true;hero.prepend(canvas);requestAnimationFrame(()=>hero.classList.add('metal-on'))}
  draw(0);
}
function draw(dt){
  mx+=(tx-mx)*(1-Math.exp(-dt*4));my+=(ty-my)*(1-Math.exp(-dt*4));spin+=dt;
  const drift=still?0:Math.sin(spin*.35)*.1;
  scene.environmentRotation.set(my*.2,mx*.35+drift,0);
  for(const m of text.children){const d=m.userData.u*2-1-mx;m.rotation.set(my*.16,mx*.14-d*.08,0);
    /* thin only around the pointer: quick to thin, slow to fill out again */
    const v=near?Math.max(0,1-Math.hypot(m.position.x-px,m.position.y-py)/reach):0,to=v*v*(3-2*v),w=m.morphTargetInfluences;
    w[0]+=(to-w[0])*(1-Math.exp(-dt*(to>w[0]?9:3.2)))}
  star.rotation.set(.28+my*.5+Math.sin(spin*.5)*.08,-.5+mx*.9+Math.sin(spin*.3)*.35,.12+(still?0:spin*.07));
  gl.render(scene,cam);
}
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(on&&!document.hidden&&show&&h1.offsetParent)draw(dt);
  requestAnimationFrame(loop);
}
const move=e=>{const r=hero.getBoundingClientRect();px=e.clientX-r.left-W/2;py=H/2-(e.clientY-r.top);near=e.clientY>=r.top&&e.clientY<=r.bottom;tx=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));ty=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1))};
new IntersectionObserver(e=>{on=e[0].isIntersecting}).observe(hero);
new ResizeObserver(layout).observe(hero);
await document.fonts.ready;layout();
if(!still){addEventListener('pointermove',move,{passive:true});hero.addEventListener('pointerdown',move,{passive:true});
  const leave=()=>{near=false};hero.addEventListener('pointerleave',leave);addEventListener('pointercancel',leave);document.documentElement.addEventListener('pointerleave',leave);
  addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')setTimeout(leave,350)});
  requestAnimationFrame(t=>{last=t;loop(t)})}
export const thinness=()=>text.children.map(m=>+m.morphTargetInfluences[0].toFixed(2));
