import {pixels,vectors,layerFields,isScalarMotion,meshVorticity,gridSample,band} from '/stable_weather.mjs';
const regular=(x,nullable=false,grid=null)=>{const size=grid&&Array.isArray(grid.lat)?grid.lat.length*grid.lon.length:108;return Array.isArray(x)&&x.length===size&&x.every(n=>Number.isFinite(n)||(nullable&&n===null));};
const masks=new Map();
async function oceanMask(i){if(!masks.has(i))masks.set(i,fetch('/masks/'+i+'.png').then(r=>{if(!r.ok)throw Error('coast mask');return r.blob();}).then(createImageBitmap));return await masks.get(i);}
function oceanVector(frame,w,e,pixels,width,height){
 const angle=frame.direction.map((d,i)=>d===null||frame.waves[i]===null||frame.waves[i]<.12?null:d*Math.PI/180),east=angle.map((r,i)=>r===null?null:-Math.sin(r)*frame.waves[i]),north=angle.map((r,i)=>r===null?null:-Math.cos(r)*frame.waves[i]);
 const trail=vectors({east,north,grid:frame.grid},w,e,true);if(!trail)return null;
 const n=256,out=new Uint8Array(trail.length+n*n/8);out.set(trail);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const x0=Math.max(0,Math.floor(x*width/n)-1),x1=Math.min(width-1,Math.ceil((x+1)*width/n)),y0=Math.max(0,Math.floor(y*height/n)-1),y1=Math.min(height-1,Math.ceil((y+1)*height/n));let good=true;
  outer:for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)if(pixels[(j*width+i)*4+3]<250){good=false;break outer;}
  if(good){const bit=y*n+x;out[trail.length+(bit>>3)]|=1<<(bit&7);}
 }return out;
}
self.onmessage=async e=>{
 const {g,mode,frame,grid,regional}=e.data;if(frame&&grid){frame.grid=grid;if(mode==='vorticity'&&Array.isArray(grid.lat)&&!Array.isArray(frame.vorticity))frame.vorticity=meshVorticity(frame,grid);}
 try{
  const sea=mode==='waves',flow=mode==='wind'||mode==='gust';if(!Number.isSafeInteger(g)||!Object.values(layerFields).includes(mode)||!frame||!regular(frame[mode],true,grid)||(sea&&!regular(frame.direction,true,grid))||(flow&&(!regular(frame.east,true,grid)||!regular(frame.north,true,grid))))throw Error('invalid worker frame g='+g+' mode='+mode+' grid='+(grid?grid.lat.length+'x'+grid.lon.length:'none')+' len='+(frame&&frame[mode]?frame[mode].length:'?')+' east='+(frame&&frame.east?frame.east.length:'?')+' north='+(frame&&frame.north?frame.north.length:'?'));
  // Malla regional de Canarias: dentro de su caja el color se recalcula con el dato de
 // 0,25° mezclado con el mundial, con el mismo peso que usa la app. Autocontenido a
 // propósito: el worker no puede cargar canary-wind.mjs (falla al importar).
 const CANARY={north:30,west:-18.5,south:27,east:-13,step:.25,rows:13,cols:23};
 const CANARY_COL={wind:0,gust:1,cloud:5,precipitation:6,waves:0};
 const LIM=85.0511287798;
 const unmerc=v=>180/Math.PI*(2*Math.atan(Math.exp(v*Math.PI/180))-Math.PI/2);
 const mercLat=l=>180/Math.PI*Math.log(Math.tan(Math.PI/4+l*Math.PI/360));
 function canaryWeight(lat,lon){
  if(!(lat>=CANARY.south&&lat<=CANARY.north&&lon>=CANARY.west&&lon<=CANARY.east))return 0;
  const y=(2*lat-CANARY.north-CANARY.south)/(CANARY.north-CANARY.south),x=(2*lon-CANARY.east-CANARY.west)/(CANARY.east-CANARY.west);
  const r=Math.cbrt(Math.abs(y)**3+Math.abs(x)**3),t=Math.max(0,Math.min(1,(1-r)/.29));
  return t*t*t*(10+t*(-15+6*t));
 }
 function fineValue(local,field,lat,lon){
  const col=CANARY_COL[field];if(col===undefined||!local||local.field!==field)return null;
  const y=(lat-CANARY.south)/CANARY.step,x=(lon-CANARY.west)/CANARY.step;
  if(y<0||x<0||y>CANARY.rows-1||x>CANARY.cols-1)return null;
  const y0=Math.floor(y),x0=Math.floor(x),y1=Math.min(y0+1,CANARY.rows-1),x1=Math.min(x0+1,CANARY.cols-1),fy=y-y0,fx=x-x0;
  const at=(yy,xx)=>{const row=local.data[yy*CANARY.cols+xx];return row&&Number.isFinite(row[0])?row[0]:null;};
  const a=at(y0,x0),b=at(y0,x1),c=at(y1,x0),d=at(y1,x1);
  const top=a===null||b===null?null:a+(b-a)*fx,bot=c===null||d===null?null:c+(d-c)*fx;
  return top===null||bot===null?null:top+(bot-top)*fy;
 }
 function paintRegional(d,w,e,world,local,field){
  if(!local||local.field!==field)return;
  const n=mercLat(LIM),span=e-w;
  const x0=Math.max(0,Math.floor((CANARY.west-w)/span*d.width)),x1=Math.min(d.width,Math.ceil((CANARY.east-w)/span*d.width));
  const y0=Math.max(0,Math.floor((n-mercLat(CANARY.north))/(2*n)*d.height)),y1=Math.min(d.height,Math.ceil((n-mercLat(CANARY.south))/(2*n)*d.height));
  for(let y=y0;y<y1;y++){const lat=unmerc(n-2*n*(y+.5)/d.height);
   for(let x=x0;x<x1;x++){const lon=w+span*(x+.5)/d.width,weight=canaryWeight(lat,lon);
    if(weight<=0)continue;
    const fine=fineValue(local,field,lat,lon),coarse=gridSample(world[field],lat,lon,false,false,world.grid);
    const value=Number.isFinite(fine)?(weight>=1?fine:Number.isFinite(coarse)?coarse*(1-weight)+fine*weight:fine):coarse;
    const color=band(field,value),i=4*(y*d.width+x);
    if(color===null||color===0){d.rgba[i]=0;d.rgba[i+1]=0;d.rgba[i+2]=0;d.rgba[i+3]=0;continue;}
    d.rgba[i]=color>>16;d.rgba[i+1]=(color>>8)&255;d.rgba[i+2]=color&255;d.rgba[i+3]=255;}}
 }
 const CAN={west:-18.5,east:-13,south:27,north:30};
 const PAD=1.5;
 async function canaryPatchPart(local){
  // Parche de la caja de Canarias a resolución de pantalla. El fondo es la malla marina
  // intermedia real (1°) y en su borde se funde con la mundial; nunca se retoca un valor.
  const A=local.inter?.area??{west:-24,east:-10,south:24,north:32};
  const W=1152,hi=mercLat(A.north+PAD),lo=mercLat(A.south-PAD);
  const H=Math.max(2,Math.round(W*(hi-lo)/(A.east-A.west+2*PAD)));
  const backAt=(lat,lon)=>{
   if(local.inter){const v=gridSample(local.inter.values,lat,lon,true,false,local.inter.grid);if(Number.isFinite(v))return v;}
   return gridSample(frame.waves,lat,lon,true,false,null);
  };
  const canvas=new OffscreenCanvas(W,H),ctx=canvas.getContext('2d'),img=ctx.createImageData(W,H);
  for(let y=0;y<H;y++){const lat=unmerc(hi-(hi-lo)*(y+.5)/H);
   for(let x=0;x<W;x++){const lon=A.west-PAD+(A.east-A.west+2*PAD)*(x+.5)/W,k=4*(y*W+x);
    const fine=fineValue(local,'waves',lat,lon),weight=canaryWeight(lat,lon);
    const back=backAt(lat,lon);
    let v;
    if(Number.isFinite(fine)&&weight>0)v=weight>=1?fine:Number.isFinite(back)?back*(1-weight)+fine*weight:fine;
    else v=back;
    if(local.inter){
     const dx=Math.max(0,A.west-lon,lon-A.east),dy=Math.max(0,A.south-lat,lat-A.north);
     const d=Math.hypot(dx,dy);
     if(d>0){const fade=Math.max(0,1-d/PAD),world=gridSample(frame.waves,lat,lon,true,false,null);
      if(Number.isFinite(world)&&fade<1)v=Number.isFinite(v)?world+(v-world)*fade:world;}
    }
    if(!Number.isFinite(v)){img.data[k+3]=0;continue;}
    const color=band('waves',v);
    if(color===null||color===0){img.data[k+3]=0;continue;}
    img.data[k]=color>>16;img.data[k+1]=(color>>8)&255;img.data[k+2]=color&255;img.data[k+3]=255;}}
  ctx.putImageData(img,0,0);
  const png=await canvas.convertToBlob({type:'image/png'});
  return {i:2,w:A.west-PAD,e:A.east+PAD,n:A.north+PAD,s:A.south-PAD,wind:false,coast:false,png,vec:null};
 }

 // Malla regional: si el frame trae una malla pequeña (Canarias 5x5), se sube UN parche
 // con los límites de esa malla a resolución de pantalla, igual que la capa Mar. Subir dos
 // mitades del mundo con un parche de 800 píxeles dentro hacía que el mapa no lo dibujara.
 function regionalBox(grid){
  const la=grid&&grid.lat,lo=grid&&grid.lon;
  if(!Array.isArray(la)||!Array.isArray(lo)||!la.length||!lo.length)return null;
  if(la.length*lo.length>400)return null;
  const w=Math.min.apply(null,lo),e=Math.max.apply(null,lo),s=Math.min.apply(null,la),n=Math.max.apply(null,la);
  if(!(e-w<20&&n-s<20))return null;
  const PAD=1.2;
  return {w:Math.max(-180,w-PAD),e:Math.min(180,e+PAD),s:Math.max(-85.05,s-PAD),n:Math.min(85.05,n+PAD)};
 }
 async function boxPart(frame,mode,box){
  const W=1152,hi=mercLat(box.n),lo=mercLat(box.s);
  const H=Math.max(2,Math.round(W*(hi-lo)/(box.e-box.w)));
  const canvas=new OffscreenCanvas(W,H),ctx=canvas.getContext('2d'),img=ctx.createImageData(W,H);
  for(let y=0;y<H;y++){const lat=unmerc(hi-(hi-lo)*(y+.5)/H);
   for(let x=0;x<W;x++){const lon=box.w+(box.e-box.w)*(x+.5)/W,k=4*(y*W+x);
    const v=gridSample(frame[mode],lat,lon,false,false,frame.grid);
    const color=Number.isFinite(v)?band(mode,v):null;
    if(color===null||color===0){img.data[k+3]=0;continue;}
    img.data[k]=color>>16;img.data[k+1]=(color>>8)&255;img.data[k+2]=color&255;img.data[k+3]=255;}}
  ctx.putImageData(img,0,0);
  const png=await canvas.convertToBlob({type:'image/png'});
  // smooth: la malla regional es gruesa (5x5); sin interpolar salen bloques de celda.
  return {i:0,w:box.w,e:box.e,n:box.n,s:box.s,wind:false,coast:false,smooth:true,png,vec:null};
 }
 const box=(sea||regional)?null:regionalBox(frame.grid);
 const parts=box?[await boxPart(frame,mode,box)]:await Promise.all([[0,-180,0],[1,0,180]].map(async([i,w,a])=>{
   const d=pixels(frame,mode,w,a);if(regional)paintRegional(d,w,a,frame,regional,mode);
   const canvas=new OffscreenCanvas(d.width,d.height),ctx=canvas.getContext('2d',{willReadFrequently:sea});ctx.putImageData(new ImageData(d.rgba,d.width,d.height),0,0);
   let v=null;if(sea){const mask=await oceanMask(i);if(mask.width!==d.width||mask.height!==d.height)throw Error('coast geometry');ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);v=oceanVector(frame,w,a,ctx.getImageData(0,0,d.width,d.height).data,d.width,d.height);}else if(flow)v=vectors(frame,w,a);else if(isScalarMotion(mode))v=vectors({east:frame[mode],north:new Array(108).fill(0)},w,a);
   const png=await canvas.convertToBlob({type:'image/png'});const vec=v?new Blob([v],{type:'application/octet-stream'}):null;
   return {i,w,e:a,n:85.05,s:-85.05,wind:!!vec,coast:false,png,vec};
  }));if(sea&&regional&&regional.field==='waves'){try{parts.push(await canaryPatchPart(regional));}catch(_){}}
 self.postMessage({g,parts,regionalUsed:!!(regional&&CANARY_COL[mode]!==undefined)});
 }catch(e){self.postMessage({g,error:true,message:String((e&&e.message)||e)});}
};
