#!/usr/bin/env node
/** Añade el bloque marino al pack regional de Canarias (misma malla 0,25°, 299 puntos).
 *  Fuente: marine-api.open-meteo.com, modelo ecmwf_wam, cell_selection=sea (como la app 4.1.17).
 *  Uso: node canary-marine.mjs <pack-entrada.json> <pack-salida.json> */
import {readFileSync,writeFileSync} from 'node:fs';
const IN=process.argv[2],OUT=process.argv[3];
if(!IN||!OUT){console.error('uso: node canary-marine.mjs entrada.json salida.json');process.exit(1);}
const pack=JSON.parse(readFileSync(IN,'utf8'));
const A=pack.area;if(!A)throw Error('pack sin area');
const lat=[],lon=[];
for(let y=0;y<A.rows;y++)for(let x=0;x<A.cols;x++){lat.push((A.south+y*A.step).toFixed(2));lon.push((A.west+x*A.step).toFixed(2));}
const url=new URL('https://marine-api.open-meteo.com/v1/marine');
url.search=new URLSearchParams({latitude:lat.join(','),longitude:lon.join(','),hourly:'wave_height,wave_direction',models:'ecmwf_wam',forecast_days:'5',timeformat:'unixtime',cell_selection:'sea'});
const res=await fetch(url,{signal:AbortSignal.timeout(60000)});
console.log('marine',res.status,'coste',res.headers.get('x-ratelimit-cost'),'límite',res.headers.get('x-ratelimit-limit'));
if(!res.ok){console.error((await res.text()).slice(0,400));process.exit(1);}
const raw=await res.json(),list=Array.isArray(raw)?raw:[raw];
if(list.length!==lat.length)throw Error('ubicaciones '+list.length);
const times=list[0].hourly.time,start=pack.start,n=pack.n;
const idx=times.indexOf(start);
if(idx<0||idx+n>times.length)throw Error('horas marinas insuficientes');
const num=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi?v:null;
const points=list.map(p=>{
 const w=p.hourly.wave_height,d=p.hourly.wave_direction,rows=[];
 for(let i=0;i<n;i++){const h=idx+i;rows.push([num(w[h],0,30),num(d[h],0,360)]);}
 return rows;
});
let sea=0,total=0;for(const rows of points)for(const r of rows){total++;if(r[0]!==null)sea++;}
pack.marine={model:'ecmwf_wam',source:'Open-Meteo Marine',cell:'sea',columns:['wave','direction'],validFrom:start,n,points};
// Malla marina intermedia real (1°) alrededor de Canarias: sirve de fondo para fundir con la fina
// sin retocar valores. Caja amplia del Atlántico.
const C={west:-28,east:-6,south:22,north:34,step:1};
const clat=[],clon=[];
for(let y=0;y<=Math.round((C.north-C.south)/C.step);y++)for(let x=0;x<=Math.round((C.east-C.west)/C.step);x++){clat.push((C.south+y*C.step).toFixed(2));clon.push((C.west+x*C.step).toFixed(2));}
const curl=new URL('https://marine-api.open-meteo.com/v1/marine');
curl.search=new URLSearchParams({latitude:clat.join(','),longitude:clon.join(','),hourly:'wave_height',models:'ecmwf_wam',forecast_days:'5',timeformat:'unixtime',cell_selection:'sea'});
const cres=await fetch(curl,{signal:AbortSignal.timeout(60000)});
console.log('marine intermedia',cres.status,'coste',cres.headers.get('x-ratelimit-cost'));
if(!cres.ok){console.error((await cres.text()).slice(0,300));process.exit(1);}
const craw=await cres.json(),clist=Array.isArray(craw)?craw:[craw];
if(clist.length!==clat.length)throw Error('ubicaciones intermedias '+clist.length);
const ctimes=clist[0].hourly.time,ci=ctimes.indexOf(start);
if(ci<0||ci+n>ctimes.length)throw Error('horas intermedias insuficientes');
pack.marineCoarse={model:'ecmwf_wam',source:'Open-Meteo Marine',cell:'sea',step:C.step,area:C,columns:['wave'],validFrom:start,n,
 points:clist.map(p=>{const w=p.hourly.wave_height,rows=[];for(let i=0;i<n;i++)rows.push([num(w[ci+i],0,30)]);return rows;})};
let cs=0,ct=0;for(const rows of pack.marineCoarse.points)for(const r of rows){ct++;if(r[0]!==null)cs++;}
console.log('intermedia puntos',pack.marineCoarse.points.length,'filas con ola',cs+'/'+ct);
writeFileSync(OUT,JSON.stringify(pack));
console.log('puntos',points.length,'filas con ola',sea+'/'+total,'bytes',JSON.stringify(pack).length);
const at=(y,x,i)=>{const r=points[y*A.cols+x][i];return r;};
const yLP=Math.round((28.25-A.south)/A.step),xLP=Math.round((-15.5-A.west)/A.step);
console.log('celda mar 28,25/-15,50 → 17:00Z fila 17:',at(yLP,xLP,17));
