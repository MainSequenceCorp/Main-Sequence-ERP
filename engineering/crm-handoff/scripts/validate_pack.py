#!/usr/bin/env python3
"""Offline validation of this handoff. Does not claim runtime/platform validation."""
from __future__ import annotations
import argparse
import ast
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urldefrag
from jsonschema import Draft202012Validator, FormatChecker
from referencing import Registry, Resource
import yaml


def portable_errors(data: dict) -> list[str]:
    records = data['records']
    errors = []
    ids = {}
    for kind, rows in records.items():
        keys = [r['external_id'] for r in rows]
        ids[kind] = set(keys)
        if len(keys) != len(ids[kind]): errors.append(f'duplicate source id in {kind}')
    owners = [u['external_id'] for u in data['source_users']]
    ids['users'] = set(owners)
    if len(owners) != len(ids['users']): errors.append('duplicate source user')
    links = {'owner':'users','author':'users','completed_by':'users','company':'companies','contact':'contacts','contacts':'contacts','tags':'tags','pipeline':'pipelines','stage':'stages','deal':'deals'}
    stage_pipeline = {r['external_id']:r['links']['pipeline'] for r in records['stages']}
    for kind, rows in records.items():
        for row in rows:
            for key,value in row['links'].items():
                for target in (value if isinstance(value,list) else [value]):
                    if target is not None and target not in ids[links[key]]:
                        errors.append(f'{kind}/{row["external_id"]}: unresolved {key} {target}')
            if kind == 'deals' and stage_pipeline.get(row['links']['stage']) != row['links']['pipeline']:
                errors.append(f'deal {row["external_id"]}: stage/pipeline mismatch')
    return errors


