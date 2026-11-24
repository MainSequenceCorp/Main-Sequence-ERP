// Compose the generated, module-owned trees using the shared ERP navigation order.
// Change module pages through their manifests; change group order in navigation.json.
import {readFileSync} from "node:fs";
import crm from "../crm/sidebars.mjs";
import base from "../base/sidebars.mjs";
import catalog from "../catalog/sidebars.mjs";
import sales from "../sales/sidebars.mjs";
import finance from "../finance/sidebars.mjs";
import projects from "../projects/sidebars.mjs";
import people from "../people/sidebars.mjs";
import collaboration from "../collaboration/sidebars.mjs";
import inventory from '../inventory/sidebars.mjs';
import marketing from "../marketing/sidebars.mjs";
const projection=JSON.parse(readFileSync(new URL("./navigation.json",import.meta.url),"utf8"));
import purchasing from '../purchasing/sidebars.mjs';
import manufacturing from '../manufacturing/sidebars.mjs';
import commerce from '../commerce/sidebars.mjs';
import reporting from "../reporting/sidebars.mjs";
const sources={reporting,commerce,manufacturing,crm,base,catalog,sales,finance,projects,people,collaboration,marketing,inventory,purchasing};
const prefix=(item,source)=>({
  ...item,
  ...(item.type==="doc"?{id:`${source}/${item.id}`}:{ }),
  ...(item.link?.type==="doc"?{link:{...item.link,id:`${source}/${item.link.id}`}}:{ }),
  ...(item.items?{items:item.items.map(child=>prefix(child,source))}:{ }),
});
const modules=projection.modules.items.map(module=>{
  const nodes=sources[module.source]?.userGuideSidebar;
  if(!nodes)throw new Error(`Unknown guide source: ${module.source}`);
  const available=nodes.filter(item=>item.id!=="index");
  const pages=module.pages==="all"?available:module.pages.map(id=>{
    const page=available.find(item=>(item.id??item.link?.id)===`${id}/index`);
    if(!page)throw new Error(`Missing ${module.source} guide: ${id}`);
    return page;
  });
  return {type:"category",label:module.label,collapsed:true,
    ...(module.overview?{link:{type:"doc",id:`${module.source}/index`}}:{}),
    items:pages.map(page=>prefix(page,module.source))};
});
export default {userGuideSidebar:[
  {type:"category",label:projection.general.label,collapsible:false,items:[
    {type:"doc",id:"index",label:projection.general.overviewLabel},
    {type:"doc",id:"relationship-map/index",label:"ERP relationship map"},
  ]},
  {type:"category",label:projection.modules.label,collapsible:false,items:modules},
]};
