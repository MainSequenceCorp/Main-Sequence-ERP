#!/usr/bin/env python3
"""Preview/copy only CRM-owned skill files. Never changes AGENTS.md or SDK skills."""
from __future__ import annotations
import argparse, shutil
from pathlib import Path

def main()->int:
    ap=argparse.ArgumentParser();ap.add_argument('--repository',type=Path,required=True);ap.add_argument('--apply',action='store_true');args=ap.parse_args()
    root=Path(__file__).resolve().parents[1];source=root/'.agents/skills/mainsequence_crm_development';target=args.repository.resolve()/'.agents/skills/mainsequence_crm_development'
    files=[p for p in source.rglob('*') if p.is_file()];conflicts=[]
    if source.resolve()==target.resolve():raise SystemExit('Source and destination are identical; skills are already in place')
    for p in files:
        dest=target/p.relative_to(source)
        if dest.exists() and dest.read_bytes()!=p.read_bytes():conflicts.append(str(dest))
    if conflicts:
        print('Conflicting authored files; no writes performed:\n'+'\n'.join(conflicts));return 1
    for p in files:
        dest=target/p.relative_to(source);print(('COPY ' if args.apply else 'WOULD COPY ')+str(dest))
        if args.apply:dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
    print('AGENTS.md and SDK-owned directories were not changed. Merge AGENTS_INSERT.md deliberately.');return 0

if __name__=='__main__':raise SystemExit(main())
