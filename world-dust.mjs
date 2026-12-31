#!/usr/bin/env node
/** Paquete mundial de polvo en suspensión (Sahara) con la MISMA malla 12x9 que la app (MapCoverage.world).
 *  Fuente: air-quality-api.open-meteo.com, variable dust, dominio cams_global (CAMS global 0,4°).
 *  El dominio europeo de CAMS no cubre Canarias (comprobado: "No data is available for this location").
 *  Uso: node world-dust.mjs <salida.json>   (coste medido: 108 unidades) */
import {writeFileSync} from 'node:fs';
const OUT=process.argv[2]||'dust_world.json';
const LAT=[-85.05,-65,-45,-22,0,22,45,65,85.05];
const LONS=Array.from({length:12},(_,i)=>-180+30*i);
const lat=[],lon=[];
for(const a of LAT)for(const b of LONS){lat.push(a);lon.push(b);}
const url=new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
url.search=new URLSearchParams({latitude:lat.join(','),longitude:lon.join(','),hourly:'dust',domains:'cams_global',forecast_days:'5',timeformat:'unixtime'});
const res=await fetch(url,{signal:AbortSignal.timeout(60000)});
console.log('aire mundial (polvo)',res.status,'coste',res.headers.get('x-ratelimit-cost'),'límite',res.headers.get('x-ratelimit-limit'));
if(!res.ok){console.error((await res.text()).slice(0,400));process.exit(1);}
const raw=await res.json(),list=Array.isArray(raw)?raw:[raw];
if(list.length!==lat.length)throw Error('ubicaciones '+list.length);
const times=list[0].hourly.time;
const nowHour=Math.floor(Date.now()/3600000)*3600;
const i0=times.findIndex(t=>t>=nowHour);
if(i0<0||i0+96>times.length)throw Error('horas insuficientes');
const num=v=>Number.isFinite(v)&&v>=0&&v<=2000?v:null;
const frames=[];
for(let k=0;k<96;k++){
 const h=i0+k,valid=times[h],dust=[];
 for(const p of list)dust.push(num(p.hourly.dust?.[h]));
 frames.push({valid,dust});
}
const pack={format:'windswell-world-dust-1',model:'cams_global',source:'Open-Meteo Air Quality · CAMS',grid:{lat:LAT,lon:LONS},latestDatasetRun:times[0],frames};
writeFileSync(OUT,JSON.stringify(pack));
let ok=0,max=0;for(const f of frames)for(const v of f.dust)if(v!==null){ok++;if(v>max)max=v;}
console.log('frames',frames.length,'puntos',lat.length,'valores con dato',ok+'/'+(frames.length*lat.length),'máximo',max,'µg/m³','bytes',JSON.stringify(pack).length);
