// Render the built next.html with a mock nt host; check the new plaque structure appears.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const html = readFileSync(join(ROOT, "dist/plugin/next.html"), "utf8");
const mock = `<script>
window.__store = { config: { showPanel:true, linkTasks:false, style:"neutral", linkMode:"off" } };
function JD(v){return JSON.parse(JSON.stringify(v===undefined?null:v));}
const nt = {
  context:{ language:"zh", place:"panel", id:"today", user:"t", theme:{base:"plain",controls:"plain",motion:"plain",dark:false}, layout:"wide",
    can:{notify:true,notifyActions:true,notifyWindow:false,paste:false,share:false,vibrate:false,keepAwake:false,location:false} },
  on(){return ()=>{};},
  async data(){return {tasks:[],dependencies:[],folders:[],completions:[],shares:[],people:[],attachments:[]};},
  storage:{ async get(k){return JD(window.__store[k]);}, async set(){}, async remove(){}, async keys(){return [];} },
  marks:{async set(){},async list(){return [];}}, badges:{async set(){},async list(){return [];}},
  notify:{async schedule(){},async cancel(){},async list(){return [];}},
  ui:{async toast(){},async confirm(){return true;},async pickTask(){return null;},async pickDate(){return null;},async pickTime(){return "20:00";},async pickFolder(){return null;},async choose(){return null;},async openUrl(){},async close(){},async dialog(){return null;},async open(){},async onBack(){return ()=>{};}},
  ai:{async available(){return null;},async complete(){return {text:""};}},
  device:{async location(){return {latitude:0,longitude:0};},async copy(){},async paste(){return null;},async share(){},async vibrate(){},async keepAwake(){}},
  dates:{async next(){return null;},async times(){return [];},async day(){return {};}},
  format:{async date(){return "";},async due(){return "";},async markdown(t){return t;}},
  actions:{handle(){}},async history(){return [];},async backup(){return {name:"b",file:new Blob()};},
  plugins:{async keys(){return [];},async get(){return undefined;}}
};
window.nt = nt;
</script>`;
const page = html.replace('<script type="module">', `${mock}<script type="module">`);
const path = join(ROOT, "test/_panel_smoke.html");
writeFileSync(path, page, "utf8");
const dom = execFileSync(EDGE, ["--headless","--disable-gpu","--no-sandbox","--virtual-time-budget=2500","--dump-dom",`file:///${path.replace(/\\/g,"/")}`], {encoding:"utf8", maxBuffer:2e7});

const checks = [
  ["卡片渲染", /class="fortune tier-[a-z]+"/.test(dom)],
  ["签筒图标", /class="sigil"/.test(dom) && /<svg/.test(dom)],
  ["等级徽章", /class="badge"/.test(dom)],
  ["宜标签", /class="key"/.test(dom)],
  ["今日文字", dom.includes("今日")],
];
let fail = false;
for (const [name, ok] of checks) { console.log(`${ok?"PASS":"FAIL"} ${name}`); if (!ok) fail = true; }
if (fail) process.exitCode = 1;
