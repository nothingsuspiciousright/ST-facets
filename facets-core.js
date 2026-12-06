export function key(avatar){return "avatar:"+avatar}

export function listFor(store,avatar){const v=store?.personas?.[key(avatar)];return Array.isArray(v)?v:[]}

export function selectedId(metadata,avatar){const v=metadata?.solaFacets?.[key(avatar)];return typeof v==="string"?v:""}

export function resolve(store,metadata,avatar,base){const id=selectedId(metadata,avatar);const facet=listFor(store,avatar).find(f=>f.id===id);return {description:facet?facet.description:String(base??""),facet:facet??null,missing:!!id&&!facet}}

export function validateImport(data){if(!data||data.format!=="sola-facets"||![1,2].includes(data.version)||!data.personas||typeof data.personas!=="object"||Array.isArray(data.personas))throw Error("Invalid Facets backup");const result={};for(const [k,rows] of Object.entries(data.personas)){if(!k.startsWith("avatar:")||k.length<8||!Array.isArray(rows))throw Error("Invalid persona entry");const ids=new Set();result[k]=rows.map(f=>{if(!f||typeof f.id!=="string"||!f.id||ids.has(f.id)||typeof f.name!=="string"||!f.name.trim()||typeof f.description!=="string")throw Error("Invalid or duplicate variation");ids.add(f.id);if(f.personaName!==undefined&&typeof f.personaName!=="string")throw Error("Invalid persona name override");return {id:f.id,name:f.name,description:f.description,personaName:normalizeName(f.personaName)}})}return result}

export function mergeLibrary(existing,incoming){let added=0,skipped=0;const out={...existing};for(const [k,rows] of Object.entries(incoming)){const current=Array.isArray(out[k])?[...out[k]]:[];const ids=new Set(current.map(f=>f.id));for(const f of rows){if(ids.has(f.id)){skipped++;continue}current.push(f);ids.add(f.id);added++}out[k]=current}return {personas:out,added,skipped}}

export function normalizeName(value){return typeof value==="string"?value.replace(/[\r\n\t]+/g," ").trim():""}

export function resolveName(facet,base){return normalizeName(facet?.personaName)||String(base??"")}

export function nameTransition({facet,base,avatar,current,previous,knownAliases=[]}){
    const override=normalizeName(facet?.personaName);
    if(override&&base)return {next:override,owner:{avatar,base,alias:override}};
    if(facet&&base)return {next:base,owner:null};
    if(previous&&current===previous.alias)return {next:base||previous.base,owner:null};
    if(base&&current!==base&&knownAliases.includes(current))return {next:base,owner:null};
    return {next:current,owner:null};
}
