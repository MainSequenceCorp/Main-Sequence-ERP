import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
const check=process.argv.includes('--check');
for(const module of ['crm','base','catalog','sales','finance','projects','people','collaboration','marketing','inventory','purchasing','manufacturing','commerce','reporting']) {
  const result=spawnSync(process.execPath,[`scripts/erp/${module}/docs/sync-docs-navigation.mjs`,...(check?['--check']:[])],{stdio:'inherit'});
  if(result.status!==0)process.exit(result.status??1);
}
const {default:sidebars}=await import(pathToFileURL(resolve('documentation/erp/sidebars.mjs')));
const docsRoot=resolve('docs');
const files=directory=>readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
  const path=resolve(directory,entry.name);
  return entry.isDirectory()?files(path):/\.mdx?$/.test(entry.name)&&entry.name!=='SUMMARY.md'?[path]:[];
});
const authored=files(docsRoot);
const ids=new Set(authored.map(path=>relative(docsRoot,path).replace(/\.mdx?$/,'')));
const used=new Set(),routes=new Set();
const summary=['# Documentation',''];
function visit(item,depth=0) {
  const id=item.type==='doc'?item.id:item.link?.type==='doc'?item.link.id:null;
  if(id) {
    if(!ids.has(id)||used.has(id))throw new Error(`Missing or duplicated ERP guide: ${id}`);
    used.add(id);
  }
  summary.push(`${'  '.repeat(depth)}- ${id?`[${item.label}](${id}.md)`:item.label}`);
  for(const child of item.items??[])visit(child,depth+1);
}
for(const item of sidebars.userGuideSidebar)visit(item);
for(const id of ids)if(!used.has(id))throw new Error(`Guide absent from ERP navigation: ${id}`);
for(const path of authored) {
  const source=readFileSync(path,'utf8');
  const front=source.match(/^---\n([\s\S]*?)\n---/);
  const slug=front?.[1].match(/^slug:\s*(\S+)\s*$/m)?.[1];
  if(!slug||!slug.startsWith('/')||routes.has(slug))throw new Error(`Missing or duplicate public guide URL: ${path}`);
  routes.add(slug);
}
const home=readFileSync(resolve(docsRoot,'index.md'),'utf8');
for(const required of ['title: Help','audience: end-user','pageType: home','# Help','## Find a feature']) {
  if(!home.includes(required))throw new Error(`ERP help landing requires ${required}`);
}
if(home.includes('```'))throw new Error('The ERP help landing must remain end-user documentation');
const output=summary.join('\n')+'\n',target=resolve(docsRoot,'SUMMARY.md');
if(check) {
  if(!existsSync(target)||readFileSync(target,'utf8')!==output)throw new Error('Run npm run docs:sync to refresh the shared guide summary');
} else writeFileSync(target,output);
console.log(`ERP documentation: General then Modules; ${used.size} pages, unique preserved public URLs, complete sidebar coverage.`);
