import test from 'node:test';
import assert from 'node:assert/strict';
import {compressPreservingFormat,encodeIndexedPng,hasPartialAlpha} from '../src/preserve-compress.js';
import {listMetadata,sniffFormat} from '../src/engine.js';

test('半透明像素会切换到无损 PNG 保护路径',()=>{
 assert.equal(hasPartialAlpha(new Uint8Array([10,20,30,128])),true);
 assert.equal(hasPartialAlpha(new Uint8Array([10,20,30,255,0,0,0,0])),false);
});

test('生成合法的索引 PNG 且不含元数据',async()=>{
 const rgba=new Uint8Array([
  255,0,0,255,0,255,0,255,
  0,0,255,255,255,255,255,255
 ]);
 const blob=await encodeIndexedPng(rgba,2,2,128,false),bytes=new Uint8Array(await blob.arrayBuffer());
 assert.equal(sniffFormat(bytes),'png');
 assert.equal(bytes[25],3,'应使用索引色 PNG');
 assert.equal(listMetadata(bytes).length,0);
 assert.ok(bytes.length>60);
});

test('拒绝超出 PNG 规范的 512 色设置',async()=>{
 await assert.rejects(()=>encodeIndexedPng(new Uint8Array([0,0,0,255]),1,1,512,false),/颜色档位无效/);
});

test('保尺寸压缩流程保留 PNG 格式和像素尺寸',async()=>{
 const rgba=new Uint8Array([255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255]);
 const bitmap={width:2,height:2,close(){}},context={drawImage(){},getImageData(){return{data:rgba};}};
 const canvas={width:0,height:0,getContext(){return context;}};
 const result=await compressPreservingFormat({type:'image/png'},{pngColors:128,dither:false,createCanvas:()=>canvas,createBitmap:async()=>bitmap});
 const bytes=new Uint8Array(await result.blob.arrayBuffer());
 assert.equal(result.format,'png');
 assert.equal(result.width,2);assert.equal(result.height,2);
 assert.equal(sniffFormat(bytes),'png');
});

