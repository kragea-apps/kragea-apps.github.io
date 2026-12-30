'use strict';
// Keep the committed provider/forecast visible until a complete replacement has loaded.
class ExtraAtlas {
 constructor(map,report,activate,visibility,before){this.m=map;this.mode=null;this.rev=0;this.report=report;this.parts=[];this.pending=null;this.expiry=null;this.satelliteDay=null;this.satelliteRequest=null;this.satellitePartial=false;this.activate=activate;this.visibility=visibility;this.before=before;}
 remove(parts){for(const id of parts){if(this.m.getLayer(id))this.m.removeLayer(id);if(this.m.getSource(id))this.m.removeSource(id);}}
 detach(p){clearTimeout(p.timer);this.m.off('sourcedata',p.loaded);this.m.off('error',p.failed);if(this.pending===p)this.pending=null;}
 cancel(){const p=this.pending;if(p){this.detach(p);this.remove(p.ids);}}
 clear(){this.rev++;this.cancel();clearTimeout(this.expiry);this.expiry=null;this.mode=null;this.satelliteDay=null;this.satelliteRequest=null;this.satellitePartial=false;this.remove(this.parts);this.parts=[];this.visibility();this.report('provider-state',{mode:'off'});}
 tileError(id){if(!this.parts.includes(id))return;if(this.mode==='satworld')this.satellitePartial=true;this.report('provider-tiles-error');}
 async show(name){
  if(!Object.prototype.hasOwnProperty.call(ProviderLayers.cfg,name))return;
  const satDay=name==='satworld'?new Date(Date.now()-2*86400000).toISOString().slice(0,10):null;
  // A second tap on today's already-verified satellite frame is a no-op, not a
  // request for a new image. Failed tiles, older source days or a new UTC day retry.
  if(satDay&&(this.satelliteRequest?.day===satDay||this.mode===name&&this.satelliteDay===satDay&&
    !this.satellitePartial&&this.parts.length>0&&this.parts.every(id=>this.m.getLayer(id)&&this.m.getSource(id))))return;
  this.cancel();this.satelliteRequest=null;
  // For NASA, return to the base before trying a newly requested source or day.
  // A failed or transparent product must never masquerade as the prior provider layer.
  const nasa=['satworld','hotspots'].includes(name)||Object.prototype.hasOwnProperty.call(ProviderLayers.science,name);
  const ocean=Object.prototype.hasOwnProperty.call(ProviderLayers.marineScalars,name);
  const space=Object.prototype.hasOwnProperty.call(ProviderLayers.space,name);
  const cams=Object.prototype.hasOwnProperty.call(ProviderLayers.camsExt,name);
  const drought=Object.prototype.hasOwnProperty.call(ProviderLayers.drought||{},name);
  const flood=Object.prototype.hasOwnProperty.call(ProviderLayers.flood||{},name);
  if((flood||drought||cams||space||nasa||ocean||name==='sealevel')&&this.parts.length)this.clear();
  const m=this.m,rev=++this.rev;let p;
  if(satDay)this.satelliteRequest={day:satDay,rev};
  const release=()=>{if(this.satelliteRequest?.rev===rev)this.satelliteRequest=null;};
  try{
   const cap=await ProviderLayers.metadata(name);if(rev!==this.rev)return;
   const valid=cap.options[0],r=ProviderLayers.layerRequests(name,valid,cap),t=flood?cap.stamp:Date.parse(valid);if(!Number.isFinite(t))throw Error();
   const ids=r.tile?[`provider-${name}-${rev}`]:r.images.map((_,i)=>`provider-${name}-${rev}-${i}`), before=this.before();
   p={ids,seen:new Set(),timer:null};this.pending=p;
   p.failed=ev=>{if(this.pending!==p||ev?.sourceId&&!ids.includes(ev.sourceId))return;
    this.cancel();release();this.report('provider-unavailable');};
   p.loaded=ev=>{if(this.pending!==p||!ids.includes(ev.sourceId))return;
    if(r.tile ? !ev.tile||ev.tile.state!=='loaded'||!ev.isSourceLoaded : ev.sourceDataType!=='metadata'||!m.getSource(ev.sourceId)?.loaded())return;
    p.seen.add(ev.sourceId);if(p.seen.size!==ids.length)return;
    this.detach(p);clearTimeout(this.expiry);this.expiry=null;this.remove(this.parts);this.parts=ids;this.mode=name;this.satelliteDay=satDay?valid:null;this.satellitePartial=false;release();
    for(const id of ids)m.setPaintProperty(id,'raster-opacity',r.tile ? .82 : ['sat','fire','satworld','fireworld'].includes(name) ? .87 : .72);
    this.activate();this.report('provider-state',space?{mode:name,t,observed:cap.observed}:{mode:name,t});
    if((flood&&t>0)||drought||cams||space||nasa||ocean||['sat','fire','fireworld','sealevel'].includes(name)){const dt=flood?(ProviderLayers.flood[name][1]+1)*86400000:drought?ProviderLayers.droughtLife:cams?9*3600000:space?ProviderLayers.space[name]:ProviderLayers.science[name]?ProviderLayers.scienceAge(name)*86400000:name==='sat'?75*60000:nasa?5*86400000:name==='sealevel'?4*86400000:ocean?ProviderLayers.marineLife(ProviderLayers.marineScalars[name][0]):86400000;
     const expire=()=>{if(this.parts!==ids)return;const remaining=t+dt-Date.now();if(remaining<=0){this.clear();return;}this.expiry=setTimeout(expire,Math.max(1000,Math.min(2147480000,remaining)));};expire();}
   };
   p.timer=setTimeout(()=>p.failed(),9500);m.on('sourcedata',p.loaded);m.on('error',p.failed);
   if(r.tile){const id=ids[0],iso=valid.replace(/[:\-]/g,'').slice(0,13)+'Z', tiles=r.direct?[r.tile]:[`/ktgpu/current/${iso}/{z}/{x}/{y}.png`];
    m.addSource(id,{type:'raster',tiles,tileSize:r.tileSize??256,minzoom:r.minzoom??0,maxzoom:r.maxzoom??8,attribution:r.attribution||'Copernicus Marine Service'});
    m.addLayer({id,type:'raster',source:id,paint:{'raster-opacity':0,'raster-resampling':flood||drought||['fireworld','snowcover','freezeice','cloudphase','aerotype','wavedir','aurora','ionotec'].includes(name)?'nearest':'linear','raster-opacity-transition':{duration:0},'raster-fade-duration':0}},before);
   }else r.images.forEach(({url,ll:[w,s,e,n]},i)=>{const id=ids[i];
    m.addSource(id,{type:'image',url,coordinates:[[w,n],[e,n],[e,s],[w,s]]});
    m.addLayer({id,type:'raster',source:id,paint:{'raster-opacity':0,'raster-resampling':(name==='fire'||name==='fireworld')?'nearest':'linear','raster-opacity-transition':{duration:0},'raster-fade-duration':0}},before);
   });
  }catch(_){if(rev===this.rev){this.cancel();release();this.report('provider-unavailable');}}
 }
}
