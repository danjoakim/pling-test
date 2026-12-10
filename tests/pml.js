// Personlig melding i kompislisten (1. des 2026, forslag A): på telefon egen linje under navnet (opptil to linjer), på PC som før «navn – melding».
const {chromium}=require("playwright");const http=require("http"),fs=require("fs"),assert=require("assert");
const DIR=require("path").resolve(__dirname,"..")+"/",MOCK=fs.readFileSync(__dirname+"/mock.js","utf8");
const srv=http.createServer((q,r)=>{const f=q.url.startsWith("/lib/")?DIR+q.url.slice(1):DIR+"index.html";r.setHeader("content-type",f.endsWith(".js")?"application/javascript":"text/html; charset=utf-8");r.end(fs.readFileSync(f))}).listen(8833);
const PM="forgive and forget? i like to hate and remember, så pass opp for hva du sier til meg i kveld";
(async()=>{const br=await chromium.launch();
 const ctx=await br.newContext({viewport:{width:1000,height:760},hasTouch:true,colorScheme:"dark"});
 await ctx.route("**/lib/supabase.js",r=>r.fulfill({contentType:"application/javascript",body:MOCK}));
 const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));await p.goto("http://localhost:8833/");return p};
 const A=await mk(),B=await mk();
 const signup=async(p,em,name)=>{await p.click("text=Ny konto");await p.fill("#em",em);await p.fill("#pw","hemmelig1");await p.click("#go");await p.fill("#nm",name);await p.click("#mk");await p.waitForSelector("#unok:not([disabled])");await p.click("#unok");await p.waitForSelector("#skip");await p.click("#skip")};
 await signup(A,"alice@x.test","Alice");await signup(B,"bob@x.test","Bob");
 await A.click("#addf");await A.fill("#fe","bob@x.test");await A.click("#fadd");await A.waitForSelector("text=Venter på svar");
 await B.evaluate(()=>refresh());await B.waitForSelector("#reqs:not([hidden]) button");await B.click("#reqs button:has-text('Godta')");await B.waitForSelector(".conv[data-id]");
 await A.evaluate(p=>{const d=JSON.parse(localStorage.getItem("mockdb"));d.profiles.find(x=>x.name==="Alice").pm=p;localStorage.setItem("mockdb",JSON.stringify(d))},PM);
 const info=()=>B.evaluate(()=>{const c=document.querySelector("#friends .conv"),l=c.querySelector(".pml"),n=c.querySelector(".npm");return{pml:getComputedStyle(l).display,npm:getComputedStyle(n).display,txt:l.textContent,lines:Math.round(l.getBoundingClientRect().height/parseFloat(getComputedStyle(l).lineHeight)),below:l.getBoundingClientRect().top>=c.querySelector(".nl").getBoundingClientRect().bottom-1}});
 // PC
 await B.evaluate(()=>refresh());await B.waitForTimeout(500);
 let i=await info();assert.strictEqual(i.pml,"none","PC: egen linje skjult");assert.notStrictEqual(i.npm,"none","PC: navn – melding som før");
 // telefon
 await B.setViewportSize({width:390,height:780});await B.evaluate(()=>refresh());await B.waitForTimeout(500);
 const shut=await B.$(".grph.shut");if(shut){await shut.click();await B.waitForTimeout(300)}
 i=await info();assert.notStrictEqual(i.pml,"none","telefon: egen linje");assert.strictEqual(i.npm,"none","telefon: ingen innebygd melding");
 assert.strictEqual(i.txt,"«"+PM+"»");assert.ok(i.below,"meldingen står under navnet");assert.ok(i.lines<=2,"høyst to linjer: "+i.lines);
 console.log("1 telefon: melding på egen linje, høyst to linjer; PC som før",JSON.stringify(i));
 // uten melding: ingen tom linje
 await A.evaluate(()=>{const d=JSON.parse(localStorage.getItem("mockdb"));d.profiles.find(x=>x.name==="Alice").pm="";localStorage.setItem("mockdb",JSON.stringify(d))});
 await B.evaluate(()=>refresh());await B.waitForTimeout(500);
 assert.strictEqual(await B.evaluate(()=>document.querySelectorAll("#friends .conv .pml").length),0,"uten melding: ingen linje");
 console.log("2 uten melding: ingen tom linje");
 assert.deepStrictEqual([A.errs,B.errs],[[],[]]);
 await br.close();srv.close();console.log("FEIL: ingen");
})().catch(e=>{console.log("TESTFEIL",e.message);process.exit(1)});
