import {originalName} from './file-utils.js';

export function isSupportedImageName(name){
 return /\.(?:jpe?g|png|webp)$/i.test(name);
}

export async function collectWritableImages(directoryHandle,maxFiles=50){
 const entries=[];let skipped=0,truncated=false;
 for await(const handle of directoryHandle.values()){
  if(handle.kind!=='file'||!isSupportedImageName(handle.name)){skipped++;continue;}
  if(entries.length>=maxFiles){truncated=true;continue;}
  entries.push({file:await handle.getFile(),fileHandle:handle,directoryHandle});
 }
 return {entries,skipped,truncated};
}

export function replacementName(fileName,sourceFormat,outputFormat){
 return sourceFormat===outputFormat?fileName:originalName(fileName,outputFormat);
}

async function fileExists(directoryHandle,name){
 try{await directoryHandle.getFileHandle(name);return true;}catch(error){if(error?.name==='NotFoundError')return false;throw error;}
}

export async function writeOutputToSource({fileName,sourceFormat,outputFormat,output,fileHandle,directoryHandle}){
 if(!output||!fileHandle||!directoryHandle)throw Error('缺少原文件写入权限');
 const targetName=replacementName(fileName,sourceFormat,outputFormat),renamed=targetName!==fileName;
 if(renamed&&await fileExists(directoryHandle,targetName))throw Error(`目标文件“${targetName}”已存在，为避免误覆盖已停止`);
 let targetHandle=fileHandle,created=false;
 try{
  if(renamed){targetHandle=await directoryHandle.getFileHandle(targetName,{create:true});created=true;}
  const writable=await targetHandle.createWritable();
  await writable.write(output);
  await writable.close();
  if(renamed){
   try{await directoryHandle.removeEntry(fileName);}catch(error){try{await directoryHandle.removeEntry(targetName);}catch{}throw Error(`新文件已生成，但无法安全删除原文件“${fileName}”；已撤销新文件`);}
  }
  return {targetName,targetHandle,renamed};
 }catch(error){
  if(created){try{await directoryHandle.removeEntry(targetName);}catch{}}
  throw error;
 }
}
