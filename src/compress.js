import {cleanBytes} from './engine.js';

export const LIMIT=300000;
const MIME={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};

export function compressionMime(format){
 const mime=MIME[format];
 if(!mime)throw Error('不支持的压缩格式');
 return mime;
}

export function nextPngDimensions(width,height,encodedSize,limit){
 const ratio=Math.sqrt(limit/encodedSize)*.98;
 const scale=Math.min(.92,Math.max(.65,ratio));
 return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
}

async function blobBytes(canvas,mime,quality){
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));
 if(!blob||blob.type!==mime)throw Error(`浏览器不支持 ${mime==='image/png'?'PNG':mime==='image/webp'?'WebP':'JPG'} 导出`);
 return cleanBytes(new Uint8Array(await blob.arrayBuffer())).cleaned;
}

export async function compressImage(image,createCanvas=()=>document.createElement('canvas'),limit=LIMIT,format='jpeg'){
 if(!Number.isInteger(limit)||limit<10000)throw Error('压缩大小设置无效');
 const mime=compressionMime(format);
 let width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
 const initial=Math.min(1,Math.sqrt(12000000/(width*height)),4096/Math.max(width,height));
 width=Math.max(1,Math.floor(width*initial));height=Math.max(1,Math.floor(height*initial));
 const canvas=createCanvas();
 try{
  for(let round=0;round<35;round++){
   canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('无法创建画布');
   if(format==='jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);}
   ctx.drawImage(image,0,0,width,height);

   if(format==='png'){
    const bytes=await blobBytes(canvas,mime);
    if(bytes.length<=limit)return{bytes,width,height,format};
    if(width===1&&height===1)break;
    const next=nextPngDimensions(width,height,bytes.length,limit);
    if(next.width===width&&next.height===height){next.width=Math.max(1,width-1);next.height=Math.max(1,height-1);}
    width=next.width;height=next.height;
    continue;
   }

   const encode=quality=>blobBytes(canvas,mime,quality);
   let best=await encode(.94);if(best.length<=limit)return{bytes:best,width,height,format};
   best=await encode(.32);
   if(best.length<=limit){
    let low=.32,high=.94;
    for(let n=0;n<7;n++){const mid=(low+high)/2,bytes=await encode(mid);if(bytes.length<=limit){best=bytes;low=mid;}else high=mid;}
    return{bytes:best,width,height,format};
   }
   if(width===1&&height===1)break;
   width=Math.max(1,Math.floor(width*.8));height=Math.max(1,Math.floor(height*.8));
  }
  throw Error(`无法以 ${format==='png'?'PNG':format==='webp'?'WebP':'JPG'} 格式压缩到 ${Math.round(limit/1000)} KB，请尝试较小的原图`);
 }finally{canvas.width=0;canvas.height=0;}
}

