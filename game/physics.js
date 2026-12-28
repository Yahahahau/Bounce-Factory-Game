"use strict";
/* ---------- Ball physics. Continuous collision: each step finds the exact moment and point of contact between the
   round ball and the rounded tiles, so balls never tunnel, jitter or lose their angle, at any speed ----------
   Obstacles: {position:{x,y},hw,hh,cr} = half width, half height, corner radius. */
const Phys=(()=>{
 const H={t:0,nx:0,ny:0,o:null,s:-1};                         /* last hit, reused to avoid garbage */
 /* moving point (x,y)+(dx,dy)*t against a rounded box grown by the ball radius; true if it hits before `best` */
 function sweepBox(x,y,dx,dy,o,r,best){
  const hw=o.hw+r,hh=o.hh+r,c=o.cr+r,px=x-o.position.x,py=y-o.position.y;
  if(px+Math.max(0,dx)<-hw||px+Math.min(0,dx)>hw||py+Math.max(0,dy)<-hh||py+Math.min(0,dy)>hh)return false;
  let t0=-1e9,t1=1e9,nx=0,ny=0;
  if(Math.abs(dx)<1e-9){if(Math.abs(px)>hw)return false}else{const a=(-hw-px)/dx,b=(hw-px)/dx,lo=Math.min(a,b);t1=Math.max(a,b);t0=lo;nx=dx>0?-1:1}
  if(Math.abs(dy)<1e-9){if(Math.abs(py)>hh)return false}else{const a=(-hh-py)/dy,b=(hh-py)/dy,lo=Math.min(a,b),hi=Math.max(a,b);if(lo>t0){t0=lo;nx=0;ny=dy>0?-1:1}if(hi<t1)t1=hi}
  if(t0>t1||t1<0||t0>=best)return false;
  const te=Math.max(0,t0),ex=px+dx*te,ey=py+dy*te,ix=hw-c,iy=hh-c;
  if(Math.abs(ex)>ix&&Math.abs(ey)>iy){                       /* entering through a corner square: test the corner arc */
   const cx=ex<0?-ix:ix,cy=ey<0?-iy:iy,fx=px-cx,fy=py-cy,A=dx*dx+dy*dy,B=fx*dx+fy*dy,C=fx*fx+fy*fy-c*c,D=B*B-A*C;
   if(D<0||B>=0)return false;const t=(-B-Math.sqrt(D))/A;if(t<0||t>=best)return false;
   H.t=t;H.nx=(fx+dx*t)/c;H.ny=(fy+dy*t)/c;H.o=o;H.s=-1;return true;
  }
  if(t0<0)return false;                                       /* started inside: `unstick` deals with it */
  H.t=t0;H.nx=nx;H.ny=ny;H.o=o;H.s=-1;return true;
 }
 /* earliest contact along a move with walls (left 0, top 1, right 2) and tiles */
 function sweep(x,y,dx,dy,r,W,list){
  let best=1,hit=false;
  const wall=(t,nx,ny,s)=>{if(t>=0&&t<best){best=H.t=t;H.nx=nx;H.ny=ny;H.o=null;H.s=s;hit=true}};
  if(dx<0)wall((r-x)/dx,1,0,0);if(dx>0)wall((W-r-x)/dx,-1,0,2);if(dy<0)wall((r-y)/dy,0,1,1);
  let wt=H.t,wx=H.nx,wy=H.ny,ws=H.s,tile=false;
  for(const o of list){if(o.bf.dead)continue;if(sweepBox(x,y,dx,dy,o,r,best)){best=H.t;hit=tile=true}}
  if(hit&&!tile){H.t=wt;H.nx=wx;H.ny=wy;H.s=ws;H.o=null}
  return hit?H:null;
 }
 /* push a ball out of a tile that moved or appeared on top of it; returns the tile if it was touching */
 function unstick(p,r,o){
  const hw=o.hw+r,hh=o.hh+r,c=o.cr+r,px=p.x-o.position.x,py=p.y-o.position.y,ax=Math.abs(px),ay=Math.abs(py);if(ax>=hw||ay>=hh)return false;
  const ix=hw-c,iy=hh-c,sx=px<0?-1:1,sy=py<0?-1:1;let nx,ny,d;
  if(ax>ix&&ay>iy){const fx=ax-ix,fy=ay-iy,l=Math.hypot(fx,fy)||1e-6;d=c-l;if(d<=0)return false;nx=fx/l*sx;ny=fy/l*sy}
  else if(hw-ax<hh-ay){d=hw-ax;nx=sx;ny=0}else{d=hh-ay;nx=0;ny=sy}
  p.x+=nx*(d+.02);p.y+=ny*(d+.02);H.t=0;H.nx=nx;H.ny=ny;H.o=o;H.s=-1;return true;
 }
 return{sweep,unstick,H};
})();
const turn=(v,a)=>{const c=Math.cos(a),s=Math.sin(a),x=v.x*c-v.y*s;v.y=v.x*s+v.y*c;v.x=x};
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));

