'use strict';
// Separate provider-supplied rendered products. No accounts or tokens beyond CAMS's literal public selector.
const ProviderLayers=(()=>{
 const ec='https://eccharts.ecmwf.int/wms/',eu='https://view.eumetsat.int/geoserver/ows',ef='https://maps.effis.emergency.copernicus.eu/effis',cm='https://wmts.marine.copernicus.eu/teroWmts',cur='GLOBAL_ANALYSISFORECAST_PHY_001_024/cmems_mod_glo_phy-cur_anfc_0.083deg_PT6H-i_202406',sty='cmap:speed,vectorStyle:solidAndVector';
 const nasaRoot='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/',nasaLayer='VIIRS_NOAA20_CorrectedReflectance_TrueColor',nasaMatrix='GoogleMapsCompatible_Level9';
 const marineDirs={waves:'GLOBAL_ANALYSISFORECAST_WAV_001_027/cmems_mod_glo_wav_anfc_0.083deg_PT3H-i_202411',bio:'GLOBAL_ANALYSISFORECAST_BGC_001_028/cmems_mod_glo_bgc-bio_anfc_0.25deg_P1D-m_202311',car:'GLOBAL_ANALYSISFORECAST_BGC_001_028/cmems_mod_glo_bgc-car_anfc_0.25deg_P1D-m_202311',nut:'GLOBAL_ANALYSISFORECAST_BGC_001_028/cmems_mod_glo_bgc-nut_anfc_0.25deg_P1D-m_202311',daily:'GLOBAL_ANALYSISFORECAST_PHY_001_024/cmems_mod_glo_phy_anfc_0.083deg_P1D-m_202406',tides:'GLOBAL_ANALYSISFORECAST_PHY_001_024/cmems_mod_glo_phy_anfc_merged-sl_PT1H-i_202411',transp:'OCEANCOLOUR_GLO_BGC_L3_NRT_009_101/cmems_obs-oc_glo_bgc-transp_nrt_l3-multi-4km_P1D_202311',optic:'OCEANCOLOUR_GLO_BGC_L3_NRT_009_101/cmems_obs-oc_glo_bgc-optics_nrt_l3-multi-4km_P1D_202311'};
 const marineScalars={"crestmax":["waves","VMXL"],"disscarbon":["car","dissic"],"alkalinity":["car","talk"],"silicate":["nut","si"],"waveperiod":["waves","VTPK"],"wavedir":["waves","VMDR"],"oxygen":["bio","o2"],"oceanph":["car","ph"],"nitrate":["nut","no3"],"primaryprod":["bio","nppv"],"mixeddepth":["daily","mlotst"],"icethick":["daily","sithick"],"icedrift":["daily","sivelo"],"astrosea":["tides","ocean_tide"],"barosea":["tides","invert_barometer"],"seecchi":["transp","ZSD"],"seasediment":["transp","SPM"],"coloredocean":["optic","CDM"]};
 const seaDir='SEALEVEL_GLO_PHY_L4_NRT_008_046/cmems_obs-sl_glo_phy-ssh_nrt_allsat-l4-duacs-0.125deg_P1D_202506',seaLayer=seaDir+'/sla';
 const thermalLayer='VIIRS_NOAA20_Thermal_Anomalies_375m_All',thermalMatrix='GoogleMapsCompatible_Level8';
 const science={evapland:['MERRA2_Evaporation_Land_Monthly',6],solarground:['MERRA2_Incident_Shortwave_Over_Land_Monthly',6],coemission:['MERRA2_Carbon_Monoxide_Emission_Monthly',6],leafarea:['VIIRS_NOAA20_L4_LAI_8Day',8],oceanst:['GHRSST_L4_MUR_Sea_Surface_Temperature',7],oceanice:['GHRSST_L4_MUR_Sea_Ice_Concentration',7],chlorophyll:['VIIRS_NOAA20_Chlorophyll_a',7],rootsoil:['SMAP_L4_Analyzed_Root_Zone_Soil_Moisture',6],cloudtop:['MODIS_Aqua_Cloud_Top_Temp_Day',6],coaloft:['AIRS_L2_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Day',6],no2col:['TROPOMI_L2_Nitrogen_Dioxide_Tropospheric_Column',6],salinity:['SMAP_L3_Sea_Surface_Salinity_CAP_8Day_RunningMean',6],snowcover:['VIIRS_NOAA20_NDSI_Snow_Cover',8],ndvigreen:['VIIRS_NOAA21_NDVI_8Day',8],sulfurcol:['TROPOMI_L2_Sulfur_Dioxide_Total_Vertical_Column',6],outlong:['AIRS_L3_All_Sky_Outgoing_Longwave_Radiation_Daily_Day',6],soilheat:['SMAP_L4_Soil_Temperature_Layer_1',6],uvnoon:['OMI_UV_Index',6],cloudopt:['MODIS_Aqua_Cloud_Optical_Thickness',7],methanehi:['AIRS_L2_Methane_400hPa_Volume_Mixing_Ratio_Day',6],absorbaer:['OMPS_NOAA20_NadirMapper_AerosolIndex_380',6],freezeice:['SMAP_L3_Passive_Enhanced_Day_Freeze_Thaw',6],cloudphase:['MODIS_Aqua_Cloud_Phase_Infrared_Day',6],cloudhigh:['MODIS_Aqua_Cloud_Top_Height_Day',6],cloudsize:['MODIS_Aqua_Cloud_Effective_Radius',7],seaanom:['GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies',7],parlight:['VIIRS_NOAA20_Photosynthetically_Available_Radiation',7],aerotype:['VIIRS_NOAA20_Aerosol_Type_Deep_Blue_Land_Ocean',6],rainobs:['IMERG_Precipitation_Rate',6],landalbedo:['MODIS_Combined_L3_Black_Sky_Albedo_Daily',8],landphoto:['VIIRS_NOAA20_L4_Gross_Primary_Productivity_8Day',8],ozonecol:['OMI_Ozone_DOAS_Total_Column',6],cloudwater:['MODIS_Aqua_Cloud_Water_Path',7]};
 const nasaMonthly=new Set(['evapland','solarground','coemission']);
 const scienceAge=mode=>nasaMonthly.has(mode)?130:mode==='ozonecol'?35:mode==='landphoto'||mode==='leafarea'?32:8;
 const space={aurora:45*60000,ionotec:55*60000};
 const camsExt={smokeaod:{id:'composition_bbaod550',style:'sh_BuYlRd_aod_lowthreshold'},hchoground:{id:'composition_hcho_surface',style:'sh_all_hcho_surface'},co2column:{id:'composition_co2_totalcolumn',style:'sh_Spectral_r_co2_totalcolumn'},ozoneground:{id:'composition_o3_surface',style:'sh_YlGnBu_o3_sfc'}};
 const drought={moistureanom:5,canopystress:5,droughtprecip:4,farmsdryrisk:3},droughtLife=46*86400000;
 const flood={riverfive:[6,4],floodseen:[7,5],flooddepth:[7,0],floodpeople:[6,4],flowseason:[6,70]};
 const cfg={...flood,...drought,...science,...marineScalars,...space,...camsExt,hotspots:{id:thermalLayer},sealevel:{id:seaLayer},fireworld:{id:'ecmwf.fwi',style:'default'},satworld:{id:nasaLayer},fire:{id:'mf010.fwi',name:'Peligro meteorológico de incendios',style:'default',unit:'FWI'},sat:{id:'mtg_fd:ir105_hrfi',name:'Satélite infrarrojo',style:'mtg_fd:mtg_fd_ir105_hrfi_style_01',unit:'Canarias y entorno atlántico'},dust:{id:'composition_duaod550',name:'Polvo · profundidad óptica',style:'sh_BuYlRd_aod_lowthreshold',unit:'AOD a 550 nm'},pm25:{id:'composition_pm2p5',name:'Partículas finas · PM2,5',unit:'µg/m³'},pm10:{id:'composition_pm10',name:'Partículas · PM10',unit:'µg/m³'},curr:{id:cur+'/sea_water_velocity',name:'Corrientes de superficie',unit:'m/s'}};
 const endpoint=(p,params)=>p+'?'+new URLSearchParams(params);
 const dims=(a)=>Array.from(a?.children||[]);const el=(z,n)=>dims(z).find(v=>v.localName===n);const text=(z,n)=>el(z,n)?.textContent?.trim();
 const validDate=s=>{const t=Date.parse(s);return Number.isFinite(t)?t:null;};
 const cadence=s=>{const m=/^PT(\d{1,5})([HS])$/.exec(s);return m?Number(m[1])*(m[2]==='H'?3600000:1000):0;};
 function validTimes(value,now){
  const [from,to,res]=value.split('/'),lo=validDate(from),hi=validDate(to),hz=cadence(res||'');if(lo===null||hi===null||!hz||lo>hi||hz<3600000)throw Error('Formato de horas no disponible');
  const first=lo+Math.max(0,Math.floor((now-lo)/hz))*hz, out=[];
  for(let t=first;t<=Math.min(hi,now+48*3600000)&&out.length<17;t+=hz)if(t>=now-hz)out.push(new Date(t).toISOString());
  if(!out.length)throw Error('El proveedor no anuncia una hora reciente');return out;
 }
 function camsTimes(d,now){
  if(d?.getAttribute('nearestValue')!=='0')throw Error();const results=[];
  for(const value of(d?.textContent||'').trim().split(',')){const [a,b,c]=value.split('/'),lo=validDate(a),hi=validDate(b),step=cadence(c||'');if(lo===null||hi===null||lo>hi||!step||step<3600000||step>86400000)throw Error();
   const last=Math.min(now,hi),fresh=lo+Math.floor((last-lo)/step)*step;if(fresh>=lo&&fresh>=now-9*3600000&&fresh<=now)results.push(fresh);
  }
  if(!results.length)throw Error();return [new Date(Math.max(...results)).toISOString()];
 }
 const jrcWorld='https://maps.effis.emergency.copernicus.eu/gwis';
 const day=t=>new Date(t).toISOString().slice(0,10);
 const nasaMemo=new Map(), nasaPending=new Map();
 function nasaDates(mode){
  const today=day(Date.now()), ongoing=nasaPending.get(mode);
  if(ongoing?.today===today)return ongoing.promise;
  const promise=readNasaDates(mode);const task={today,promise};nasaPending.set(mode,task);
  const done=()=>{if(nasaPending.get(mode)===task)nasaPending.delete(mode);};promise.then(done,done);return promise;
 }
 // Warm just the principal satellite product while the picker is being read. A real choice shares the in-flight lookup.
 let warmFailureUntil=0;
 function warm(mode){if(mode==='satworld'&&Date.now()>=warmFailureUntil)nasaDates(mode).catch(()=>{warmFailureUntil=Date.now()+30000;});}
 async function readNasaDates(mode){
  const entry=science[mode],thermal=mode==='hotspots',layer=thermal?thermalLayer:entry?.[0]??nasaLayer,matrix=thermal?thermalMatrix:entry?'GoogleMapsCompatible_Level'+entry[1]:nasaMatrix;
  const now=Date.now(), last=day(now-2*86400000), first=day(now-(entry?scienceAge(mode)-1:4)*86400000),memo=nasaMemo.get(mode);
  if(memo?.date===last&&now-memo.at<3600000)return memo.data;
  // NASA's DescribeDomains parser requires a literal ISO interval separator, not %2F.
  const cap=endpoint(nasaRoot+'wmts.cgi',{SERVICE:'WMTS',REQUEST:'DescribeDomains',VERSION:'1.0.0',LAYER:layer,TILEMATRIXSET:matrix})+'&TIME='+first+'/'+last;
  const r=await fetch(cap,{signal:AbortSignal.timeout(8500)});if(!r.ok)throw Error();const xml=await r.text();
  if(xml.length>8192||/<!\s*(DOCTYPE|ENTITY)/i.test(xml))throw Error();
  const doc=new DOMParser().parseFromString(xml,'application/xml'), d=Array.from(doc.getElementsByTagNameNS('*','DimensionDomain')).find(x=>text(x,'Identifier')?.toLowerCase()==='time');
  const labels=dims(d).filter(v=>v.localName==='Domain').flatMap(v=>v.textContent.trim().split(','));let newest='';
  for(const value of labels){const [from,to,period]=value.trim().split('/');if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!Number.isFinite(Date.parse(from))||day(Date.parse(from))!==from)continue;
   const end=to||from;if(!/^\d{4}-\d{2}-\d{2}$/.test(end)||!Number.isFinite(Date.parse(end))||day(Date.parse(end))!==end||to&&period!=='P1D'&&!((mode==='landphoto'||mode==='leafarea')&&period==='P8D')&&!(nasaMonthly.has(mode)&&period==='P1M')||end<from)continue;
   if(nasaMonthly.has(mode)){if(!from.endsWith('-01')||!end.endsWith('-01')||!['P1M',undefined].includes(period))continue;const bound=day(Math.min(Date.parse(end),Date.parse(last))).slice(0,7)+'-01';if(bound>=from&&bound>=first&&bound>newest)newest=bound;continue;}
   const step=period==='P8D'?8:1,upper=Math.min(Date.parse(end),Date.parse(last)),base=Date.parse(from);if(upper<base)continue;const candidate=day(base+Math.floor((upper-base)/(step*86400000))*step*86400000);if(candidate>=from&&candidate>=first&&candidate>newest)newest=candidate;
  }
  if(!newest)throw Error();const data={options:[newest]};nasaMemo.set(mode,{date:last,at:now,data});return data;
 }
 async function nasaTile(params, controller){
  const m=/^cielix-sat:\/\/(\d{4}-\d{2}-\d{2})\/([0-9])\/(\d{1,3})\/(\d{1,3})$/.exec(params.url);
  if(!m||+m[3]>=2**+m[2]||+m[4]>=2**+m[2])throw Error('Dirección de imagen no válida');
  const [,date,z,x,y]=m, url=nasaRoot+nasaLayer+'/default/'+date+'/'+nasaMatrix+'/'+z+'/'+y+'/'+x+'.jpeg';
  const r=await fetch(url,{signal:controller.signal});
  if(!r.ok||r.headers.get('layer-time-actual')!==date+'T00:00:00Z'||r.headers.get('content-type')?.split(';')[0]!=='image/jpeg')throw Error('No hay imagen de ese día');
  const data=await r.arrayBuffer();if(data.byteLength<100||data.byteLength>512000)throw Error('Tamaño no válido');return {data,cacheControl:r.headers.get('cache-control')||undefined};
 }
 const memory=new Map(), camsPlans=new Map();
 const camsWorld=20037508.342789244;
 const camsBoxes=[[-camsWorld,0,0,camsWorld],[0,0,camsWorld,camsWorld],[-camsWorld,-camsWorld,0,0],[0,-camsWorld,camsWorld,0]];
 let camsSeq=0;
 async function camsTile(params,c){const a=/^cielix-cams:\/\/(\d{1,9})\/1\/([01])\/([01])$/.exec(params.url);
  if(!a)throw Error('Invalid CAMS tile');const plan=camsPlans.get(+a[1]);if(!plan)throw Error('CAMS request expired');
  const BBOX=camsBoxes[+a[2]+2*+a[3]].join(',');const url=endpoint(ec,{...plan,REQUEST:'GetMap',CRS:'EPSG:3857',BBOX,WIDTH:512,HEIGHT:512,TRANSPARENT:'TRUE'});
  const r=await fetch(url,{signal:c.signal});if(!r.ok||r.headers.get('content-type')?.split(';')[0]!=='image/png')throw Error('No CAMS raster');
  const data=await r.arrayBuffer();if(data.byteLength<80||data.byteLength>320000)throw Error('CAMS image size');return {data};
 }

 async function fireDates(){
  const now=Date.now(),today=day(now),cached=memory.get('gwis');if(cached?.date===today&&now-cached.at<1800000)return cached.data;
  const r=await fetch(endpoint(jrcWorld,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetCapabilities'}),{signal:AbortSignal.timeout(7500)});
  if(!r.ok)throw Error();const xml=await r.text();if(xml.length>550000||/<!\s*(DOCTYPE|ENTITY)/i.test(xml))throw Error();
  const doc=new DOMParser().parseFromString(xml,'application/xml'), layer=Array.from(doc.getElementsByTagNameNS('*','Layer')).find(l=>text(l,'Name')===cfg.fireworld.id);
  const time=dims(layer).find(x=>x.localName==='Dimension'&&x.getAttribute('name')==='time'),def=time?.getAttribute('default')||'',v=Date.parse(def);
  const box=el(layer,'EX_GeographicBoundingBox'),bounds=['westBoundLongitude','eastBoundLongitude','southBoundLatitude','northBoundLatitude'].map(x=>Number(text(box,x)));
  if(!/^\d{4}-\d{2}-\d{2}$/.test(def)||!Number.isFinite(v)||day(v)!==def||def<today||v>now+10*86400000||time.getAttribute('nearestValue')!=='0'||bounds.join(',')!=='-180,180,-90,90')throw Error('FWI mundial no disponible');
  const data={options:[today]};memory.set('gwis',{at:now,date:today,data});return data;
 }
 const marineStep=g=>g==='waves'?10800000:g==='tides'?3600000:86400000;
 const marineLife=g=>marineStep(g)*(g==='waves'||g==='tides'?2:g==='transp'||g==='optic'?6:3);
 async function marineScalarDate(mode){
  const [group,variable]=marineScalars[mode],base=marineDirs[group],now=Date.now(),step=marineStep(group),life=marineLife(group);
  let cached=memory.get('ocean:'+group);if(!cached||now-cached.at>3600000){
   const r=await fetch(endpoint(cm+'/'+base,{SERVICE:'WMTS',VERSION:'1.0.0',REQUEST:'GetCapabilities'}),{signal:AbortSignal.timeout(8500)});if(!r.ok)throw Error();const xml=await r.text();if(xml.length>180000||/<!\s*(DOCTYPE|ENTITY)/i.test(xml))throw Error();
   cached={at:now,root:new DOMParser().parseFromString(xml,'application/xml')};memory.set('ocean:'+group,cached);
  }
  const l=Array.from(cached.root.getElementsByTagNameNS('*','Layer')).find(l=>text(l,'Identifier')===base+'/'+variable),d=dims(l).find(x=>x.localName==='Dimension'&&text(x,'Identifier')==='time');
  const [a,b,period]=(text(d,'Value')||'').split('/'),lo=validDate(a),hi=validDate(b),def=validDate(text(d,'Default'));
  if(lo===null||hi===null||def===null||def<lo||def>hi||lo>hi||lo%step||hi%step||!(group==='waves'?['PT10800S','PT3H'].includes(period):group==='tides'?['PT3600S','PT1H'].includes(period):period==='P1D'))throw Error();
  if(['bio','car','nut'].includes(group)&&text(dims(l).find(d=>d.localName==='Dimension'&&text(d,'Identifier')==='elevation'),'Default')!=='-0.4940253794193268')throw Error();
  const latest=Math.floor(Math.min(hi,now)/step)*step;if(latest<lo||latest<now-life)throw Error();return {options:[new Date(latest).toISOString()]};
 }
 async function seaDates(){
  const now=Date.now(),fresh=day(now-86400000),memo=memory.get('sealevel');if(memo?.date===fresh&&now-memo.at<3600000)return memo.data;
  const r=await fetch(endpoint(cm+'/'+seaDir,{SERVICE:'WMTS',VERSION:'1.0.0',REQUEST:'GetCapabilities'}),{signal:AbortSignal.timeout(8500)});if(!r.ok)throw Error();const xml=await r.text();if(xml.length>180000||/<!\s*(DOCTYPE|ENTITY)/i.test(xml))throw Error();
  const doc=new DOMParser().parseFromString(xml,'application/xml'),l=Array.from(doc.getElementsByTagNameNS('*','Layer')).find(l=>text(l,'Identifier')===seaLayer),d=dims(l).find(x=>x.localName==='Dimension'&&text(x,'Identifier')==='time');
  const [start,end,period]=(text(d,'Value')||'').split('/'),from=validDate(start),to=validDate(end),def=validDate(text(d,'Default'));if(from===null||to===null||def!==to||period!=='P1D'||from>to||from%86400000||to%86400000)throw Error();
  const candidate=Math.min(to,Date.parse(fresh));if(candidate<from||candidate<Date.parse(day(now-4*86400000)))throw Error();
  const data={options:[day(candidate)]};memory.set('sealevel',{at:now,date:fresh,data});return data;
 }
 async function spaceDates(mode){
  const r=await fetch(`/ktgpu/space/${mode}/latest.json`,{signal:AbortSignal.timeout(13500),cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))throw Error();
  const body=await r.text();if(body.length>160)throw Error();const {valid,observed}=JSON.parse(body),now=Date.now(),lead=mode==='aurora'?95*60000:3*60000;
  if(!Number.isSafeInteger(valid)||!Number.isSafeInteger(observed)||valid%60000||observed%60000||valid<now-space[mode]||valid>now+lead||observed>now+3*60000||observed>valid||valid-observed>lead)throw Error();
  return {options:[new Date(valid).toISOString()],observed};
 }
 async function droughtDate(mode){const r=await fetch(`/ktgpu/drought/${mode}/latest.json`,{signal:AbortSignal.timeout(10000),cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))throw Error('Fecha sin verificar');
  const d=(await r.json()).date,dt=Date.parse(d+'T00:00:00Z'),now=Date.now();if(typeof d!=='string'||!/^\d{4}-\d{2}-(01|11|21)$/.test(d)||!Number.isFinite(dt)||new Date(dt).toISOString().slice(0,10)!==d||dt>now||dt+droughtLife<=now)throw Error('Fecha sin verificar');return {options:[d+'T00:00:00Z']};}
 async function floodDate(mode){const r=await fetch(`/ktgpu/flood/${mode}/latest.json`,{signal:AbortSignal.timeout(9000),cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))throw Error('Fecha sin verificar');
  const d=(await r.json()).date,age=flood[mode][1];if(!age){if(d!=='baseline')throw Error('Referencia no válida');return {options:[d],stamp:0};}
  const monthly=mode==='flowseason',s=monthly?d+'-01':d,dt=Date.parse(s+'T00:00:00Z');if(typeof d!=='string'||!(monthly?/^\d{4}-\d{2}$/:/^\d{4}-\d{2}-\d{2}$/).test(d)||!Number.isFinite(dt)||new Date(dt).toISOString().slice(0,10)!==s||dt>Date.now()||dt+(age+1)*86400000<=Date.now())throw Error('Fecha sin verificar');return {options:[d],stamp:dt};}
 async function metadata(mode){if(Object.prototype.hasOwnProperty.call(flood,mode))return floodDate(mode);if(Object.prototype.hasOwnProperty.call(drought,mode))return droughtDate(mode);if(Object.prototype.hasOwnProperty.call(space,mode))return spaceDates(mode);if(Object.prototype.hasOwnProperty.call(marineScalars,mode))return marineScalarDate(mode);if(mode==='sealevel')return seaDates();if(mode==='satworld'||mode==='hotspots'||Object.prototype.hasOwnProperty.call(science,mode))return nasaDates(mode);if(mode==='fireworld')return fireDates();const isMarine=mode==='curr',sat=mode==='sat',fire=mode==='fire',kind=isMarine?'marine':sat?'meteosat':fire?'effis':'cams';let cached=memory.get(kind);
  if(!cached||Date.now()-cached.at>(sat?7*60000:3600000)){
   const cap=fire?endpoint(ef,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetCapabilities'}):sat?endpoint(eu,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetCapabilities'}):isMarine?endpoint(cm+'/'+cur,{SERVICE:'WMTS',VERSION:'1.0.0',REQUEST:'GetCapabilities'}):endpoint(ec,{SERVICE:'WMS',VERSION:'1.3.0',token:'public',REQUEST:'GetCapabilities'});
   const r=await fetch(cap,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('El proveedor no responde');const xml=await r.text();if(xml.length>1200000||/<!\s*(DOCTYPE|ENTITY)/i.test(xml))throw Error('Metadatos no válidos');
   cached={at:Date.now(),root:new DOMParser().parseFromString(xml,'application/xml')};memory.set(kind,cached);
  }
  const data=cfg[mode], doc=cached.root;
  const layer=Array.from(doc.getElementsByTagNameNS('*','Layer')).find(l=>text(l,isMarine?'Identifier':'Name')===data.id&&(!isMarine?dims(l).some(d=>d.localName==='Dimension'&&d.getAttribute('name')==='time'):true));
  if(!layer)throw Error('El proveedor no anuncia esta capa');
  const time=dims(layer).find(x=>x.localName==='Dimension'&&(isMarine?text(x,'Identifier')==='time':x.getAttribute('name')==='time'));
  let options;if(sat){const t=time?.getAttribute('default')||'',window=(time?.textContent||'').trim().split('/'),at=validDate(t),end=validDate(window[1]||''),now=Date.now();
   if(at===null||end===null||at!==end||at>now+120000||at<now-75*60000||window[2]!=='PT10M')throw Error('No hay una imagen reciente de Meteosat');options=[new Date(at).toISOString()];
  }else if(fire){const v=time?.getAttribute('default')||'',at=validDate(v),now=Date.now();if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||at===null||new Date(at).toISOString().slice(0,10)!==v||at<Math.floor(now/86400000)*86400000||at>now+10*86400000)throw Error('No hay una fecha reciente de EFFIS');options=[v];
  }else options=isMarine?validTimes(text(time,'Value')||'',Date.now()):camsTimes(time,Date.now());
  const st=data.style||text(el(layer,'Style'),'Name')||'';
  return {options,style:st,elevation:isMarine?text(dims(layer).find(d=>d.localName==='Dimension'&&text(d,'Identifier')==='elevation'),'Default'):null};
 }
 function layerRequests(mode,time,details){
  if(Object.prototype.hasOwnProperty.call(space,mode))return {tile:`${location.origin}/ktgpu/space/${mode}/${Date.parse(time)}/{z}/{x}/{y}.png`,direct:true,maxzoom:3,attribution:'NOAA/NWS Space Weather Prediction Center · visualización Cielix'};
  if(mode==='satworld')return {tile:`cielix-sat://${time}/{z}/{x}/{y}`,direct:true,maxzoom:9,attribution:'NASA EOSDIS GIBS · NOAA-20 VIIRS'};
  if(Object.prototype.hasOwnProperty.call(flood,mode))return {tile:`${location.origin}/ktgpu/flood/${mode}/${time}/{z}/{x}/{y}.png`,direct:true,minzoom:1,maxzoom:flood[mode][0],attribution:'Modified Copernicus Emergency Management Service information · GloFAS'};
  if(Object.prototype.hasOwnProperty.call(drought,mode))return {tile:`${location.origin}/ktgpu/drought/${mode}/${time.slice(0,10)}/{z}/{x}/{y}.png`,direct:true,minzoom:1,maxzoom:drought[mode],attribution:'Modified Copernicus Emergency Management Service information '+time.slice(0,4)+' · JRC'};
  if(Object.prototype.hasOwnProperty.call(marineScalars,mode)){const iso=time.replace(/[:\-]/g,'').slice(0,13)+'Z';return {tile:`${location.origin}/ktgpu/ocean/${mode}/${iso}/{z}/{x}/{y}.png`,direct:true,maxzoom:7,attribution:'Generated using E.U. Copernicus Marine Service Information'};}
  if(mode==='sealevel')return {tile:`${location.origin}/ktgpu/sealevel/${time}/{z}/{x}/{y}.png`,direct:true,maxzoom:7,attribution:'Generated using E.U. Copernicus Marine Service Information · DOI 10.48670/moi-00149'};
  if(mode==='hotspots')return {tile:`${location.origin}/ktgpu/hotspots/${time}/{z}/{x}/{y}.png`,direct:true,minzoom:1,maxzoom:7,tileSize:256,attribution:'NASA EOSDIS GIBS · NOAA-20 VIIRS'};
  if(mode==='fireworld')return {tile:`${location.origin}/ktgpu/fwi/${time}/{z}/{x}/{y}.png`,direct:true,minzoom:1,maxzoom:1,tileSize:256,attribution:'Copernicus GWIS · Comisión Europea/JRC · CC BY 4.0'};

  if(Object.prototype.hasOwnProperty.call(science,mode))return {tile:`${location.origin}/ktgpu/science/${mode}/${time}/{z}/{x}/{y}.png`,direct:true,maxzoom:science[mode][1],attribution:'NASA EOSDIS GIBS · '+science[mode][0]};
  const data=cfg[mode];
  if(mode==='sat'||mode==='fire'){
   const fire=mode==='fire',R=6378137, d=Math.PI/180, mx=x=>R*x*d,my=x=>R*Math.asinh(Math.tan(x*d)),ll=fire?[-23,24,-11,33]:[-23,23,-9,35];
   const bbox=[mx(ll[0]),my(ll[1]),mx(ll[2]),my(ll[3])].map(v=>v.toFixed(3)).join(',');
   const url=endpoint(fire?ef:eu,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetMap',LAYERS:data.id,STYLES:details.style,TIME:time.replace('.000Z','Z'),CRS:'EPSG:3857',BBOX:bbox,WIDTH:fire?500:600,HEIGHT:fire?400:500,FORMAT:'image/png',TRANSPARENT:'TRUE'});
   return {images:[{url,ll}],attribution:fire?'Copernicus EFFIS · Comisión Europea/JRC · CC BY 4.0':'EUMETSAT Meteosat FCI · CC BY 4.0'};
  }
  if(mode==='curr')return {tile:endpoint(cm,{SERVICE:'WMTS',VERSION:'1.0.0',REQUEST:'GetTile',LAYER:data.id,TILEMATRIXSET:'EPSG:3857',TILEMATRIX:'{z}',TILEROW:'{y}',TILECOL:'{x}',TIME:time,ELEVATION:details.elevation,STYLE:sty}).replace(/%7B([xyz])%7D/g,'{$1}'),legend:endpoint(cm,{SERVICE:'WMTS',VERSION:'1.0.0',REQUEST:'GetLegend',LAYER:data.id,STYLE:sty,FORMAT:'application/json'})};
  const params={SERVICE:'WMS',VERSION:'1.3.0',token:'public',LAYERS:data.id,STYLES:details.style,TIME:time.replace('.000Z','Z'),FORMAT:'image/png'};
  const seq=++camsSeq;camsPlans.set(seq,params);while(camsPlans.size>12)camsPlans.delete(camsPlans.keys().next().value);
  return {tile:`cielix-cams://${seq}/{z}/{x}/{y}`,direct:true,tileSize:256,minzoom:1,maxzoom:1,attribution:'Generated using Copernicus Atmosphere Monitoring Service information '+time.slice(0,4),legend:endpoint(ec,{...params,REQUEST:'GetLegend',WIDTH:350,HEIGHT:50})};
 }
 return {cfg,metadata,warm,layerRequests,nasaTile,camsTile,science,scienceAge,marineScalars,marineLife,space,camsExt,drought,droughtLife,flood};
})();
