// Tastaturet i iPhone-appen (27. des): tillegget sier fra om tastaturets høyde i det det begynner å komme, og siden flytter skrivefeltet selv, uten å vente til tastaturet er ferdig.
// Testen later som den er appen (falsk Capacitor med Keyboard-tillegg) og sender de samme beskjedene som iPhone.
const {chromium}=require("playwright");
const http=require("http"),fs=require("fs"),assert=require("assert");
const DIR=require("path").resolve(__dirname,"..")+"/",MOCK=fs.readFileSync(__dirname+"/mock.js","utf8");
const srv=http.createServer((q,r)=>{const f=q.url.startsWith("/lib/")?DIR+q.url.slice(1):DIR+"index.html";r.setHeader("content-type",f.endsWith(".js")?"application/javascript":"text/html; charset=utf-8");r.end(fs.readFileSync(f))}).listen(8840);
(async()=>{
 const br=await chromium.launch();
 for(const scheme of ["light","dark"]){
  const ctx=await br.newContext({viewport:{width:1000,height:760},colorScheme:scheme});
  await ctx.route("**/lib/supabase.js",r=>r.fulfill({contentType:"application/javascript",body:MOCK}));
  await ctx.addInitScript(()=>{window.__kbCalls=[];window.__kbl={};
   window.Capacitor={isNativePlatform:()=>true,Plugins:{Keyboard:{setAccessoryBarVisible:async o=>{window.__kbCalls.push(o)},addListener:(n,f)=>{window.__kbl[n]=f;return Promise.resolve({remove(){}})}}}}});
  const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));await p.goto("http://localhost:8840/");return p};
  const A=await mk(),B=await mk();
  const signup=async(p,em,name)=>{await p.click("text=Ny konto");await p.fill("#em",em);await p.fill("#pw","hemmelig1");await p.click("#go");await p.fill("#nm",name);await p.click("#mk");await p.waitForSelector("#unok:not([disabled])");await p.click("#unok:not([disabled])");await p.click("#skip");await p.waitForSelector("#men")};
  await signup(A,"alice@x.test","Alice");await signup(B,"bob@x.test","Bob");
  await A.click("#addf");await A.fill("#fe","bob@x.test");await A.click("#fadd");await A.waitForSelector("text=Venter på svar");
  await B.evaluate(()=>refresh());await B.waitForSelector("#reqs:not([hidden]) button");
  await B.click("#reqs button:has-text('Godta')");await B.waitForSelector(".conv[data-id]");
  await A.evaluate(()=>refresh());await A.waitForSelector(".conv[data-id]");
  await A.click(".conv[data-id]");await A.waitForSelector("#tx:visible");
  for(let i=1;i<=14;i++){await A.fill("#tx","Melding nummer "+i);await A.click("#sd");await A.waitForTimeout(60)}
  await B.evaluate(()=>refresh());await B.click(".conv[data-id]");await B.waitForSelector("#tx:visible");
  await B.setViewportSize({width:390,height:780});await B.waitForTimeout(500);
  assert.deepStrictEqual(await B.evaluate(()=>window.__kbCalls),[{isVisible:false}],scheme+": grå linje skjules");
  const bottom=()=>B.evaluate(()=>Math.round(document.querySelector("#bar").getBoundingClientRect().bottom));
  const pinned=()=>B.evaluate(()=>{const l=document.querySelector("#log");return l.scrollHeight-l.scrollTop-l.clientHeight<4});
  await B.evaluate(()=>{const l=document.querySelector("#log");l.scrollTop=l.scrollHeight});
  const b0=await bottom();assert.ok(b0>=775,scheme+": uten tastatur ligger feltet nederst: "+b0);
  // iPhone sier fra i det tastaturet begynner å komme
  await B.evaluate(()=>window.__kbl.keyboardWillShow({keyboardHeight:336}));
  await B.waitForTimeout(450);
  const b1=await bottom();assert.ok(Math.abs(b1-(780-336))<=2,scheme+": feltet ligger rett over tastaturet: "+b1);
  assert.ok(await pinned(),scheme+": samtalen blir stående nederst");
  await B.screenshot({path:`/tmp/kbtest_${scheme}.png`});
  await B.evaluate(()=>window.__kbl.keyboardWillHide());
  await B.waitForTimeout(450);
  const b2=await bottom();assert.ok(b2>=775,scheme+": feltet er nederst igjen: "+b2);
  assert.ok(await pinned(),scheme+": samtalen er nederst også etter at tastaturet lukkes");
  assert.deepStrictEqual([A.errs,B.errs],[[],[]],scheme+": ingen feil");
  console.log(scheme+": feltet følger tastaturet ("+b1+" px), samtalen nederst");
  await ctx.close();
 }
 await br.close();srv.close();console.log("FEIL: ingen");
})().catch(e=>{console.error("TESTFEIL",e.message);process.exit(1)});
