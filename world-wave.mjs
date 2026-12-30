#!/usr/bin/env node
/** Paquete mundial de ola con la MISMA malla 12x9 que la app 4.1.17 (MapCoverage.world).
 *  Fuente: marine-api.open-meteo.com, ecmwf_wam, cell_selection=sea.
 *  Uso: node world-wave.mjs <salida.json>   (coste medido: 108 unidades) */
import {writeFileSync} from 'node:fs';
const OUT=process.argv[2]||'ecmwf_wam.json';
const LAT=[-85.05,-65,-45,-22,0,22,45,65,85.05];
const LONS=Array.from({length:12},(_,i)=>-180+30*i);
const lat=[],lon=[];
for(const a of LAT)for(const b of LONS){lat.push(a);lon.push(b);}
const url=new URL('https://marine-api.open-meteo.com/v1/marine');
url.search=new URLSearchParams({latitude:lat.join(','),longitude:lon.join(','),hourly:'wave_height,wave_direction',models:'ecmwf_wam',forecast_days:'5',timeformat:'unixtime',cell_selection:'sea'});
const res=await fetch(url,{signal:AbortSignal.timeout(60000)});
console.log('marine mundial',res.status,'coste',res.headers.get('x-ratelimit-cost'),'límite',res.headers.get('x-ratelimit-limit'));
if(!res.ok){console.error((await res.text()).slice(0,400));process.exit(1);}
const raw=await res.json(),list=Array.isArray(raw)?raw:[raw];
if(list.length!==lat.length)throw Error('ubicaciones '+list.length);
const times=list[0].hourly.time;
const nowHour=Math.floor(Date.now()/3600000)*3600;
const i0=times.findIndex(t=>t>=nowHour);
if(i0<0||i0+96>times.length)throw Error('horas insuficientes');
const num=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi?v:null;
const frames=[];
for(let k=0;k<96;k++){
 const h=i0+k,valid=times[h],waves=[],direction=[];
 for(const p of list){const w=num(p.hourly.wave_height?.[h],0,30),d=num(p.hourly.wave_direction?.[h],0,360);waves.push(w);direction.push(d);}
 frames.push({valid,waves,direction});
}
const pack={format:'windswell-world-waves-1',model:'ecmwf_wam',source:'Open-Meteo Marine',cell:'sea',latestDatasetRun:times[0],grid:{lat,lon},frames};
writeFileSync(OUT,JSON.stringify(pack));
let ok=0;for(const f of frames)for(const w of f.waves)if(w!==null)ok++;
console.log('frames',frames.length,'puntos',lat.length,'valores con ola',ok+'/'+(frames.length*lat.length),'bytes',JSON.stringify(pack).length);
const k17=frames.findIndex(f=>f.valid===Math.floor(Date.UTC(2026,11,30,17)/1000));
const row=LAT.indexOf(22),idx=row*12+LONS.indexOf(-30);
if(k17>=0)console.log('celda 22N/-30W a las 17Z:',frames[k17].waves[idx],'m');
