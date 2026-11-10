import test from 'node:test';
import assert from 'node:assert/strict';
import {collectWritableImages,isSupportedImageName,replacementName,writeOutputToSource} from '../src/folder-write.js';

test('只识别支持的图片扩展名',()=>{
 assert.equal(isSupportedImageName('照片.JPEG'),true);
 assert.equal(isSupportedImageName('照片.webp'),true);
 assert.equal(isSupportedImageName('说明.txt'),false);
});

test('格式不变时保留原文件名，格式变化时使用真实扩展名',()=>{
 assert.equal(replacementName('照片.jpeg','jpeg','jpeg'),'照片.jpeg');
 assert.equal(replacementName('照片.png','png','jpeg'),'照片.jpg');
});

test('读取文件夹时跳过子目录和非图片',async()=>{
 const imageHandle={kind:'file',name:'a.png',getFile:async()=>({name:'a.png'})};
 const directory={async *values(){yield imageHandle;yield {kind:'file',name:'a.txt'};yield {kind:'directory',name:'sub'};}};
 const result=await collectWritableImages(directory);
 assert.deepEqual(result.entries.map(entry=>entry.file.name),['a.png']);
 assert.equal(result.skipped,2);
});

test('同格式直接写回原文件',async()=>{
 const events=[],fileHandle={createWritable:async()=>({write:async()=>events.push('write'),close:async()=>events.push('close')})};
 const result=await writeOutputToSource({fileName:'a.png',sourceFormat:'png',outputFormat:'png',output:new Blob(['clean']),fileHandle,directoryHandle:{}});
 assert.equal(result.targetName,'a.png');
 assert.deepEqual(events,['write','close']);
});

test('格式变化时先写新文件再删除旧文件',async()=>{
 const events=[],targetHandle={createWritable:async()=>({write:async()=>events.push('write-new'),close:async()=>events.push('close-new')})};
 let lookup=0;const directory={getFileHandle:async(name,options)=>{if(!options&&lookup++===0)throw Object.assign(Error(),{name:'NotFoundError'});events.push(`create-${name}`);return targetHandle;},removeEntry:async name=>events.push(`remove-${name}`)};
 const result=await writeOutputToSource({fileName:'a.png',sourceFormat:'png',outputFormat:'jpeg',output:new Blob(['jpg']),fileHandle:{},directoryHandle:directory});
 assert.equal(result.targetName,'a.jpg');
 assert.deepEqual(events,['create-a.jpg','write-new','close-new','remove-a.png']);
});

test('目标文件已存在时拒绝覆盖',async()=>{
 const directory={getFileHandle:async()=>({})};
 await assert.rejects(()=>writeOutputToSource({fileName:'a.png',sourceFormat:'png',outputFormat:'jpeg',output:new Blob(['jpg']),fileHandle:{},directoryHandle:directory}),/已存在/);
});
