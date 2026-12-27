// Videoklipp (27. des): A velger et klipp med «Send en video». Klippet krypteres (filen i lageret er ikke en video), B får det og det hentes av seg selv
// når det er lite; et stort klipp venter på trykk. «Lagre» finnes i hold-inne-menyen. For stort og feil filtype gir beskjed, og ingenting sendes.
// Bruker den falske Supabase i mock.js og et lite webm-klipp (tests/fixtures/clip.webm).
const {chromium}=require("playwright");
const http=require("http"),fs=require("fs"),os=require("os"),assert=require("assert"),path=require("path");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"prek-video-")),bigFile=path.join(tmp,"stor.webm");fs.writeFileSync(bigFile,Buffer.alloc(0));fs.truncateSync(bigFile,51*1024*1024);
const DIR=path.resolve(__dirname,"..")+"/",MOCK=fs.readFileSync(__dirname+"/mock.js","utf8");
const CLIP=fs.readFileSync(__dirname+"/fixtures/clip.webm");
const srv=http.createServer((q,r)=>{const f=q.url.startsWith("/lib/")?DIR+q.url.slice(1):DIR+"index.html";r.setHeader("content-type",f.endsWith(".js")?"application/javascript":"text/html; charset=utf-8");r.end(fs.readFileSync(f))}).listen(8793);
(async()=>{
 const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:1000,height:760}});
 await ctx.route("**/lib/supabase.js",r=>r.fulfill({contentType:"application/javascript",body:MOCK}));
 const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));p.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))p.errs.push(m.text())});await p.goto("http://localhost:8793/");return p};
 const A=await mk(),B=await mk();
 const signup=async(p,em,name)=>{await p.click("text=Ny konto");await p.fill("#em",em);await p.fill("#pw","hemmelig1");await p.click("#go");await p.fill("#nm",name);await p.click("#mk");await p.waitForSelector("#unok:not([disabled])");await p.click("#unok");await p.waitForSelector("#skip");await p.click("#skip");await p.waitForSelector("#men")};
 await signup(A,"alice@x.test","Alice");await signup(B,"bob@x.test","Bob");
 await A.click("#addf");await A.fill("#fe","bob@x.test");await A.click("#fadd");await A.waitForSelector("text=Venter på svar");
 await B.evaluate(()=>refresh());await B.waitForSelector("#reqs:not([hidden]) button");
 await B.click("#reqs button:has-text('Godta')");await B.waitForSelector(".conv[data-id]");
 await A.evaluate(()=>refresh());await A.waitForSelector(".conv[data-id]");
 await A.click(".conv[data-id]");await A.waitForSelector("#tx:visible");
 await B.click(".conv[data-id]");await B.waitForSelector("#tx:visible");
 const toasts=p=>p.evaluate(()=>[...document.querySelectorAll(".toast,#toast")].map(x=>x.textContent).join("|"));

 // 1. feil filtype og for stort: ingenting sendes
 await A.setInputFiles("#vf",{name:"a.txt",mimeType:"text/plain",buffer:Buffer.from("hei")});
 await A.waitForTimeout(300);assert.strictEqual(await A.locator(".vid-box").count(),0,"tekstfil sendes ikke");
 const files0=await A.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem("mockfiles")||"{}")).length);
 await A.setInputFiles("#vf",bigFile);
 await A.waitForTimeout(500);assert.strictEqual(await A.locator(".vid-box").count(),0,"for stort klipp sendes ikke");
 assert.ok(/for stort/.test(await A.evaluate(()=>document.body.innerText)),"beskjed om at klippet er for stort");
 assert.strictEqual(await A.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem("mockfiles")||"{}")).length),files0,"ingenting lastet opp");
 console.log("1 feil filtype og for stort avvist");

 // 2. A sender et lite klipp; A ser det med avspillingsknapp og lengde/størrelse
 await A.setInputFiles("#vf",{name:"klipp.webm",mimeType:"video/webm",buffer:CLIP});
 await A.waitForSelector(".vid-box",{timeout:8000});
 await A.waitForFunction(()=>!document.querySelector(".vid-box.busy")&&document.querySelectorAll("#log .m:not(.pending) .vid-box").length===1,null,{timeout:8000});
 const lab=await A.textContent(".vid-lab");assert.ok(/^0:0[1-2]$/.test(lab),"etikett: "+lab);
 assert.ok(await A.locator(".vid-btn svg:not(.vring)").count()>0,"avspillingsknapp");
 const ar=await A.evaluate(()=>document.querySelector(".vid-box").style.aspectRatio);assert.strictEqual(ar.replace(/\s/g,""),"160/120");
 console.log("2 A ser klippet:",lab);

 // 3. filen i lageret er kryptert
 const files=await A.evaluate(()=>JSON.parse(localStorage.getItem("mockfiles")||"{}"));const ps=Object.keys(files);
 assert.strictEqual(ps.length,files0+1);const raw=Buffer.from(files[ps[ps.length-1]].data,"base64");
 assert.ok(raw.length>CLIP.length&&raw.length<CLIP.length+64,"IV + tag kommer i tillegg");
 assert.ok(!(raw[0]===0x1a&&raw[1]===0x45&&raw[2]===0xdf&&raw[3]===0xa3)&&raw.indexOf("webm")<0,"lagret fil skal ikke se ut som video");
 console.log("3 lagret fil er kryptert:",raw.length,"byte");

 // 4. B: klippet hentes av seg selv (lite), forhåndsvisning finnes, trykk åpner avspilleren
 await B.evaluate(()=>refresh());await B.waitForSelector(".vid-box",{timeout:8000});
 await B.waitForSelector(".vid-box video",{timeout:8000});
 await B.click(".vid-btn");
 await B.waitForSelector(".vid-box.playing",{timeout:8000});
 const ok=await B.evaluate(()=>new Promise(r=>{const v=document.querySelector(".vid-box video");const f=()=>r([v.videoWidth,v.videoHeight,v.duration>0,v.paused,!document.querySelector("#lb video")&&document.querySelector("#lb").hidden]);v.readyState>=1?f():v.onloadedmetadata=f}));
 assert.deepStrictEqual(ok.slice(0,3),[160,120,true],"B kan spille klippet");
 assert.ok(ok[4],"ingen egen fullskjerm åpnes");
 await B.waitForFunction(()=>!document.querySelector(".vid-box video").paused,null,{timeout:8000});
 await B.click(".vid-box video",{force:true});
 await B.waitForFunction(()=>document.querySelector(".vid-box video").paused&&!document.querySelector(".vid-box.playing"),null,{timeout:5000});
 assert.ok(await B.evaluate(()=>getComputedStyle(document.querySelector(".vid-btn")).display!=="none"),"play-knappen er tilbake etter pause");
 console.log("4 B henter og spiller klippet");

 // 5. hold-inne-menyen (☺) har Lagre for video; første trykk viser teksten, ikke noe delingsark
 await B.hover("#log .m .vid-box");await B.click("#log .m:has(.vid-box) .rxb");await B.waitForSelector(".rxp");
 const acts=await B.$$eval(".rxp .rxa button",b=>b.map(x=>x.textContent));
 assert.ok(acts.includes("Lagre")&&acts.includes("Svar")&&acts.includes("Rapporter")&&!acts.includes("Kopier"),"menyen: "+acts);
 await B.evaluate(()=>{window.__shared=0;navigator.canShare=()=>true;navigator.share=async()=>{window.__shared++}});
 await B.click(".rxp .rxa button:has-text('Lagre')");await B.waitForTimeout(300);
 assert.strictEqual(await B.evaluate(()=>window.__shared),0,"første trykk: bare teksten");
 assert.ok(/ikke beskyttet/.test(await B.evaluate(()=>document.body.innerText)),"teksten om at kopien ikke er beskyttet");
 await B.click("#log .m:has(.vid-box) .rxb");await B.waitForSelector(".rxp");await B.click(".rxp .rxa button:has-text('Lagre')");
 await B.waitForFunction(()=>window.__shared===1,null,{timeout:4000});
 console.log("5 Lagre: tekst først, så delingsark");

 // 6. svar på klippet viser «Video»; lista viser «🎬 Video»
 await B.click("#log .m:has(.vid-box) .rxb");await B.click(".rxp .rxa button:has-text('Svar')");
 assert.ok(/Video/.test(await B.textContent("#rps")),"svar-stripen sier Video");
 await B.fill("#tx","fint!");await B.click("#sd");await B.waitForSelector(".qt .qtt:has-text('Video')");
 await B.keyboard.press("Escape");
 await A.evaluate(()=>refresh());
 console.log("6 svar på video");

 // 7. klipp over grensen for automatisk henting venter på trykk (grensen settes ned i B; den falske lagringen rommer ikke 10 MB), så henter og spiller trykk det
 await B.evaluate(()=>{window.__vidAuto=1000});
 await A.setInputFiles("#vf",{name:"klipp2.webm",mimeType:"video/webm",buffer:CLIP});
 await A.waitForFunction(()=>document.querySelectorAll("#log .m:not(.pending) .vid-box").length===2,null,{timeout:12000});
 await B.evaluate(()=>refresh());await B.waitForFunction(()=>document.querySelectorAll("#log .vid-box").length===2,null,{timeout:8000});
 await B.waitForTimeout(600);
 const st=await B.evaluate(()=>{const b=[...document.querySelectorAll("#log .vid-box")][1];return{video:!!b.querySelector("video"),dis:b.querySelector(".vid-btn").disabled,lab:b.querySelector(".vid-lab").textContent}});
 assert.deepStrictEqual([st.video,st.dis],[false,false],"stort klipp venter på trykk: "+JSON.stringify(st));
 await B.evaluate(()=>[...document.querySelectorAll("#log .vid-box")][1].querySelector(".vid-btn").click());
 await B.waitForSelector("#log .vid-box.playing",{timeout:10000});
 console.log("7 stort klipp venter på trykk, så spilles det");

 assert.deepStrictEqual([A.errs,B.errs],[[],[]],"ingen sidefeil: "+JSON.stringify([A.errs,B.errs]));
 console.log("FEIL: ingen");
 await br.close();srv.close();fs.rmSync(tmp,{recursive:true,force:true});
})().catch(e=>{console.error("TESTFEIL",e.message);process.exit(1)});
