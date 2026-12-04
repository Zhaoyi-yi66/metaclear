const CRC_TABLE=(()=>{const table=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;table[i]=c>>>0;}return table;})();

function crc32(bytes){let c=0xffffffff;for(const value of bytes)c=CRC_TABLE[(c^value)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function chunk(type,data){const out=new Uint8Array(data.length+12),view=new DataView(out.buffer);view.setUint32(0,data.length);for(let i=0;i<4;i++)out[4+i]=type.charCodeAt(i);out.set(data,8);view.setUint32(data.length+8,crc32(out.subarray(4,data.length+8)));return out;}
function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}

function filterScanlines(indexes,width,height){
 const raw=new Uint8Array(height*(width+1));let previous=new Uint8Array(width),best=new Uint8Array(width),candidate=new Uint8Array(width);
 for(let y=0;y<height;y++){
  const current=indexes.subarray(y*width,(y+1)*width);let bestType=0,bestScore=Infinity;
  for(let type=0;type<5;type++){
   let score=0;
   for(let x=0;x<width;x++){
    const left=x?current[x-1]:0,up=previous[x],upperLeft=x?previous[x-1]:0;
    let value=type===0?current[x]:type===1?current[x]-left:type===2?current[x]-up:type===3?current[x]-((left+up)>>1):current[x]-paeth(left,up,upperLeft);
    value&=255;candidate[x]=value;score+=value<128?value:256-value;
   }
   if(score<bestScore){bestScore=score;bestType=type;[best,candidate]=[candidate,best];}
  }
  const offset=y*(width+1);raw[offset]=bestType;raw.set(best,offset+1);previous=current;
 }
 return raw;
}

async function deflate(data){
 if(typeof CompressionStream==='undefined')throw Error('当前浏览器不支持 PNG 深度压缩，请改用无损档位或升级浏览器。');
 const stream=new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function hasPartialAlpha(rgba){for(let i=3;i<rgba.length;i+=4)if(rgba[i]!==0&&rgba[i]!==255)return true;return false;}

export async function encodeIndexedPng(rgba,width,height,maxColors,useDither=true){
 if(![128,256].includes(maxColors))throw Error('PNG 颜色档位无效');
 const pixelCount=width*height;if(!pixelCount||rgba.length!==pixelCount*4)throw Error('PNG 像素数据无效');
 if(hasPartialAlpha(rgba))throw Error('图片含半透明像素，需要使用无损 PNG 编码');
 let transparent=false;for(let i=3;i<rgba.length;i+=4)if(rgba[i]===0){transparent=true;break;}
 const histogram=new Uint32Array(32768),redSum=new Float64Array(32768),greenSum=new Float64Array(32768),blueSum=new Float64Array(32768);
 for(let i=0;i<pixelCount;i++){
  const p=i*4;if(rgba[p+3]===0)continue;const red=rgba[p],green=rgba[p+1],blue=rgba[p+2],key=((red>>3)<<10)|((green>>3)<<5)|(blue>>3);
  histogram[key]++;redSum[key]+=red;greenSum[key]+=green;blueSum[key]+=blue;
 }
 const colorLimit=Math.max(2,maxColors-(transparent?1:0));
 function bounds(box){let minR=31,maxR=0,minG=31,maxG=0,minB=31,maxB=0;for(const key of box.keys){const r=(key>>10)&31,g=(key>>5)&31,b=key&31;minR=Math.min(minR,r);maxR=Math.max(maxR,r);minG=Math.min(minG,g);maxG=Math.max(maxG,g);minB=Math.min(minB,b);maxB=Math.max(maxB,b);}Object.assign(box,{minR,maxR,minG,maxG,minB,maxB});}
 const boxes=[{keys:[],count:0}];for(let key=0;key<histogram.length;key++)if(histogram[key]){boxes[0].keys.push(key);boxes[0].count+=histogram[key];}
 if(!boxes[0].keys.length){boxes[0].keys=[0];boxes[0].count=1;}bounds(boxes[0]);
 while(boxes.length<colorLimit){
  let target=-1,bestScore=-1;
  for(let i=0;i<boxes.length;i++){const box=boxes[i];if(box.keys.length<2)continue;const range=Math.max(box.maxR-box.minR,box.maxG-box.minG,box.maxB-box.minB),score=box.count*range;if(score>bestScore){bestScore=score;target=i;}}
  if(target<0)break;const box=boxes[target],rRange=box.maxR-box.minR,gRange=box.maxG-box.minG,bRange=box.maxB-box.minB,axis=rRange>=gRange&&rRange>=bRange?0:gRange>=bRange?1:2;
  box.keys.sort((a,b)=>axis===0?((a>>10)&31)-((b>>10)&31):axis===1?((a>>5)&31)-((b>>5)&31):(a&31)-(b&31));
  const half=box.count/2;let sum=0,cut=0;for(;cut<box.keys.length;cut++){sum+=histogram[box.keys[cut]];if(sum>=half){cut++;break;}}cut=Math.max(1,Math.min(box.keys.length-1,cut));
  const secondKeys=box.keys.splice(cut);if(!secondKeys.length)break;const second={keys:secondKeys,count:secondKeys.reduce((n,key)=>n+histogram[key],0)};box.count-=second.count;bounds(box);bounds(second);boxes.splice(target+1,0,second);
 }
 boxes.sort((a,b)=>a.keys[0]-b.keys[0]);
 const palette=new Uint8Array((boxes.length+(transparent?1:0))*3);
 for(let i=0;i<boxes.length;i++){let count=0,r=0,g=0,b=0;for(const key of boxes[i].keys){const n=histogram[key];count+=n;r+=redSum[key];g+=greenSum[key];b+=blueSum[key];}palette[i*3]=Math.round(r/count);palette[i*3+1]=Math.round(g/count);palette[i*3+2]=Math.round(b/count);}
 const transparentIndex=boxes.length,cache=new Int16Array(32768).fill(-1);
 function nearest(red,green,blue){const r=Math.max(0,Math.min(255,red|0)),g=Math.max(0,Math.min(255,green|0)),b=Math.max(0,Math.min(255,blue|0)),key=((r>>3)<<10)|((g>>3)<<5)|(b>>3);if(cache[key]>=0)return cache[key];let best=0,distance=Infinity;for(let i=0;i<boxes.length;i++){const dr=r-palette[i*3],dg=g-palette[i*3+1],db=b-palette[i*3+2],next=dr*dr+dg*dg+db*db;if(next<distance){distance=next;best=i;}}cache[key]=best;return best;}
 const indexes=new Uint8Array(pixelCount);
 if(!useDither){for(let i=0;i<pixelCount;i++){const p=i*4;indexes[i]=rgba[p+3]===0?transparentIndex:nearest(rgba[p],rgba[p+1],rgba[p+2]);}}
 else{
  const work=new Float32Array(pixelCount*3);for(let i=0;i<pixelCount;i++){work[i*3]=rgba[i*4];work[i*3+1]=rgba[i*4+1];work[i*3+2]=rgba[i*4+2];}
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*width+x,p=i*4,o=i*3;if(rgba[p+3]===0){indexes[i]=transparentIndex;continue;}
   const r=Math.max(0,Math.min(255,work[o])),g=Math.max(0,Math.min(255,work[o+1])),b=Math.max(0,Math.min(255,work[o+2])),color=nearest(r,g,b);indexes[i]=color;
   const er=r-palette[color*3],eg=g-palette[color*3+1],eb=b-palette[color*3+2];
   const add=(at,factor)=>{if(at<0||at>=pixelCount||rgba[at*4+3]===0)return;work[at*3]+=er*factor;work[at*3+1]+=eg*factor;work[at*3+2]+=eb*factor;};
   if(x+1<width)add(i+1,7/16);if(y+1<height){if(x)add(i+width-1,3/16);add(i+width,5/16);if(x+1<width)add(i+width+1,1/16);}
  }
 }
 const header=new Uint8Array(13),view=new DataView(header.buffer);view.setUint32(0,width);view.setUint32(4,height);header[8]=8;header[9]=3;
 const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('PLTE',palette)];
 if(transparent){const alpha=new Uint8Array(palette.length/3).fill(255);alpha[transparentIndex]=0;parts.push(chunk('tRNS',alpha));}
 parts.push(chunk('IDAT',await deflate(filterScanlines(indexes,width,height))),chunk('IEND',new Uint8Array()));
 return new Blob(parts,{type:'image/png'});
}

