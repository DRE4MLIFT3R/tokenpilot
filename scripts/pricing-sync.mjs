import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { pathToFileURL } from "node:url";

const url = "https://models.dev/api.json";
const aliases = {
  "together-kimi-k3.1-pro": "moonshotai/Kimi-K3.1-Pro",
  "together-glm-5.3": "zai-org/GLM-5.3",
  "together-minimax-m3.1-flash": "MiniMaxAI/MiniMax-M3.1-Flash"
};

export function validateFeed(feed, models, previous = {}) {
  const rates = {}, rejected = [], changes = [], pinned = [];
  let matched = 0, fresh = 0;
  for (const model of models) {
    const {id, provider} = model;
    const key = provider === "together" ? "togetherai" : provider;
    const remote = feed?.[key]?.models?.[aliases[id] ?? id];
    if (remote) matched++;
    if (provider === "deepseek") {
      pinned.push(id);
      continue;
    }
    const c = remote?.cost;
    const next = {inputPrice:c?.input, outputPrice:c?.output,
      cacheReadPrice:c?.cache_read, cacheWritePrice:c?.cache_write};
    const fields = Object.keys(next).filter(k => model[k] !== undefined);
    const old = previous[id] ?? model;
    const valid = remote && remote.status !== "deprecated" &&
      next.cacheReadPrice <= next.inputPrice &&
      fields.every(k => Number.isFinite(next[k]) && next[k] > 0 &&
        next[k] >= old[k]*0.5 && next[k] <= old[k]*2) &&
      (model.cacheWritePrice !== undefined || c.cache_write == null || c.cache_write === 0);
    if (!valid) {
      rejected.push(id);
      if (previous[id]) rates[id] = previous[id];
      continue;
    }
    fresh++;
    rates[id] = {...Object.fromEntries(fields.map(k=>[k,next[k]])),
      syncedAt:new Date().toISOString()};
    for (const k of fields) if (next[k] !== old[k]) {
      changes.push({id,field:k,from:old[k],to:next[k]});
    }
  }
  return {rates, matched, fresh, pinned, rejected, changes};
}

async function main(){
  const dry = process.argv.includes("--dry-run");
  const source = await readFile("src/data/models.ts","utf8");
  // The supplied catalog only imports types. No TypeScript runtime needed.
  const js = stripTypeScriptTypes(source);
  const {MODELS} = await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
  const file = process.argv.find(a=>a.startsWith("--fixture="));
  if(file && !dry) throw Error("Fixtures require --dry-run");
  const feed = file ? JSON.parse(await readFile(file.slice(10),"utf8")) :
    await fetch(url,{signal:AbortSignal.timeout(30000)}).then(r=>{
      if(!r.ok) throw Error("Models.dev HTTP "+r.status);
      return r.json();
    });
  let previous = {};
  const base = process.env.SUPABASE_URL?.replace(/\/$/,"");
  const key = process.env.SUPABASE_SECRET_KEY;
  const table = base+"/rest/v1/tokenpilot_price_snapshots";
  async function db(path, body){
    const response=await fetch(table+path,{
      method:body?"POST":"GET", redirect:"error",
      signal:AbortSignal.timeout(15000),
      headers:{apikey:key,"Content-Type":"application/json",Prefer:"return=minimal"},
      body:body?JSON.stringify(body):undefined
    });
    if(!response.ok) throw Error("Supabase HTTP "+response.status+" - check SQL, URL and secret key");
    if(!body) return response.json();
  }
  if(!dry){
    if(!key?.startsWith("sb_secret_") || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base??""))
      throw Error("Set hosted SUPABASE_URL and sb_secret_ SUPABASE_SECRET_KEY");
    previous=(await db("?select=rates&order=id.desc&limit=1"))[0]?.rates ?? {};
  }
  const {rates,...summary}=validateFeed(feed,MODELS,previous);
  console.log(JSON.stringify(summary,null,2));
  if(!summary.fresh) throw Error("No valid prices. Kept previous snapshot.");
  if(!dry) {
    await db("",{rates});
    console.log("Snapshot saved");
    if(summary.rejected.length) throw Error("Partial sync. Review rejected IDs above. Prior prices retained.");
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
