"use strict";
/* ---------- Real 3D coins (WebGL). The face is cut from the original coin sprite sheet and wrapped on a modelled coin:
   two faces, bevels and a reeded edge. A shader lights it: key light, moving reflections, embossing read from the picture.
   Every coin turns with its own rotation matrix. One transparent canvas over the game draws the counter coin and all coins in flight. ---------- */
const Coin3D=(()=>{
 const VS=`attribute vec3 p;attribute vec3 n;attribute vec3 t;uniform mat3 R;uniform vec3 C;uniform vec2 V;varying vec3 vn,vp;varying vec3 vt;varying vec3 ax,ay;
 void main(){vec3 q=R*p;float w=1.0-q.z*0.16;vec2 s=C.xy+vec2(q.x,-q.y)*C.z/w;gl_Position=vec4(s.x/V.x*2.0-1.0,1.0-s.y/V.y*2.0,-q.z*0.4,1.0);vn=R*n;vp=q;vt=t;ax=R[0];ay=R[1];}`;
 /* t: xy = picture coordinates, z = 0 face, 1 bevel, 2 edge */
 const FS=`precision mediump float;varying vec3 vn,vp;varying vec3 vt;varying vec3 ax,ay;uniform sampler2D T;uniform float A,G;
 float lum(vec2 u){vec3 c=texture2D(T,u).rgb;return c.g;}
 vec3 sky(vec3 r){float y=r.y*0.5+0.5;vec3 c=mix(vec3(0.42,0.16,0.03),vec3(1.0,0.80,0.36),smoothstep(0.12,0.62,y));c=mix(c,vec3(1.0,0.98,0.90),smoothstep(0.66,0.80,y)*(1.0-smoothstep(0.90,1.0,y)*0.5));float b=smoothstep(0.93,1.0,sin(r.x*3.4+r.y*1.7+G)*0.5+0.5);return c+b*0.55;}
 void main(){
  vec3 n=normalize(vn),base;float gloss=1.0;
  if(vt.z<0.5){float e=1.0/220.0,h=lum(vt.xy);vec2 d=vec2(lum(vt.xy+vec2(e,0.0))-lum(vt.xy-vec2(e,0.0)),lum(vt.xy+vec2(0.0,e))-lum(vt.xy-vec2(0.0,e)));
   n=normalize(n-ax*d.x*1.9+ay*d.y*1.9);base=texture2D(T,vt.xy).rgb;gloss=mix(0.55,1.0,smoothstep(0.45,0.7,h));}
  else if(vt.z<1.5)base=vec3(1.0,0.80,0.16);
  else{float k=sin(vt.x*6.2832*44.0),g=smoothstep(-0.25,0.35,k);base=mix(vec3(0.62,0.26,0.02),vec3(0.98,0.60,0.12),g);n=normalize(n+vec3(-ay.y,ay.x,0.0)*0.0+normalize(cross(vec3(0.0,0.0,1.0),n)+1e-4)*cos(vt.x*6.2832*44.0)*0.28);gloss=0.4+0.6*g;}
  vec3 L=normalize(vec3(-0.45,0.72,0.75)),L2=normalize(vec3(0.8,-0.25,0.35)),E=vec3(0.0,0.0,1.0),H=normalize(L+E);
  float df=max(dot(n,L),0.0),bk=max(dot(n,L2),0.0),sp=pow(max(dot(n,H),0.0),46.0),fr=pow(1.0-max(n.z,0.0),3.0);
  vec3 r=reflect(-E,n),c=base*(0.64+0.46*df+0.14*bk);c=mix(c,c*0.35+sky(r)*base*1.15,0.34*gloss);c+=vec3(1.0,0.94,0.72)*(sp*0.85*gloss+fr*0.30);
  gl_FragColor=vec4(min(c,1.0)*A,A);}`;
 let gl=null,cvs=null,U={},cnt=0,ok=false,face=null,dp=1,cwid=0,chei=0,box={x:26,y:30,r:14},ang=0,vel=0,next=0,boxT=-1e9;
 const rot=new Float32Array(9);
 /* rotation: spin about the vertical axis, then tilt, then roll */
 function setRot(ry,rx,rz){const a=Math.cos(ry),b=Math.sin(ry),c=Math.cos(rx),d=Math.sin(rx),e=Math.cos(rz),f=Math.sin(rz);
  const m=[[a,0,b],[d*b,c,-d*a],[-c*b,d,c*a]],q=[[e*m[0][0]-f*m[1][0],e*m[0][1]-f*m[1][1],e*m[0][2]-f*m[1][2]],[f*m[0][0]+e*m[1][0],f*m[0][1]+e*m[1][1],f*m[0][2]+e*m[1][2]],m[2]];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)rot[i*3+j]=q[j][i];return rot}
 function mesh(){                                             /* radius 1, half thickness .13 */
  const v=[],N=56,D=.13,B=.055,put=(x,y,z,nx,ny,nz,u,w,k)=>v.push(x,y,z,nx,ny,nz,u,w,k);
  const uv=(x,y,s)=>[.5+x*.5*s,.5-y*.5];
  for(const s of [1,-1])for(let i=0;i<N;i++){const a=i/N*6.28319,b=(i+1)/N*6.28319,q=s>0?[a,b]:[b,a],r=1-B,z=D*s;
   put(0,0,z,0,0,s,.5,.5,0);for(const g of q){const x=Math.cos(g)*r,y=Math.sin(g)*r;put(x,y,z,0,0,s,...uv(x,y,s),0)}
   /* bevel ring */
   const pt=(g,o)=>{const c=Math.cos(g),d=Math.sin(g),R=o?1:r,Z=o?s*(D-B*.8):z,m=o?.86:.5,l=Math.hypot(m,1-m*.5);put(c*R,d*R,Z,c*m/l,d*m/l,s*(1-m*.5)/l,0,0,1)};
   pt(q[0],0);pt(q[0],1);pt(q[1],1);pt(q[0],0);pt(q[1],1);pt(q[1],0)}
  for(let i=0;i<N;i++){const a=i/N,b=(i+1)/N,z=D-B*.8,p=(k,Z)=>{const c=Math.cos(k*6.28319),d=Math.sin(k*6.28319);put(c,d,Z,c,d,0,k,0,2)};p(a,z);p(a,-z);p(b,-z);p(a,z);p(b,-z);p(b,z)}
  cnt=v.length/9;return new Float32Array(v);
 }
 function build(){
  gl=cvs.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'});if(!gl)return false;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
  const P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,VS));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))throw new Error('link');gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,mesh(),gl.STATIC_DRAW);
  ['p','n','t'].forEach((k,i)=>{const l=gl.getAttribLocation(P,k);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,36,i*12)});
  for(const k of ['R','C','V','T','A','G'])U[k]=gl.getUniformLocation(P,k);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,face);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.enable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);return true;
 }
 function size(){dp=Math.min(devicePixelRatio||1,2);cwid=innerWidth;chei=innerHeight;cvs.width=Math.round(cwid*dp);cvs.height=Math.round(chei*dp);if(gl)gl.viewport(0,0,cvs.width,cvs.height);boxT=-1e9}
 function coin(x,y,r,ry,rx,rz,a){
  if(ok){gl.uniformMatrix3fv(U.R,false,setRot(ry,rx,rz));gl.uniform3f(U.C,x,y,r);gl.uniform1f(U.A,a);gl.uniform1f(U.G,ry*1.3);gl.drawArrays(gl.TRIANGLES,0,cnt);return}
  /* no WebGL: the same picture, squeezed as it turns */
  const g=fb,c=Math.cos(ry);if(!g)return;g.save();g.globalAlpha=a;g.translate(x,y);g.rotate(-rz);g.scale(Math.max(.12,Math.abs(c)),1);g.beginPath();g.arc(0,0,r,0,6.2832);g.clip();if(face)g.drawImage(face,-r,-r,r*2,r*2);else{g.fillStyle='#ffc21a';g.fill()}g.restore();
 }
 let fb=null;
 /* called once per frame by the game loop; fly(x,y,r,ry,rx,rz,a) is handed every coin in the air */
 function frame(now,dt,hud,each){
  if(!cvs)return;
  if(now-boxT>60){boxT=now;const b=document.getElementById('coinBox').getBoundingClientRect();box={x:b.left+b.width/2,y:b.top+b.height/2,r:b.width/2}}
  if(ok){gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(U.V,cwid,chei)}else if(fb){fb.setTransform(dp,0,0,dp,0,0);fb.clearRect(0,0,cwid,chei)}
  if(now>next&&vel<.6){vel+=7.5;next=now+2600+Math.random()*2600}                      /* a turn now and then */
  vel*=Math.exp(-dt/520);ang+=vel*dt/1000;                                             /* glides back to face the player */
  {const rest=Math.round(ang/3.14159)*3.14159;if(vel<1.6)ang+=(rest-ang)*(1-Math.exp(-dt/260))}
  if(hud>0)coin(box.x,box.y,box.r,calm()?0:ang,.14,0,hud);
  each(coin);
 }
 async function init(){
  cvs=document.getElementById('coins3d');size();
  try{face=await Assets.image(ASSET_PATHS.sprites.coinFace)}catch(e){}
  try{ok=!!face&&build()}catch(e){ok=false;console.warn('coin shader:',e.message)}
  if(ok){size();cvs.addEventListener('webglcontextlost',e=>{e.preventDefault();ok=false});cvs.addEventListener('webglcontextrestored',()=>{try{ok=build();size()}catch(x){}})}
  else if(!gl)fb=cvs.getContext('2d');
  addEventListener('resize',size);
 }
 return{init,frame,kick(){vel=Math.min(26,vel+2.6)},get box(){return box},get gl(){return ok}};
})();
Coin3D.init();
