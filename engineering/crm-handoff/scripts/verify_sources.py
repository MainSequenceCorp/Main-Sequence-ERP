#!/usr/bin/env python3
"""Read pinned Git objects without modifying checkouts or using network credentials."""
from __future__ import annotations
import argparse, json, re, subprocess
from pathlib import Path

def git(repo:Path,*args:str)->str:
    p=subprocess.run(['git','-C',str(repo),*args],text=True,capture_output=True,check=False,timeout=30)
    if p.returncode:raise RuntimeError(p.stderr.strip() or 'git failed')
    return p.stdout

def main()->int:
    ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);ap.add_argument('--output',type=Path)
    for name in ['atomic','tau','mainsequence','command-center']:ap.add_argument('--'+name,required=True,type=Path)
    args=ap.parse_args();lock=json.loads((args.root/'sources.lock.json').read_text());results=[];failures=[]
    for source in lock['files']:
        key=source['repository_key'];repo=getattr(args,key.replace('-','_'));pin=lock['repositories'][key];spec=pin['commit']+':'+source['path']
        try:
            actual=git(repo,'rev-parse',spec).strip();text=git(repo,'show',spec);lines=text.splitlines()
            if source['blob_sha'] is not None and actual!=source['blob_sha']:raise ValueError('Pinned blob SHA mismatch')
            for start,end in source['reviewed_line_windows']:
                if not 1<=start<=end<=len(lines):raise ValueError(f'Line hint {start}-{end} exceeds {len(lines)} lines; resolve the named symbol and correct the hint')
            symbols=[]
            for n,line in enumerate(lines,1):
                if re.match(r'^\s*(?:export\s+)?(?:async\s+)?(?:def |class |function |const \w+\s*=|type |interface |#{1,3} )',line):
                    symbols.append({'line':n,'text':line.strip()[:180],'url':source['url']+f'#L{n}'})
            results.append({'id':source['id'],'blob_sha':actual,'line_count':len(lines),'symbols':symbols})
        except Exception as exc:failures.append({'id':source['id'],'error':str(exc)})
    output={'passed':not failures,'scope':'pinned Git source and reading hints; not runtime verification','files':results,'failures':failures}
    if args.output:args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(output,indent=2)+'\n')
    print(json.dumps(output,indent=2));return 0 if not failures else 1

if __name__=='__main__':raise SystemExit(main())
