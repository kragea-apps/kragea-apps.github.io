'use strict';
class MetarAtlas {
 constructor(m,report,visit){this.m=m;this.gen=-1;this.rev=0;this.on=false;this.popup=null;this.fail=report;this.visit=visit;this.mode='metar';this.expiry=null;}
 mark(m,feature){const p=feature?.properties;if(!p)return;
  const box=document.createElement('section');box.className='station-note';
  const add=(tag,s)=>{const e=document.createElement(tag);e.textContent=s;box.append(e);return e;};
  const fmt=new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short'});
  if(this.mode==='aircraft'){
   if(typeof p.observed!=='number'||Date.now()-p.observed>120000)return;
   add('b','Tráfico aéreo · posición recibida');add('p','Hora de recepción: '+new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(p.observed));
   if(Number.isFinite(p.altitude))add('p','Altitud indicada: '+Math.round(p.altitude).toLocaleString('es-ES')+' m');
   if(Number.isFinite(p.speed))add('p','Velocidad respecto al suelo: '+Math.round(p.speed)+' km/h');if(Number.isFinite(p.heading))add('p','Trayectoria: '+p.heading+'°');
   add('small','adsb.lol · ODbL 1.0 · Cobertura parcial; no apto para navegación');
  }else if(this.mode==='cameras'){
   const id=String(p.id||'');if(!/^[1-9]\d{0,14}$/.test(id))return;
   add('b',p.name||'Cámara '+id);if(Number.isFinite(p.imageTime))add('p','Última imagen: '+fmt.format(p.imageTime));
   const official=(view,label)=>{const b=add('button',label);b.type='button';b.onclick=()=>this.visit(id,view);};
   if(p.live===true)official('live','Abrir emisión en directo');
   if(p.day===true)official('day','Ver secuencia del día');
   if(p.detail===true)official('detail','Abrir en Windy');
   if(p.live!==true)add('p','Sin emisión en directo indicada');add('small','Windy Webcams · abre el reproductor oficial');
  }else{
   const when=Number(p.observed);if(!Number.isFinite(when)||!(this.mode==='aemet'?/^[A-Z0-9]{4,6}$/:/^[A-Z][A-Z0-9]{3}$/).test(p.id||''))return;
   const old=Date.now()-when>2*3600000;add('b',this.mode==='aemet'?(p.name||p.id)+' · AEMET':p.id+' · Estación aeroportuaria');
   add('p',(old?'Observación guardada: ':'Observado: ')+fmt.format(when));
   const reading=(n,u)=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('es-ES',{maximumFractionDigits:1})+' '+u:'sin dato';
   add('p','Temperatura: '+reading(p.temp,'°C'));add('p','Viento: '+reading(p.wind,'km/h'));if(typeof p.gust==='number')add('p','Racha: '+reading(p.gust,'km/h'));
   if(typeof p.rain==='number')add('p','Lluvia de la hora anterior: '+reading(p.rain,'mm'));if(typeof p.stationPressure==='number')add('p','Presión de estación: '+reading(p.stationPressure,'hPa'));
   add('small',this.mode==='aemet'?'Fuente: AEMET · OpenData · observación en Canarias':'NOAA / Aviation Weather Center · METAR');
  }
  this.popup?.remove();this.popup=new maplibregl.Popup({closeButton:true}).setLngLat(m).setDOMContent(box).addTo(this.m);
 }
 intercept(event){if(!this.on||!this.m.getLayer('kt-station-dot'))return false;
  const f=this.m.queryRenderedFeatures(event.point,{layers:['kt-station-dot','kt-station-cluster','kt-station-number','kt-station-plane']})[0];if(!f)return false;
  if(f.properties?.cluster){this.m.getSource('kt-stations').getClusterExpansionZoom(Number(f.properties.cluster_id)).then(zoom=>{if(this.on)this.m.easeTo({center:f.geometry.coordinates,zoom});}).catch(()=>{});}
  else this.mark(event.lngLat,f);return true;
 }
 hide(){clearTimeout(this.expiry);this.expiry=null;this.on=false;++this.rev;this.popup?.remove();this.visibility(false);}
 visibility(on){for(const id of ['kt-station-dot','kt-station-cluster','kt-station-number','kt-station-plane'])if(this.m.getLayer(id)){const shows=id==='kt-station-dot'?this.mode!=='aircraft':id==='kt-station-plane'?this.mode==='aircraft':true;this.m.setLayoutProperty(id,'visibility',on&&shows?'visible':'none');}}
 async show(g,mode='metar'){
  if(!['metar','aemet','cameras','aircraft'].includes(mode)||!Number.isSafeInteger(g)||g<1||g>99999999)return;
  clearTimeout(this.expiry);this.expiry=null;this.on=true;this.popup?.remove();const rev=++this.rev;if(g===this.gen&&mode===this.mode&&mode!=='aircraft'){this.visibility(true);return;}
  try{const r=await fetch(`/ktgpu/station/${g}.json`,{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(this.rev!==rev||!this.on)return;
   if(!d||d.type!=='FeatureCollection'||!Array.isArray(d.features)||d.features.length<(mode==='aemet'?15:mode==='metar'?100:0)||d.features.length>(mode==='aemet'?199:mode==='metar'?9800:mode==='aircraft'?300:50)||!Number.isFinite(d.fetched)||Date.now()-d.fetched>(mode==='aircraft'?120000:2*3600000)||d.fetched>Date.now()+60000)throw Error();
   const map=this.m;if(map.getSource('kt-stations'))map.getSource('kt-stations').setData(d);
   else{
    map.addSource('kt-stations',{type:'geojson',data:d,cluster:true,clusterMaxZoom:6,clusterRadius:33});
    map.addLayer({id:'kt-station-cluster',type:'circle',source:'kt-stations',filter:['has','point_count'],paint:{'circle-radius':12,'circle-color':'#297a83','circle-stroke-color':'#e4fff7','circle-stroke-width':1.5}});
    map.addLayer({id:'kt-station-number',type:'symbol',source:'kt-stations',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':10},paint:{'text-color':'#ffffff'}});
    map.addLayer({id:'kt-station-dot',type:'circle',source:'kt-stations',filter:['!', ['has','point_count']],paint:{'circle-radius':['interpolate',['linear'],['zoom'],4,3.8,9,7.0],'circle-color':'#156372','circle-stroke-color':'#dff7ed','circle-stroke-width':1.7}});
   }
   if(!map.hasImage('cielix-aircraft')){const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');
    x.fillStyle='#285994';x.strokeStyle='#eff8ff';x.lineWidth=3;x.lineJoin='round';x.beginPath();x.moveTo(20,4);x.bezierCurveTo(22,4,23,7,23,11);x.lineTo(23,16);x.lineTo(35,24);x.lineTo(35,29);x.lineTo(23,24);x.lineTo(23,31);x.lineTo(28,35);x.lineTo(28,37);x.lineTo(20,34);x.lineTo(12,37);x.lineTo(12,35);x.lineTo(17,31);x.lineTo(17,24);x.lineTo(5,29);x.lineTo(5,24);x.lineTo(17,16);x.lineTo(17,11);x.bezierCurveTo(17,7,18,4,20,4);x.closePath();x.fill();x.stroke();map.addImage('cielix-aircraft',x.getImageData(0,0,40,40),{pixelRatio:2});}
   if(!map.getLayer('kt-station-plane'))map.addLayer({id:'kt-station-plane',type:'symbol',source:'kt-stations',filter:['!', ['has','point_count']],layout:{'icon-image':'cielix-aircraft','icon-rotate':['coalesce',['get','heading'],0],'icon-rotation-alignment':'map','icon-allow-overlap':true}});
   const color=mode==='aircraft'?'#4975c2':mode==='cameras'?'#8754a5':mode==='aemet'?'#945520':'#156372';
   map.setPaintProperty('kt-station-dot','circle-color',color);map.setPaintProperty('kt-station-cluster','circle-color',color);
   this.mode=mode;this.gen=g;this.visibility(true);if(mode==='aircraft'){
    const expire=()=>{if(this.rev!==rev||!this.on)return;const now=Date.now();if(now-d.fetched>=120000){this.hide();return;}
     const good=d.features.filter(f=>Number.isFinite(f?.properties?.observed)&&f.properties.observed>=now-120000&&f.properties.observed<=now+3000);
     if(good.length!==d.features.length){this.popup?.remove();d.features=good;map.getSource('kt-stations').setData(d);}
     this.expiry=setTimeout(expire,15000);
    };expire();
   }
  }catch(_){if(this.rev===rev&&this.on){this.hide();this.fail();}}
 }
}