/* one 60 Hz step of one ball. onHit(ball,tile|null,nx,ny,px,py,side) runs at the contact, before the bounce */
function moveBall(b,onHit){
 const p=b.position,v=b.velocity,B=b.bx,T=spd();let s=Math.hypot(v.x,v.y)||1;
 /* magnetic pull: a strong, smooth turn towards the finger */
 if(B.pull){const q=B.pull,dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),da=wrapA(Math.atan2(dy,dx)-Math.atan2(v.y,v.x));
  turn(v,Math.max(-.36,Math.min(.36,da*.55)));if(--q.n<=0||d<16)B.pull=null;s+=(T*1.35-s)*.25}
 /* spin bends the path a little and wears off */
 else if(Math.abs(B.spin)>.0004){turn(v,B.spin);B.spin*=.955}
 /* never a flat, endless side-to-side: ease the angle, no sudden snap */
 if(!B.pull&&Math.abs(v.y)<s*.2){const up=v.y<=0?-1:1,da=wrapA(up*1.5708-Math.atan2(v.y,v.x));turn(v,Math.sign(da)*.014)}
 /* speed settles back to the SPEED level after every kick */
 s+=(T-s)*.05;s=Math.max(T*.72,Math.min(T*1.7,s));{const l=Math.hypot(v.x,v.y)||1;v.x*=s/l;v.y*=s/l}
 B.path.length=0;B.path.push(0,p.x,p.y);
 for(const o of blocks)if(!o.bf.dead&&Phys.unstick(p,R,o)){const h=Phys.H,nx=h.nx,ny=h.ny,vn=v.x*nx+v.y*ny;if(vn<0){onHit(b,o,nx,ny,p.x-nx*R,p.y-ny*R,-1);v.x-=2*vn*nx;v.y-=2*vn*ny}}
 p.x=Math.max(R,Math.min(W-R,p.x));
 let left=1;
 for(let i=0;i<12&&left>1e-5;i++){
  const h=Phys.sweep(p.x,p.y,v.x*left,v.y*left,R,W,blocks);
  if(!h){p.x+=v.x*left;p.y+=v.y*left;break}
  const {nx,ny,o,s:side}=h,go=h.t*left;p.x+=v.x*go;p.y+=v.y*go;left-=go;B.path.push(1-left,p.x,p.y);
  if(onHit(b,o,nx,ny,p.x-nx*R,p.y-ny*R,side)===false)return;  /* the wave ended on this hit */
  /* true mirror bounce; BOUNCE decides how much speed survives it */
  const vn=v.x*nx+v.y*ny,vt=-v.x*ny+v.y*nx,l0=Math.hypot(v.x,v.y);v.x-=2*vn*nx;v.y-=2*vn*ny;
  const k=o&&o.bf.t==='b'?Math.max(1,T*1.5/l0):rest();v.x*=k;v.y*=k;
  if(o){B.spin=Math.max(-.02,Math.min(.02,B.spin*.3+vt/l0*.017));B.pull=null}
  p.x+=nx*.01;p.y+=ny*.01;
 }
 B.path.push(1,p.x,p.y);
}
/* where a ball is drawn between two steps: follows the real path, corners included */
function ballAt(b,a,out){
 const q=b.bx.path,n=q.length;if(n<6){out.x=b.position.x;out.y=b.position.y;return out}
 let i=3;while(i<n-3&&q[i]<a)i+=3;const t0=q[i-3],t1=q[i],k=t1>t0?Math.max(0,Math.min(1,(a-t0)/(t1-t0))):1;
 out.x=q[i-2]+(q[i+1]-q[i-2])*k;out.y=q[i-1]+(q[i+2]-q[i-1])*k;return out;
}
