import json, subprocess, re, sys, time
from pathlib import Path
E=json.loads(Path('lang/en.json').read_text())
G=json.loads(Path('lang/el.json').read_text())
# Exact key set and source ordering; retain all existing Greek translations.
G={k:G.get(k,v) for k,v in E.items()}

def literal(s):
    t=s.strip()
    if len(t)<=2 or not re.search(r'[A-Za-z]{2}',t): return True
    if re.fullmatch(r'(https?://\S+|:[a-zA-Z_]+|[A-Za-z0-9_.:/+@#-]+)',t): return True
    return t.lower() in {'email','mfa','oauth','api','url','json','html','css','csv','pdf','svg','react','vue','svelte','github','google','apple','microsoft','flickr','geonames','nhle','nominatim','openstreetmap','postgresql','postgis','meilisearch','gemini ai','markdown','webp','png','jpg','jpeg','iiif','w3c','datacite','json-ld','geojson','rest api'}

items={k:v for k,v in E.items() if G[k]==v and not literal(v)}
print(f'translating {len(items)} strings',flush=True)
chunks=[list(items.items())[i:i+8] for i in range(0,len(items),12)]
for ci,chunk in enumerate(chunks):
    obj=dict(chunk)
    prompt='''Translate the VALUES from English to natural, fluent Greek for a web application UI. Return ONLY valid JSON with exactly the same keys and all strings translated. Preserve placeholders (:count, :name, :date, :url), URLs, HTML entities, code/JSON field names (for example image_url, task.info), identifiers, protocol/product/brand names, file extensions, and option IDs. Translate prose only; keep technical literals unchanged. Do not add markdown fences.\n'''+json.dumps(obj,ensure_ascii=False)
    for attempt in range(3):
        r=subprocess.run(['ollama','run','qwen2.5:3b',prompt],capture_output=True,text=True,timeout=240)
        txt=r.stdout.strip()
        start,end=txt.find('{'),txt.rfind('}')
        try:
            out=json.loads(txt[start:end+1])
            if set(out)!=set(obj) or not all(isinstance(x,str) for x in out.values()): raise ValueError('key mismatch')
            G.update(out); Path('lang/el.json').write_text(json.dumps(G,ensure_ascii=False,indent=4)+'\n'); break
        except Exception as ex:
            if attempt==2: print(f'FAILED batch {ci+1}: {ex}\n{txt[:1000]}',file=sys.stderr); raise
            time.sleep(1)
    print(f'{ci+1}/{len(chunks)}',flush=True)
Path('lang/el.json').write_text(json.dumps(G,ensure_ascii=False,indent=4)+"\n")
