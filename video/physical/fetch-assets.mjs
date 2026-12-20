import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('./assets/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',root),'utf8'));
await mkdir(root,{recursive:true});
for(const a of manifest.assets.filter(a=>a.download)){
 if(a.license!=='CC0-1.0'||a.commercialUse!==true)throw Error('license_review_required');
 let bytes;try{bytes=await readFile(new URL(a.file,root));}catch(e){if(e.code!=='ENOENT')throw e;const r=await fetch(a.download,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('asset_download_failed');bytes=Buffer.from(await r.arrayBuffer());}
 if(createHash('sha256').update(bytes).digest('hex')!==a.sha256)throw Error('asset_checksum_mismatch');
 await writeFile(new URL(a.file,root),bytes);console.log(`verified ${a.id} (${a.license})`);
}
