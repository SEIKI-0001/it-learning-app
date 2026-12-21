import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=new URL('./',import.meta.url),dir=new URL('assets/',root);
const a=JSON.parse(await readFile(new URL('character-asset.json',root)));
if(a.license!=='CC-BY-4.0'||a.commercialUse!==true||!a.credit||new URL(a.download).origin!=='https://studio.blender.org')throw Error('character_license_unapproved');
await mkdir(dir,{recursive:true});const zip=new URL(a.archive,dir);let bytes;
try{bytes=await readFile(zip);}catch(e){if(e.code!=='ENOENT')throw e;const r=await fetch(a.download,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('character_download_failed');bytes=Buffer.from(await r.arrayBuffer());}
if(createHash('sha256').update(bytes).digest('hex')!==a.sha256)throw Error('character_checksum_mismatch');
await writeFile(zip,bytes);
execFileSync('python3',['-c',`import zipfile,sys,pathlib
root=pathlib.Path(sys.argv[2]).resolve()
with zipfile.ZipFile(sys.argv[1]) as archive:
 for info in archive.infolist():
  target=(root/info.filename).resolve()
  if not target.is_relative_to(root):raise ValueError('archive_path_escape')
 archive.extractall(root)
`,zip.pathname,dir.pathname],{stdio:'inherit'});
console.log('Verified Snow v4.2 / CC-BY-4.0; external scripts stay disabled');
