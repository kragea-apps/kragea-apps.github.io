/** Stable Android GeoNames catalogue, privately searched in the browser. */
export const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim();
export function parsePlaces(buf){
 if(buf.byteLength<12||buf.byteLength>11_000_000)throw Error('unexpected GeoNames index size');const v=new DataView(buf),b=new Uint8Array(buf),dec=new TextDecoder('utf-8',{fatal:true}),out=[];const cells=v.getUint32(4),total=v.getUint32(8),seen=new Set();
 if(v.getUint32(0)!==0x4b545031||cells<1||cells>16_200||total<1||total>800_000)throw Error('unexpected GeoNames index');
 for(let cursor=12,j=0;j<cells;j++){
  const key=v.getUint32(cursor),n=v.getUint32(cursor+4);cursor+=8;if(key>=16_200||n>15_000||seen.has(key))throw Error('invalid cell');seen.add(key);
  for(let i=0;i<n;i++){const a=v.getFloat32(cursor),o=v.getFloat32(cursor+4),pop=v.getUint32(cursor+8),rank=b[cursor+12],size=b[cursor+13];cursor+=14;if(!size||cursor+size>b.length||!Number.isFinite(a)||Math.abs(a)>90||!Number.isFinite(o)||Math.abs(o)>180)throw Error('invalid place record');const name=dec.decode(b.subarray(cursor,cursor+size));cursor+=size;out.push({name,k:normalize(name),a,b:o,pop,rank});}
  if(j===cells-1&&(cursor!==b.length||out.length!==total))throw Error('incomplete GeoNames data');
 }return out;
}
export function findPlaces(all,q,lat,lon){
 const term=normalize(q);if(term.length<2||term.length>70)return [];
 const matches=[],keys=new Set(),tokens=term.split(' ');for(const z of all){const level=z.k===term?0:z.k.startsWith(term)?1:z.k.includes(term)?2:tokens.every(x=>z.k.includes(x))?3:4;if(level===4)continue;
  const distance=(z.a-lat)**2+(Math.abs(((z.b-lon+540)%360)-180)*Math.cos(lat*Math.PI/180))**2;matches.push({z,level,distance});}
 matches.sort((a,b)=>a.level-b.level||Number(b.distance<=9)-Number(a.distance<=9)||b.z.pop-a.z.pop||b.z.rank-a.z.rank||a.distance-b.distance||a.z.name.localeCompare(b.z.name,'es'));
 const out=[];for(const {z} of matches){const k=z.k+'\t'+z.a.toFixed(2)+'\t'+z.b.toFixed(2);if(keys.has(k))continue;keys.add(k);out.push({name:z.name,a:z.a,b:z.b});if(out.length===8)break;}return out;
}
let state;
if(typeof self!=='undefined'&&typeof self.postMessage==='function'&&typeof Window==='undefined')self.onmessage=async({data})=>{
 const {id,q,lat,lon}=data??{};if(!Number.isSafeInteger(id)||typeof q!=='string'||q.length>70||!Number.isFinite(lat)||!Number.isFinite(lon))return;
 try{const places=await(state??=fetch('/places.bin').then(r=>{if(!r.ok)throw Error('index missing');return r.arrayBuffer();}).then(parsePlaces));self.postMessage({id,rows:findPlaces(places,q,lat,lon)});}catch{state=null;self.postMessage({id,unavailable:true});}
};