def main() -> int:
    ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);ap.add_argument('--report',type=Path)
    args=ap.parse_args();root=args.root.resolve();failures=[];counts={}
    def require(ok,msg):
        if not ok: failures.append(msg)
    json_files=list(root.rglob('*.json'))
    for path in json_files:
        if 'verification' in path.relative_to(root).parts: continue
        try: json.loads(path.read_text())
        except Exception as exc: failures.append(f'Invalid JSON {path}: {exc}')
    schemas={}
    for path in sorted((root/'contracts').glob('*.schema.json')):
        schema=json.loads(path.read_text());Draft202012Validator.check_schema(schema);schemas[schema['$id']]=schema
    registry=Registry().with_resources((sid,Resource.from_contents(s)) for sid,s in schemas.items())
    # Resolve every internal/external application $ref, not only paths exercised by fixtures.
    refs=[]
    def visit(value):
        if isinstance(value,dict):
            if '$ref' in value: refs.append(value['$ref'])
            for child in value.values():visit(child)
        elif isinstance(value,list):
            for child in value:visit(child)
    for sid,s in schemas.items():
        refs.clear();visit(s)
        for ref in refs:
            try: registry.resolver(sid).lookup(ref)
            except Exception as exc:failures.append(f'Unresolved {sid} {ref}: {exc}')
    cases=json.loads((root/'fixtures/index.json').read_text())['cases'];semantic_cases=0
    for case in cases:
        data=json.loads((root/'fixtures'/case['file']).read_text());uri=case['schema']
        try:
            errors=list(Draft202012Validator({'$schema':'https://json-schema.org/draft/2020-12/schema','$ref':uri},registry=registry,format_checker=FormatChecker()).iter_errors(data))
        except Exception as exc:
            failures.append(f'Fixture exception {case["file"]}: {exc}');continue
        require((not errors)==case['valid'],f'{case["file"]}: expected valid={case["valid"]}; '+ '; '.join(e.message for e in errors[:3]))
        if 'portable_semantics_valid' in case and not errors:
            sem=portable_errors(data);semantic_cases+=1
            require((not sem)==case['portable_semantics_valid'],f'{case["file"]}: semantic expectation differs: {sem}')
    lock=json.loads((root/'sources.lock.json').read_text());source_ids={s['id'] for s in lock['files']}
    require(len(source_ids)==len(lock['files']),'Duplicate source IDs')
    for repo in lock['repositories'].values(): require(bool(re.fullmatch('[a-f0-9]{40}',repo['commit'])),f'Invalid commit {repo}')
    for s in lock['files']:
        require(s['repository_key'] in lock['repositories'],f'Unknown repo {s["id"]}')
        require(s['blob_sha'] is None or bool(re.fullmatch('[a-f0-9]{40}',s['blob_sha'])),f'Invalid blob SHA {s["id"]}')
        for a,b in s['reviewed_line_windows']:require(1<=a<=b,f'Invalid line window {s["id"]}')
    dictionary=json.loads((root/'contracts/data_dictionary.json').read_text());tables={t['name']:t for t in dictionary['tables']}
    for name,t in tables.items():
        fields={f['name'] for f in t['fields']};require(len(fields)==len(t['fields']),f'Duplicate fields {name}');require('uid' in fields,f'Missing uid {name}')
        for unique in t['unique']:require(set(unique)<=fields,f'Invalid unique columns {name}')
        for relation in t['relations']:
            target=tables.get(relation['target_table']);require(target is not None,f'Unknown FK table {name}')
            require(set(relation['columns'])<=fields,f'Unknown local FK column {name}')
            if target:require(set(relation['target_columns'])<={f['name'] for f in target['fields']},f'Unknown FK target columns {name}')
        require(set(t['sources'])<=source_ids,f'Unknown model source {name}')
    routes=json.loads((root/'contracts/api.routes.json').read_text())['routes'];seen=set()
    for route in routes:
        key=(route['method'],route['path']);require(key not in seen,f'Duplicate route {key}');seen.add(key)
        for field in ('request_schema','response_schema'):
            value=route.get(field)
            if isinstance(value,str) and value.startswith('urn:mainsequence:crm:'):
                try:registry.resolver().lookup(value)
                except Exception as exc:failures.append(f'Route ref {key} {value}: {exc}')
        if route.get('item_schema'):

            try:registry.resolver().lookup(route['item_schema'])
            except Exception as exc:failures.append(f'Unknown route item {key}: {exc}')
    skill_files=list((root/'.agents/skills/mainsequence_crm_development').glob('*/SKILL.md'))
    for path in skill_files:
        text=path.read_text();require(text.startswith('---\n'),f'Missing skill frontmatter {path}')
        meta=yaml.safe_load(text.split('---',2)[1]);require(meta.get('name')==path.parent.name,f'Skill name mismatch {path}')
        require(bool(meta.get('description')),f'Missing skill description {path}')
        agent=yaml.safe_load((path.parent/'agents/openai.yaml').read_text());require('interface' in agent,f'Missing agent interface {path}')
        for spec in re.findall(r'engineering/crm-handoff/(specs/[^`]+)',text):require((root/spec).exists(),f'Missing skill spec {spec}')
    tickets=json.loads((root/'contracts/implementation-tickets.json').read_text())['tickets'];done=set()
    for t in tickets:
        require(set(t['depends_on'])<=done,f'Unordered or cyclic ticket {t["id"]}');require(set(t['sources'])<=source_ids,f'Unknown source in {t["id"]}');done.add(t['id'])
    states=json.loads((root/'contracts/transfer_states.json').read_text())['transitions']
    for state,targets in states.items():require(set(targets)<=set(states),f'Unknown next transfer state {state}')
    # Link check uses only real relative Markdown links, not URLs, illustrative paths or anchors.
    link_count=0
    for path in root.rglob('*.md'):
        for target in re.findall(r'(?<!!)\[[^\]]*\]\(([^\s)]+)(?:\s+"[^"]*")?\)',path.read_text()):
            if re.match(r'^[A-Za-z][A-Za-z0-9+.-]*:',target) or target.startswith('#'):continue
            clean=unquote(urldefrag(target)[0])
            if clean:link_count+=1;require((path.parent/clean).exists(),f'Broken link {path.relative_to(root)} -> {target}')
    py_files=list((root/'scripts').glob('*.py'))+list((root/'examples').glob('*.py'))
    for p in py_files:
        try:ast.parse(p.read_text(),filename=str(p))
        except SyntaxError as exc:failures.append(f'Python syntax {p}: {exc}')
    counts.update(schemas=len(schemas),schema_fixture_cases=len(cases),portable_semantic_cases=semantic_cases,source_files=len(lock['files']),tables=len(tables),fields=sum(len(t['fields']) for t in tables.values()),routes=len(routes),project_skills=len(skill_files),tickets=len(tickets),relative_links=link_count,python_files_parsed=len(py_files))
    report={'scope':'offline handoff consistency only','passed':not failures,'counts':counts,'failures':failures,'not_executed':['canonical SDK fixture suite against checkout','Git source/blob/range verification','live Main Sequence/SQL tests','frontend browser/build tests','deployment']}
    if args.report:args.report.parent.mkdir(parents=True,exist_ok=True);args.report.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2));return 0 if not failures else 1

if __name__=='__main__':raise SystemExit(main())
