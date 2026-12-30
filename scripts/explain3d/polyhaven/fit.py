"""Pick the smallest texture retaining >=95% feature similarity at the inspection size."""
from pathlib import Path
from PIL import Image
import io,json,sys
sys.path.insert(0,str(Path.home()/'Developer/video-studio/suite13/hardware'))
import match,torch
def decode(data):
    return Image.open(io.BytesIO(data)).convert("RGB").resize((320,320),Image.Resampling.LANCZOS)
root=Path('build/maps')
net=match.setup()
selected={}
with torch.inference_mode():
    for ref in sorted(root.glob('*.source')):
        a=match.features(net,decode(ref.read_bytes()))
        trials=[]
        for size in [256,384,512,768,1024]:
            b=match.features(net,decode(ref.with_suffix('.'+str(size)).read_bytes()))
            score=100*(1-match.discrepancy(a,b)['loss'])
            trials.append([size,round(score,3)])
            if score>=95:break
        if score<95: raise ValueError(ref)
        selected[ref.stem]=dict(size=size,score=round(score,3),trials=trials)
        print(ref.stem,size,round(score,2),flush=True)
(root/'choices.json').write_text(json.dumps(selected,indent=2))
