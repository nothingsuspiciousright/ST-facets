export function key(avatar){return "avatar:"+avatar}

export function listFor(store,avatar){const v=store?.personas?.[key(avatar)];return Array.isArray(v)?v:[]}

export function selectedId(metadata,avatar){const v=metadata?.solaFacets?.[key(avatar)];return typeof v==="string"?v:""}

export function resolve(store,metadata,avatar,base){const id=selectedId(metadata,avatar);const facet=listFor(store,avatar).find(f=>f.id===id);return {description:facet?facet.description:String(base??""),facet:facet??null,missing:!!id&&!facet}}

export function validateImport(data){if(!data||data.format!=="sola-facets"||data.version!==1||!data.personas||typeof data.personas!=="object"||Array.isArray(data.personas))throw Error("Invalid Facets backup");const result={};for(const [k,rows] of Object.entries(data.personas)){if(!k.startsWith("avatar:")||k.length<8||!Array.isArray(rows))throw Error("Invalid persona entry");const ids=new Set();result[k]=rows.map(f=>{if(!f||typeof f.id!=="string"||!f.id||ids.has(f.id)||typeof f.name!=="string"||!f.name.trim()||typeof f.description!=="string")throw Error("Invalid or duplicate variation");ids.add(f.id);return {id:f.id,name:f.name,description:f.description}})}return result}

export function mergeLibrary(existing,incoming){let added=0,skipped=0;const out={...existing};for(const [k,rows] of Object.entries(incoming)){const current=Array.isArray(out[k])?[...out[k]]:[];const ids=new Set(current.map(f=>f.id));for(const f of rows){if(ids.has(f.id)){skipped++;continue}current.push(f);ids.add(f.id);added++}out[k]=current}return {personas:out,added,skipped}}
