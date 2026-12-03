import test from 'node:test';
import assert from 'node:assert/strict';
import {compressImage,compressionMime} from '../src/compress.js';

const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');

test('压缩格式映射保留 PNG',()=>{
 assert.equal(compressionMime('png'),'image/png');
 assert.equal(compressionMime('jpeg'),'image/jpeg');
 assert.equal(compressionMime('webp'),'image/webp');
 assert.throws(()=>compressionMime('gif'),/不支持/);
});

test('PNG 压缩保持原始分辨率并保留透明背景',async()=>{
 const calls=[];
 const context={fillRect:()=>calls.push('fill'),drawImage:()=>calls.push('draw')};
 const canvas={width:0,height:0,getContext:()=>context,toBlob:(done,mime)=>{calls.push(mime);done(new Blob([PNG],{type:mime}));}};
 const result=await compressImage({naturalWidth:5000,naturalHeight:4000},()=>canvas,300000,'png');
 assert.equal(result.format,'png');
 assert.equal(result.width,5000);
 assert.equal(result.height,4000);
 assert.equal(result.bytes.length,PNG.length);
 assert.ok(calls.includes('image/png'));
 assert.ok(!calls.includes('fill'),'PNG 不应填充白色背景');
});

