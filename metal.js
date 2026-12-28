/* The metal asterisk at the end of the greeting. index.html puts a plain * there first; this draws over its place. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const canvas=document.createElement('canvas');canvas.className='metal';
const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
gl.setClearColor(0,0);
/* one unit is one em/1000; the view is 1100 units wide, the same as .metal in the page */
const scene=new T.Scene(),cam=new T.PerspectiveCamera(24,1,100,9000);cam.position.z=550/Math.tan(12*Math.PI/180);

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
const metal=new T.MeshStandardMaterial({color:0xb4b4b6,metalness:1,roughness:.13});

/* extrude with a round edge; normals come from the outline itself, so straight strokes shade evenly and curves stay smooth */
function solid(shapes,depth,b){
  const P=[],N=[],S=8,tri=(a,b,c)=>{for(const v of [a,b,c]){P.push(v[0],v[1],v[2]);N.push(v[3],v[4],v[5]);}};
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
      const at=(w,m,[c,z,o])=>[...put(w,b*(1-c)),o+z*b,m.x*c,m.y*c,z];
      for(let i=0;i<n;i++){const A=V[i],B=V[(i+1)%n];
        for(let s=0;s<prof.length-1;s++){const a=at(A,A.v,prof[s]),c=at(B,B.u,prof[s]),d=at(B,B.u,prof[s+1]),e=at(A,A.v,prof[s+1]);tri(a,c,d);tri(a,d,e)}}
      rings.push(...V);
    }
    /* the flat face, cut to the inset outline so it never covers the round edge */
    let k=0;const inset=q=>q.map(()=>{const v=rings[k++];return new T.Vector2(...put(v,b*.8))}),fo=inset(outer),fh=holes.map(inset);
    for(const [a,c,d] of T.ShapeUtils.triangulateShape(fo,fh))for(const z of [1,-1]){
      const w=i=>[...put(rings[i],b),z*(depth/2+b),0,0,z];
      z>0?tri(w(a),w(c),w(d)):tri(w(a),w(d),w(c));
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
  return g;
}
/* three equal bars crossing: parallel sides, square section, one small radius on every edge and corner */
const HALF=34,ARM=206,ROUND=11;
function outline(){
  const P=[],out=[],at=(a,x,y)=>new T.Vector2(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a));
  for(let k=0;k<6;k++){const a=Math.PI/2+k*Math.PI/3;P.push(at(a,ARM,-HALF),at(a,ARM,HALF),at(a+Math.PI/6,HALF*2,0))}
  P.forEach((p,i)=>{
    const u=P[(i+17)%18].clone().sub(p).normalize(),v=P[(i+1)%18].clone().sub(p).normalize(),h=Math.acos(u.dot(v))/2;
    const c=p.clone().addScaledVector(u.clone().add(v).normalize(),ROUND/Math.sin(h)),a=p.clone().addScaledVector(u,ROUND/Math.tan(h)).sub(c),b=p.clone().addScaledVector(v,ROUND/Math.tan(h)).sub(c);
    const turn=Math.atan2(a.x*b.y-a.y*b.x,a.dot(b));
    for(let n=0;n<=10;n++)out.push(a.clone().rotateAround(new T.Vector2(),turn*n/10).add(c));
  });
  return new T.Shape(out);
}
const star=new T.Mesh(solid([outline()],(HALF-ROUND)*2,ROUND),metal);star.scale.setScalar(1.36);scene.add(star);

