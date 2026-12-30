/** Model-by-model point forecast logic, separate from the interpolated map. */
const air=Object.freeze({ecmwf_ifs025:'ECMWF IFS',gfs_seamless:'NOAA GFS combinado',icon_seamless:'DWD ICON combinado',cmc_gem_gdps:'Canadá · GEM',jma_gsm:'Japón · GSM',meteofrance_arpege_world:'Francia · ARPEGE',cma_grapes_global:'China · GRAPES',ukmo_global_deterministic_10km:'Met Office · UKMO'}),sea=Object.freeze({ecmwf_wam:'ECMWF WAM',gwam:'DWD GWAM',meteofrance_wave:'Météo-France Wave',ncep_gfswave016:'NOAA GFS Wave 0,16°'});
const fields=Object.freeze({wind_speed_10m:['Viento','km/h'],wind_gusts_10m:['Rachas','km/h'],wind_direction_10m:['Rumbo del viento','°'],temperature_2m:['Temperatura','°C'],precipitation:['Lluvia','mm'],cloud_cover:['Nubosidad','%'],snowfall:['Nieve','cm'],cape:['Inestabilidad CAPE','J/kg'],pressure_msl:['Presión','hPa'],wave_height:['Oleaje','m'],wave_direction:['Rumbo del oleaje','°'],wave_period:['Periodo','s']});
const airFields=['wind_speed_10m','wind_gusts_10m','temperature_2m','precipitation','cloud_cover','pressure_msl','snowfall','cape','wind_direction_10m'];
const seaFields=['wave_height','wave_period','wave_direction'];
export const modelKeys=Object.freeze({air,sea});
export const pointField=(k)=>fields[k]??null;
export function parsePoint(raw,kind,from=0,count=96){
 if(!Object.hasOwn(modelKeys,kind)||!Number.isInteger(from)||from<0||!Number.isInteger(count)||count<1||count>96)throw Error('invalid forecast query');
 const {latitude,longitude,hourly:h,hourly_units:u}=raw??{}; const t=h?.time;
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180||u?.time!=='unixtime'||!Array.isArray(t)||t.length>400||!t.length||t.some((x,i)=>!Number.isSafeInteger(x)||x%3600!==0||i>0&&t[i-1]+3600!==x))throw Error('unexpected timestamp or location');
 const times=t.slice(from,from+count),cols=kind==='sea'?seaFields:airFields;if(!times.length)throw Error('no forecast times');
 const models=Object.entries(modelKeys[kind]).map(([key,label])=>{
  const data=Object.fromEntries(cols.map(k=>{const exact=k+'_'+key,raw=h[exact],unit=fields[k][1];let values=null;if(u[exact]===unit&&Array.isArray(raw)&&raw.length===t.length)values=raw.slice(from,from+count).map(v=>Number.isFinite(v)?v:null);return [k,values??Array(times.length).fill(null)];}));
  return {key,label,data};
 });
 if(models.every(m=>cols.every(k=>m.data[k].every(x=>x===null))))throw Error('no verified forecast fields');
 return {kind,latitude,longitude,times,cols,models};
}
export function median(values){const n=values.filter(Number.isFinite).sort((a,b)=>a-b),k=n.length>>1;return n.length?(n.length%2?n[k]:(n[k-1]+n[k])/2):null;}
export const pointTime=(t,extra={})=>new Intl.DateTimeFormat('es-ES',{timeZone:'Atlantic/Canary',...extra}).format(t*1000);
export function groupDays(p){const days=new Map();for(const [i,t] of p.times.entries()){const day=pointTime(t,{weekday:'long',day:'numeric',month:'long'});if(!days.has(day))days.set(day,[]);days.get(day).push(i);}return days;}
const values=(p,k,i)=>p.models.map(x=>x.data[k][i]);
export function detailText(raw,k){if(!Number.isFinite(raw))return 'Sin datos';return new Intl.NumberFormat('es-ES',{maximumFractionDigits:fields[k][1]==='°'?0:k==='wave_height'?2:1}).format(raw)+' '+fields[k][1];}
export function readPoint(p,valid){const i=p.times.indexOf(valid);return i<0?null:Object.fromEntries(p.cols.map(k=>[k,fields[k][1]==='°'?null:median(values(p,k,i))]));}
export const points=Object.freeze({air:{a:28.50,b:-13.75,label:'Fuerteventura · malla atmosférica',fixture:'/point-air-fixture.json'},sea:{a:28.51,b:-14.74,label:'Atlántico · malla marina',fixture:'/point-sea-fixture.json'}});
export function pointMatches(pos,ref){return Number.isFinite(pos.a)&&Number.isFinite(pos.b)&&pos.a.toFixed(2)===ref.a.toFixed(2)&&pos.b.toFixed(2)===ref.b.toFixed(2);}
