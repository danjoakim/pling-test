// Instagram links get a plain card made in the app ("Instagram-innlegg" etc., no picture), and the preview function is not asked at all.
// Other links still use the function. Texts around the link and "link preview off" behave as before. Uses the fake Supabase.
const {chromium}=require("playwright");
const http=require("http"),fs=require("fs"),assert=require("assert");
const DIR=require("path").resolve(__dirname,"..")+"/",MOCK=fs.readFileSync(__dirname+"/mock.js","utf8");
const srv=http.createServer((q,r)=>{const f=q.url.startsWith("/lib/")?DIR+q.url.slice(1):DIR+"index.html";r.setHeader("content-type",f.endsWith(".js")?"application/javascript":"text/html; charset=utf-8");r.end(fs.readFileSync(f))}).listen(8795);
(async()=>{
 const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:1000,height:760}});
 await ctx.route("**/lib/supabase.js",r=>r.fulfill({contentType:"application/javascript",body:MOCK}));
 const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));p.on("console",m=>{if(m.type()==="error")p.errs.push(m.text())});await p.goto("http://localhost:8795/");return p};
 const A=await mk(),B=await mk();
 const signup=async(p,em,name)=>{await p.click("text=Ny konto");await p.fill("#em",em);await p.fill("#pw","hemmelig1");await p.click("#go");await p.fill("#nm",name);await p.click("#mk");await p.waitForSelector("#unok:not([disabled])");await p.click("#unok");await p.waitForSelector("#skip");await p.click("#skip");await p.waitForSelector("#men")};
 await signup(A,"alice@x.test","Alice");await signup(B,"bob@x.test","Bob");
 await A.click("#addf");await A.fill("#fe","bob@x.test");await A.click("#fadd");await A.waitForSelector("text=Venter på svar");
 await B.evaluate(()=>refresh());await B.waitForSelector("#reqs:not([hidden]) button");await B.click("#reqs button:has-text('Godta')");await B.waitForSelector(".conv[data-id]");
 await A.evaluate(()=>refresh());await A.waitForSelector(".conv[data-id]");
 await A.click(".conv[data-id]");await A.waitForSelector("#tx:visible");await B.click(".conv[data-id]");await B.waitForSelector("#tx:visible");
 const send=async(t)=>{await A.fill("#tx",t);await A.click("#sd");await A.waitForFunction(()=>!document.querySelector("#sd").disabled,null,{timeout:15000});await A.waitForTimeout(500)};
 const card=p=>p.evaluate(()=>{const c=[...document.querySelectorAll("#log a.lkc")].pop();return c?{title:c.querySelector(".lkt").textContent,desc:(c.querySelector(".lkd")||{}).textContent||"",img:!!c.querySelector("img.lki"),href:c.getAttribute("href")}:null});
 const cases=[["https://www.instagram.com/p/ABC123/","Instagram-innlegg"],["https://www.instagram.com/reel/XYZ/?igsh=1","Instagram-reel"],["https://instagram.com/stories/dan/123/","Instagram-story"],["https://www.instagram.com/danjoakim/","Instagram-profil"],["https://www.instagram.com/share/abc","Instagram"]];
 for(const [u,ti] of cases){const n0=await A.evaluate(()=>window.__lpCalls||0);await send(u);
  const c=await card(A);assert(c,"kort for "+u);assert.strictEqual(c.title,ti,u);assert.strictEqual(c.desc,"Trykk for å åpne i Instagram.");assert.strictEqual(c.img,false);assert.strictEqual(c.href,u);
  assert.strictEqual(await A.evaluate(()=>window.__lpCalls||0),n0,"serveren ble ikke spurt for "+u)}
 await B.evaluate(()=>refresh());await B.waitForFunction(()=>document.querySelectorAll("#log a.lkc").length>=5,null,{timeout:8000});
 assert.strictEqual((await card(B)).title,"Instagram");
 // other link: the function is still used
 const n1=await A.evaluate(()=>window.__lpCalls||0);await send("https://example.com/artikkel");
 assert.strictEqual(await A.evaluate(()=>window.__lpCalls||0),n1+1);assert.strictEqual((await card(A)).title,"Viktig sak i Bergen");
 // lookalike address is not Instagram
 const n2=await A.evaluate(()=>window.__lpCalls||0);await send("https://notinstagram.com/p/1/");assert.strictEqual(await A.evaluate(()=>window.__lpCalls||0),n2+1);
 // preview switched off: no card
 await A.evaluate(()=>localStorage.setItem("pling_lp","0"));const nc=await A.evaluate(()=>document.querySelectorAll("#log a.lkc").length);await send("https://www.instagram.com/p/OFF/");
 assert.strictEqual(await A.evaluate(()=>document.querySelectorAll("#log a.lkc").length),nc);
 assert.deepStrictEqual(A.errs.filter(e=>!/Failed to load resource/.test(e)),[],"feil "+A.errs);
 console.log("ok   igcard");await br.close();srv.close();
})().catch(e=>{console.log("FEIL:",e.message);process.exit(1)});
