"""Fetch declared CC0 models to a local project. No Blender scripts are executed."""
import hashlib, json, os, re, subprocess, sys, tempfile, time
from pathlib import Path
from urllib.parse import urlsplit

UA = "ITLearningStudio/1.0 (https://github.com/SEIKI-0001/it-learning-app; offline Blender scene builder)"
API = "https://api.polyhaven.com"
def get(url, limit):
    u = urlsplit(url)
    if u.scheme != "https" or u.netloc not in {"api.polyhaven.com","dl.polyhaven.org","dl.polyhaven.com"}:
        raise ValueError(url)
    time.sleep(.25)
    return subprocess.check_output(["curl","-q","-fsS","--retry","3","--max-time","100","--max-filesize",str(limit),"-A",UA,url])

def save(p, data):
    if p.exists() and p.read_bytes()==data:return
    p.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:
        f.write(data)
    os.replace(f.name,p)

def load(p,url):
    if not p.exists():
        data=get(url,16000000)
        json.loads(data)
        save(p,data)
    return json.loads(p.read_text())

def fetch(root, ids):
    catalog=load(root/"catalog.json",API+"/assets?type=models")
    records={}
    for key in dict.fromkeys(ids):
        if not re.fullmatch(r'[A-Za-z0-9_-]+',key) or catalog.get(key,{}).get("type")!=2:
            raise ValueError("Unknown Poly Haven model: "+key)
        folder=root/key
        options=load(folder/"files.json",API+"/files/"+key)
        model=options.get("gltf",{}).get("1k",{}).get("gltf")
        if not model: raise ValueError(f"{key}: 1K glTF unavailable, choose another asset")
        files={"model.gltf":model,**model["include"]}
        if sum(v["size"] for v in files.values())>120000000: raise ValueError("Model exceeds 120MB")
        for rel,info in files.items():
            if not re.fullmatch(r'(textures/)?[a-zA-Z0-9_.-]+\.(gltf|jpg|png|bin|webp)',rel): raise ValueError(rel)
            dest=folder/rel
            valid=lambda b:len(b)==info["size"] and hashlib.md5(b).hexdigest()==info["md5"]
            if dest.is_file() and valid(dest.read_bytes()):continue
            data=get(info["url"],info["size"]+1)
            if not valid(data):raise ValueError("Integrity mismatch: "+rel)
            save(dest,data)
        scene=json.loads((folder/"model.gltf").read_text())
        for item in scene["buffers"]+scene.get("images",[]):
            if item.get("uri") not in model["include"]:raise ValueError("External dependency")
        records[key]=dict(source="https://polyhaven.com/a/"+key,license="CC0-1.0",authors=list(catalog[key]["authors"]),path=key+"/model.gltf",files={k:v["md5"] for k,v in files.items()})
        print("Poly Haven |",key,"ready",flush=True)
    save(root/"manifest.json",json.dumps(records,indent=2).encode())
    credits=["# Poly Haven · CC0 1.0","https://polyhaven.com/license",""]+[f"- [{k}]({r['source']}) — "+", ".join(r['authors']) for k,r in records.items()]
    save(root/"CREDITS.md",("\n".join(credits)+"\n").encode())

if __name__=="__main__":
    if sys.argv[1]=="--search":
        words=re.findall(r"[a-z0-9]+"," ".join(sys.argv[2:]).lower())
        if not words:raise ValueError("Use English keywords")
        items=json.loads(get(API+"/assets?type=models",16000000))
        ranked=[]
        for key,item in items.items():
            title=(key+" "+item["name"]).lower().replace("_"," ")
            terms=title+" "+" ".join(item.get("tags",[])).lower()
            if all(w in terms for w in words):
                ranked.append((-sum(w in title for w in words),key))
        print("Poly Haven | CC0 | https://polyhaven.com/models")
        for _,key in sorted(ranked)[:20]:
            print(key,"https://polyhaven.com/a/"+key)
    else:
        fetch(Path(sys.argv[1]),sys.argv[2:])
