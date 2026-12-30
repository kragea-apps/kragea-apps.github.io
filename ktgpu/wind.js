'use strict';
// Transport comes from the selected hour's signed east/north components, not random directions.
class WindTrails {
 static TRAIL=8; static W=48; static H=36; static MASK=256;
 constructor(map,budget){this.limit=budget.particleCount;this.interval=budget.motionMs;this.id='kt-wind-vectors';this.type='custom';this.renderingMode='2d';this.map=map;this.fields=[];this.token=-1;this.user=false;this.last=0;this.segments=0;this.mode=0;this.timer=0;this.anim=matchMedia('(prefers-reduced-motion: reduce)');this.p=Array.from({length:this.limit},()=>({life:0,history:new Float64Array(WindTrails.TRAIL*2),head:-1,count:0,trailClock:0}));this.data=new Float32Array(this.p.length*WindTrails.TRAIL*6);this.changed=()=>this.map.triggerRepaint();this.anim.addEventListener('change',this.changed);document.addEventListener('visibilitychange',this.changed);}
 pause(){clearTimeout(this.timer);this.timer=0;this.last=0;this.segments=0;}
 resumeAfterGesture(){if(this.user&&this.fields.length&&!this.anim.matches&&!document.hidden)this.map.triggerRepaint();}
 enable(on){if(this.user!==on){this.user=on;this.pause();this.map.triggerRepaint();}}
 schedule(delay){if(!this.timer)this.timer=setTimeout(()=>{this.timer=0;this.resumeAfterGesture();},delay);}
 reset(g){this.token=g;this.fields=[];this.p.forEach(p=>p.life=0);this.pause();this.map.triggerRepaint();}
 async load(g,parts,mode=0){this.reset(g);this.mode=mode;try{
  const all=await Promise.all(parts.filter(q=>q.wind===true).sort((a,b)=>Number(b.regional===true)-Number(a.regional===true)).map(async q=>{
   const r=await fetch(q.vec??`/ktgpu/frame/${g}-${q.i}.vec`,{cache:'no-store'});if(!r.ok)throw new Error('No vector field');const bytes=await r.arrayBuffer();if(bytes.byteLength!==WindTrails.W*WindTrails.H*4+(mode===1?WindTrails.MASK**2/8:0))throw new Error('Invalid vector field');
   const a=maplibregl.MercatorCoordinate.fromLngLat([q.w,q.n]),b=maplibregl.MercatorCoordinate.fromLngLat([q.e,q.s]);return {a,b,view:new DataView(bytes)};
  }));if(this.token===g){this.fields=all;this.map.triggerRepaint();}
 }catch(_){/* The scalar forecast is still available. No substitute motion. */}}
 onAdd(map,gl){
  // Each forecast segment is two projected endpoints. Extrude on the GPU in device pixels,
  // so visibility does not depend on WebGL implementations clamping line widths to one.
  const vs=`#version 300 es
   precision highp float; in vec3 tail; in vec3 head; uniform mat4 matrix;
   uniform vec2 viewport; uniform float halfWidth; out float alpha; out float side;
   void main(){
    int id=gl_VertexID; bool atHead=id==2||id==3||id==5; float signSide=id==0||id==2||id==3?-1.:1.;
    vec4 a=matrix*vec4(tail.xy,0.,1.); vec4 b=matrix*vec4(head.xy,0.,1.);
    vec2 v=(b.xy/b.w-a.xy/a.w)*viewport;
    vec2 normal=vec2(-v.y,v.x)/max(.00001,length(v));
    vec4 pos=atHead?b:a; pos.xy+=normal*2.*halfWidth*signSide*pos.w/viewport;
    gl_Position=pos;alpha=atHead?head.z:tail.z;side=signSide;
   }`;
  const fs=`#version 300 es
   precision mediump float; uniform vec3 ink; in float alpha; in float side; out vec4 color;
   void main(){
    float edge=abs(side);float coverage=(1.-smoothstep(.62,1.,edge))*alpha;
    vec3 tone=mix(ink,vec3(.06,.12,.18),smoothstep(.44,.80,edge));
    color=vec4(tone*coverage,coverage);
   }`;
  const shader=(t,src)=>{const h=gl.createShader(t);gl.shaderSource(h,src);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){gl.deleteShader(h);return null;}return h;};
  const a=shader(gl.VERTEX_SHADER,vs),b=shader(gl.FRAGMENT_SHADER,fs);if(!a||!b){if(a)gl.deleteShader(a);if(b)gl.deleteShader(b);return;}
  const program=gl.createProgram();gl.attachShader(program,a);gl.attachShader(program,b);gl.linkProgram(program);gl.deleteShader(a);gl.deleteShader(b);if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
  this.program=program;this.matrix=gl.getUniformLocation(program,'matrix');this.viewport=gl.getUniformLocation(program,'viewport');this.halfWidth=gl.getUniformLocation(program,'halfWidth');this.ink=gl.getUniformLocation(program,'ink');this.buf=gl.createBuffer();this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);gl.bufferData(gl.ARRAY_BUFFER,this.data.byteLength,gl.STREAM_DRAW);
  for(const [name,offset] of [['tail',0],['head',12]]){const pos=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,offset);gl.vertexAttribDivisor(pos,1);}gl.bindVertexArray(null);
 }
 onRemove(map,gl){clearTimeout(this.timer);if(this.program){gl.deleteProgram(this.program);gl.deleteBuffer(this.buf);gl.deleteVertexArray(this.vao);this.program=null;}this.anim.removeEventListener('change',this.changed);document.removeEventListener('visibilitychange',this.changed);}
 seed(p,w,e,n,s){p.x=w+Math.random()*(e-w);p.y=n+Math.random()*(s-n);p.life=.9+Math.random()*1.25;p.age=0;p.count=0;p.head=-1;p.trailClock=0;this.save(p);}
 vector(x,y){x-=Math.floor(x);const w=WindTrails.W,h=WindTrails.H;for(const f of this.fields){if(x<f.a.x||x>f.b.x||y<f.a.y||y>f.b.y)continue;
  const ix=Math.min(w-1,Math.max(0,Math.round((x-f.a.x)/(f.b.x-f.a.x)*(w-1)))),iy=Math.min(h-1,Math.max(0,Math.round((y-f.a.y)/(f.b.y-f.a.y)*(h-1)))),pos=(iy*w+ix)*4;
  const u=f.view.getInt16(pos,true),v=f.view.getInt16(pos+2,true);if(u!==-32768&&v!==-32768){this.east=u;this.north=v;this.hit=f;return true;}
 }return false;}
 // Require every contributing cell. Never animate a missing corner as a zero vector.
 flow(x,y){x-=Math.floor(x);const w=WindTrails.W,h=WindTrails.H;
  for(const f of this.fields){if(x<f.a.x||x>f.b.x||y<f.a.y||y>f.b.y)continue;
   const rx=Math.min(w-1,Math.max(0,(x-f.a.x)/(f.b.x-f.a.x)*(w-1))),ry=Math.min(h-1,Math.max(0,(y-f.a.y)/(f.b.y-f.a.y)*(h-1)));
   const ix=Math.min(w-2,Math.floor(rx)),iy=Math.min(h-2,Math.floor(ry)),fx=rx-ix,fy=ry-iy;
   let east=0,north=0;
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const q=(i?fx:1-fx)*(j?fy:1-fy);if(q<=1e-7)continue;
    const at=((iy+j)*w+ix+i)*4,u=f.view.getInt16(at,true),v=f.view.getInt16(at+2,true);if(u===-32768||v===-32768)return false;
    east+=u*q;north+=v*q;
   }
   this.east=east;this.north=north;this.hit=f;return true;
  }return false;
 }
 save(p){p.head=(p.head+1)%WindTrails.TRAIL;p.history[p.head*2]=p.x;p.history[p.head*2+1]=p.y;p.count=Math.min(WindTrails.TRAIL,p.count+1);}
 trail(p,i,fade){
  const n=WindTrails.TRAIL,h=p.history;let prev=(p.head-p.count+1+n)%n;
  for(let j=1;j<p.count;j++){
   const cur=(prev+1)%n,a=(n-p.count+j)/(n+1);i=this.segment(i,h[prev*2],h[prev*2+1],h[cur*2],h[cur*2+1],fade*.85*a,fade*.85*(a+1/(n+1)));prev=cur;
  }
  const x=h[p.head*2],y=h[p.head*2+1];
  if(x!==p.x||y!==p.y)i=this.segment(i,x,y,p.x,p.y,fade*.83,fade);
  return i;
 }
 wet(f,x0,y0,x1,y1){
  const M=WindTrails.MASK,xspan=f.b.x-f.a.x,yspan=f.b.y-f.a.y,k=Math.floor((x0+x1)*.5);
  const a=(x0-k-f.a.x)/xspan*M,b=(x1-k-f.a.x)/xspan*M,c=(y0-f.a.y)/yspan*M,d=(y1-f.a.y)/yspan*M;
  if(Math.min(a,b,c,d)<0||Math.max(a,b,c,d)>=M)return false;
  const L=Math.floor(Math.min(a,b))-1,R=Math.floor(Math.max(a,b))+1,T=Math.floor(Math.min(c,d))-1,B=Math.floor(Math.max(c,d))+1;
  if(L<0||T<0||R>=M||B>=M||(R-L+1)*(B-T+1)>72)return false;
  const start=WindTrails.W*WindTrails.H*4;
  for(let y=T;y<=B;y++)for(let x=L;x<=R;x++){const bit=y*M+x;if(!(f.view.getUint8(start+(bit>>3))&(1<<(bit&7))))return false;}
  return true;
 }
 segment(i,x,y,a,b,lo,hi){const d=this.data;d[i++]=x;d[i++]=y;d[i++]=lo;d[i++]=a;d[i++]=b;d[i++]=hi;return i;}
 scalar(t,w,e,n,s){
  const d=this.data,budget=Math.floor(this.limit/3),aspect=Math.max(.1,Math.min(6,(s-n)/(e-w))),cells=Math.max(2,Math.min(18,Math.floor(Math.sqrt(budget/aspect)))),rows=Math.max(2,Math.floor(budget/cells)),dx=(e-w)/cells,dy=(s-n)/rows;let i=0;
  for(let y=0;y<rows;y++)for(let x=0;x<cells&&i+24<=d.length;x++){
   const gx=w+(x+.5+(y%2)*.15)*dx,gy=n+(y+.5)*dy;if(!this.vector(gx,gy))continue;
   const v=this.east*.1,phase=(t*.001+(x*17+y*11)*.134)%1,pulse=Math.sin(Math.PI*phase),vort=this.mode===8;
   if(vort){if(Math.abs(v)<.25)continue;const a=phase*Math.PI*2*(v>0?-1:1),r=dx*(.085+Math.min(.075,Math.abs(v)*.035));
    for(let j=0;j<4;j++){const a0=a+j*.36,a1=a0+.36;i=this.segment(i,gx+Math.cos(a0)*r,gy+Math.sin(a0)*r,gx+Math.cos(a1)*r,gy+Math.sin(a1)*r,.5,.48+j*.09);}
   }else if(this.mode===3){if(v<.14)continue;const amp=Math.min(1,v/5),shift=(phase-.5)*dy*.26;
    i=this.segment(i,gx,gy+shift-dy*.075,gx,gy+shift+dy*(.075+amp*.11),.35*pulse,(.64+amp*.32)*pulse);
   }else if(this.mode===5){if(v<.13)continue;const r=dx*.058,cy=gy+(phase-.5)*dy*.22;
    for(let j=0;j<3;j++){const a=j*Math.PI/3,tx=Math.cos(a)*r,ty=Math.sin(a)*r;i=this.segment(i,gx-tx,cy-ty,gx+tx,cy+ty,.65*pulse,.65*pulse);}
   }else if(this.mode===4){if(v<22)continue;const r=dx*(.085+.06*v/100),cy=gy+dy*.07*pulse;
    for(let j=0;j<3;j++){const a0=j*.63,a1=a0+.63;i=this.segment(i,gx+Math.cos(a0)*r,cy-Math.sin(a0)*r,gx+Math.cos(a1)*r,cy-Math.sin(a1)*r,.66*pulse,.66*pulse);}
   }
  }
  return i;
 }
 draw(gl,matrix,upload){
  const i=this.segments*6;if(!i)return;gl.useProgram(this.program);gl.bindVertexArray(this.vao);
  if(upload){gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data,0,i);}
  const canvas=this.map.getCanvas?.(),density=canvas?Math.min(3,Math.max(1,canvas.width/Math.max(1,canvas.clientWidth))):1;
  const sea=this.mode===1;gl.uniform2f(this.viewport,gl.drawingBufferWidth,gl.drawingBufferHeight);
  gl.uniform1f(this.halfWidth,sea?Math.max(.75,density*.68):(this.mode===3?1.62:1.38)*density);
  if(this.mode===3)gl.uniform3f(this.ink,.12,.25,.47);else if(this.mode===9)gl.uniform3f(this.ink,1.,.96,.82);else if(sea)gl.uniform3f(this.ink,.66,1.,.98);else gl.uniform3f(this.ink,.92,.99,1.);
  gl.uniformMatrix4fv(this.matrix,false,matrix);gl.drawArraysInstanced(gl.TRIANGLES,0,6,this.segments);gl.bindVertexArray(null);
 }
 render(gl,options){
  const matrix=options?.defaultProjectionData?.mainMatrix;if(!matrix||!this.program||!this.user||this.anim.matches||document.hidden||!this.fields.length||this.map.isMoving()){this.pause();return;}
  const ts=performance.now();
  // Gestures get the renderer to themselves. At rest the effect wakes at a bounded cadence.
  const due=this.last?this.interval-(ts-this.last):0;
  if(due>1){this.draw(gl,matrix,false);this.schedule(Math.ceil(due));return;}
  const dt=this.last?Math.min(.09,(ts-this.last)/1000):1/60;this.last=ts;
  const b=this.map.getBounds(),origin=this.map.getCenter().lng,wc=Math.max(0.014,Math.min(360,b.getEast()-b.getWest())),w=(origin-wc/2+180)/360,e=w+wc/360;
  const n=maplibregl.MercatorCoordinate.fromLngLat([0,b.getNorth()]).y,s=maplibregl.MercatorCoordinate.fromLngLat([0,b.getSouth()]).y;
  const canvas=this.map.getCanvas?.(),density=canvas?Math.max(25,Math.min(this.limit,Math.round(canvas.clientWidth*canvas.clientHeight/2700))):this.limit;
  const k=(e-w)*.00070,wave=this.mode===1,scalar=this.mode===3||this.mode===4||this.mode===5||this.mode===8;let i=0,count=0;
  if(scalar)i=this.scalar(ts,w,e,n,s);
  else for(const p of this.p){if(count++>=Math.min(density,wave?Math.ceil(this.limit*.62):this.limit))break;if(p.life<=0||p.x<w||p.x>e||p.y<n||p.y>s)this.seed(p,w,e,n,s);p.life-=dt;p.age+=dt;
   if(!(wave?this.vector(p.x,p.y):this.flow(p.x,p.y))||Math.abs(this.east)+Math.abs(this.north)<(wave?2:5)){p.life=0;continue;}
   const fade=Math.min(1,p.age*5,Math.max(0,p.life*5)),u=this.east,v=this.north;
   if(wave){const f=this.hit,l=Math.hypot(u,v),r=(e-w)*(.0055+Math.min(.003,l*.00013)),x=p.x,y=p.y;
    const dx=v*r/l,dy=u*r/l,nextX=x+u*k*dt,nextY=y-v*k*dt;
    if(!this.wet(f,x-dx,y-dy,x+dx,y+dy)||!this.wet(f,x,y,nextX,nextY)){p.life=0;continue;}
    i=this.segment(i,x-dx,y-dy,x+dx,y+dy,.7*fade,.92*fade);p.x=nextX;p.y=nextY;
   }else {
    // Midpoint step follows turning fields. Reject missing points before appending any segment.
    if(!this.flow(p.x+u*k*dt*.5,p.y-v*k*dt*.5)){p.life=0;continue;}
    const x=p.x+this.east*k*dt,y=p.y-this.north*k*dt;
    if(!this.flow(x,y)){p.life=0;continue;}
    p.x=x;p.y=y;p.trailClock+=dt;
    i=this.trail(p,i,fade);
    if(p.trailClock>=.064){this.save(p);p.trailClock=0;}
   }
  }
  this.segments=i/6;this.draw(gl,matrix,true);
  this.schedule(this.interval);
 }
}
