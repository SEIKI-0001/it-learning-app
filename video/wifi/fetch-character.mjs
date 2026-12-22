import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const actor=JSON.parse(await readFile(new URL('character-asset.json',import.meta.url)));
if(actor?.license!=='MIT'||actor.file!=='mei_casual.glb'||!actor.credit||!actor.download.startsWith('https://raw.githubusercontent.com/memoriesrohit/avatar-studio/')||actor.commercialUse!==true)throw Error('actor_license_required');
const root=new URL('assets/',import.meta.url);
const file=new URL(actor.file,root);
await mkdir(root,{recursive:true});
let downloaded=false;
const bytes=await readFile(file).catch(async error=>{
 if(error.code!=='ENOENT')throw error;
 const response=await fetch(actor.download,{signal:AbortSignal.timeout(120000)});
 if(!response.ok)throw Error('actor_download_failed');
 downloaded=true;
 return Buffer.from(await response.arrayBuffer());
});
if(createHash('sha256').update(bytes).digest('hex')!==actor.sha256)throw Error('actor_checksum_mismatch');
if(downloaded)await writeFile(file,bytes);