/* it rests quietly; the pointer makes it lean, slide a little and turn, and a spring brings it home */
/* on touch screens, where nothing hovers, it drifts and turns slowly by itself and scrolling gives it a push */
const REACH=95,TOUCH=matchMedia('(hover:none)').matches&&!matchMedia('(prefers-reduced-motion:reduce)').matches,DRIFT=.32;
let seen=false;
const covered=()=>/^#(p-|email)/.test(location.hash),alive=()=>TOUCH&&seen&&!covered();
let px=0,py=0,near=false,x=0,y=0,vx=0,vy=0,rx=0,ry=0,turn=0,spin=0,raf=0,last=0,em=0;
function draw(){
  star.position.set(x,y,0);
  star.rotation.set(.26+ry,-.42+rx,.12+turn);
  scene.environmentRotation.set(ry*.5,rx*.8,0);
  gl.render(scene,cam);
}
function step(now){
  const dt=Math.min(.033,(now-last)/1000)||.016;last=now;
  let gx=0,gy=0,k=0;const own=alive();
  if(own&&!near){gx=.42*Math.sin(now*.00085);gy=.34*Math.sin(now*.0006+1)}
  if(near&&em){
    const b=canvas.getBoundingClientRect(),dx=(px-b.left-b.width/2)/em,dy=(b.top+b.height/2-py)/em,d=Math.hypot(dx,dy)||1;
    k=Math.min(1,d/1.2)*(.35+.65*Math.exp(-d/5));gx=dx/d*k;gy=dy/d*k;
  }
  vx+=((gx*REACH-x)*70-vx*11)*dt;vy+=((gy*REACH-y)*70-vy*11)*dt;x+=vx*dt;y+=vy*dt;
  const l=Math.hypot(x,y);if(l>REACH*1.25){x*=REACH*1.25/l;y*=REACH*1.25/l}
  const e=1-Math.exp(-dt*6);rx+=(gx*.75-rx)*e;ry+=(-gy*.6-ry)*e;
  /* six arms: any turn settles on the nearest sixth, so it always comes back to the same shape */
  const sixth=Math.PI/3,home=Math.round(turn/sixth)*sixth;
  spin+=(TOUCH?(DRIFT-spin)*1.5:(home-turn)*26-spin*3.2)*dt;turn+=spin*dt;
  draw();
  const busy=TOUCH?own:near&&moved>now-1500||Math.abs(vx)+Math.abs(vy)>.5||Math.abs(spin)+Math.abs(home-turn)>.002||Math.abs(gx*.75-rx)+Math.abs(gy*.6+ry)>.002;
  raf=busy&&canvas.isConnected?requestAnimationFrame(step):0;
}
let moved=0;
const wake=()=>{if(!raf&&em){last=performance.now();raf=requestAnimationFrame(step)}};
/* called by the page whenever the greeting is written again */
export function attach(){
  const at=document.querySelector('.ast i');if(!at)return;
  if(canvas.parentNode!==at)at.append(canvas);
  if(!at.offsetParent)return;
  em=parseFloat(getComputedStyle(at).fontSize);
  gl.setPixelRatio(Math.min(3,Math.max(2,devicePixelRatio||1)));gl.setSize(em*1.1,em*1.1,false);
  draw();document.querySelector('.hero').classList.add('metal-on');
}
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const move=e=>{
    const n=performance.now(),dt=Math.max(8,n-moved);
    if(near&&dt<120&&em){
      /* passing by gives it a turn, like brushing a pinwheel */
      const b=canvas.getBoundingClientRect(),ax=(e.clientX-b.left-b.width/2)/em,ay=(b.top+b.height/2-e.clientY)/em,d=Math.hypot(ax,ay);
      if(d<1.1)spin+=Math.max(-3,Math.min(3,(ax*-(e.clientY-py)-ay*(e.clientX-px))/em*(1.1-d)*26));
      spin=Math.max(-9,Math.min(9,spin));
    }
    px=e.clientX;py=e.clientY;near=true;moved=n;wake();
  },leave=()=>{near=false;wake()};
  addEventListener('pointermove',move,{passive:true});addEventListener('pointerdown',move,{passive:true});
  addEventListener('pointercancel',leave);document.documentElement.addEventListener('pointerleave',leave);
  addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')leave()});
}
if(TOUCH){
  let sy=scrollY;
  new IntersectionObserver(([e])=>{seen=e.isIntersecting;if(seen)wake()}).observe(canvas);
  addEventListener('hashchange',()=>{sy=scrollY;if(alive())wake()});
  addEventListener('scroll',()=>{
    const d=Math.max(-.8,Math.min(.8,(scrollY-sy)/(em||1)));sy=scrollY;
    if(!alive())return;
    spin=Math.max(-9,Math.min(9,spin+d*5));vy-=d*900;ry=Math.max(-.6,Math.min(.45,ry+d*.3));wake();
  },{passive:true});
}
addEventListener('resize',attach);
export const state=()=>({x:Math.round(x),y:Math.round(y),turn:+turn.toFixed(2),busy:!!raf});