function canvasBlob(canvas,type,quality){return new Promise(resolve=>canvas.toBlob(resolve,type,quality));}

export async function compressPreservingFormat(file,{pngColors=256,dither=true,quality=.9,createCanvas=()=>document.createElement('canvas'),createBitmap=input=>createImageBitmap(input)}={}){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('仅支持 PNG、JPEG 和 WebP 压缩');
 const bitmap=await createBitmap(file),width=bitmap.width,height=bitmap.height;if(width*height>40000000){bitmap.close?.();throw Error('图片超过 4000 万像素，请先缩小后再压缩');}
 const canvas=createCanvas();canvas.width=width;canvas.height=height;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context){bitmap.close?.();throw Error('浏览器无法创建图像画布');}
 try{
  if(file.type==='image/jpeg'){context.fillStyle='#fff';context.fillRect(0,0,width,height);}context.drawImage(bitmap,0,0);bitmap.close?.();
  let blob;
  if(file.type==='image/png'&&pngColors!==0&&typeof CompressionStream!=='undefined'){
   const image=context.getImageData(0,0,width,height);
   blob=hasPartialAlpha(image.data)?await canvasBlob(canvas,'image/png'):await encodeIndexedPng(image.data,width,height,pngColors,dither);
  }else blob=await canvasBlob(canvas,file.type,file.type==='image/png'?undefined:quality);
  if(!blob||blob.type!==file.type)throw Error('当前浏览器不支持保持原格式压缩');
  if(typeof createImageBitmap==='function'){const check=await createImageBitmap(blob);check.close();}
  return{blob,width,height,format:file.type.slice(6)};
 }finally{canvas.width=0;canvas.height=0;bitmap.close?.();}
}

