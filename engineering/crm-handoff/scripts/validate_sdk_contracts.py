#!/usr/bin/env python3
"""Validate the actual pinned SDK manifest, schemas and all indexed fixtures."""
from __future__ import annotations
import argparse, json
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker
from referencing import Registry, Resource

def main()->int:
    ap=argparse.ArgumentParser();ap.add_argument('--sdk',type=Path,required=True,help='Package root containing package.json and contracts/');ap.add_argument('--output',type=Path);args=ap.parse_args()
    base=args.sdk.resolve();pkg=json.loads((base/'package.json').read_text());manifest=json.loads((base/'contracts/manifest.json').read_text());contracts=base/'contracts'
    if pkg['name']!='@dev-mainsequence/command-center-sdk' or pkg['version']!='0.4.1':raise SystemExit('Package name/version differs from the reviewed pin; resolve drift explicitly')
    if manifest['format']!='command-center-contract-manifest@v1':raise SystemExit('Unexpected manifest format')
    schemas={};failures=[];count=0
    def safe(path:str)->Path:
        result=(contracts/path).resolve()
        if contracts.resolve() not in result.parents:raise ValueError('Manifest path escapes contract package')
        return result
    for entry in manifest['schemas']:
        schema=json.loads(safe(entry['file']).read_text());Draft202012Validator.check_schema(schema)
        if schema['$id']!=entry['id']:failures.append(f'ID mismatch {entry["contract"]}')
        schemas[schema['$id']]=schema
    registry=Registry().with_resources((sid,Resource.from_contents(s)) for sid,s in schemas.items())
    for entry in manifest['schemas']:
        validator=Draft202012Validator(schemas[entry['id']],registry=registry,format_checker=FormatChecker())
        for group,expected in [('valid',True),('invalid',False)]:
            for path in entry['fixtures'][group]:
                value=json.loads(safe(path).read_text());errors=list(validator.iter_errors(value));count+=1
                if (not errors)!=expected:failures.append(f'{entry["contract"]}: fixture {path} expected {group}; '+ '; '.join(e.message for e in errors[:3]))
    result={'passed':not failures,'schemas':len(schemas),'fixtures_checked':count,'failures':failures,'limit':'JSON schema checks only; API serialization, runtime cross-field invariants and platform authorization still need separate tests'}
    if args.output:args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2));return 0 if not failures else 1

if __name__=='__main__':raise SystemExit(main())
