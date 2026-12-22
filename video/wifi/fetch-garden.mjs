import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const manifest=JSON.parse(await readFile(new URL('assets.json',import.meta.url)));
const garden=manifest.assets.find(asset=>asset.id==='garden-nook');
if(garden?.license!=='CC0-1.0'||garden.commercialUse!==true)throw Error('garden_license_required');
const root=new URL('assets/',import.meta.url);
const file=new URL(garden.file,root);
await mkdir(root,{recursive:true});
let downloaded=false;
const bytes=await readFile(file).catch(async error=>{
 if(error.code!=='ENOENT')throw error;
 const response=await fetch(garden.download,{signal:AbortSignal.timeout(120000)});
 if(!response.ok)throw Error('garden_download_failed');
 downloaded=true;
 return Buffer.from(await response.arrayBuffer());
});
if(createHash('sha256').update(bytes).digest('hex')!==garden.sha256)throw Error('garden_checksum_mismatch');
if(downloaded)await writeFile(file,bytes);
