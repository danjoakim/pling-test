// A message that is only a link to a GIF is sent as the GIF itself: animated (two frames), no link card, no text; the receiver sees an image.
// Text around the link, a reply, preview switched off, or a failing function all fall back to a normal message. Uses the fake Supabase.
const {chromium}=require("playwright");
const http=require("http"),fs=require("fs"),assert=require("assert");
const DIR=require("path").resolve(__dirname,"..")+"/",MOCK=fs.readFileSync(__dirname+"/mock.js","utf8");
const srv=http.createServer((q,r)=>{const f=q.url.startsWith("/lib/")?DIR+q.url.slice(1):DIR+"index.html";r.setHeader("content-type",f.endsWith(".js")?"application/javascript":"text/html; charset=utf-8");r.end(fs.readFileSync(f))}).listen(8792);
(async()=>{
 const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:1000,height:760}});
 await ctx.route("**/lib/supabase.js",r=>r.fulfill({contentType:"application/javascript",body:MOCK}));
 const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));p.on("console",m=>{if(m.type()==="error")p.errs.push(m.text())});await p.goto("http://localhost:8792/");return p};
 const A=await mk(),B=await mk();
 const signup=async(p,em,name)=>{await p.click("text=Ny konto");await p.fill("#em",em);await p.fill("#pw","hemmelig1");await p.click("#go");await p.fill("#nm",name);await p.click("#mk");await p.waitForSelector("#unok:not([disabled])");await p.click("#unok");await p.waitForSelector("#skip");await p.click("#skip");await p.waitForSelector("#men")};
 await signup(A,"alice@x.test","Alice");await signup(B,"bob@x.test","Bob");
 await A.click("#addf");await A.fill("#fe","bob@x.test");await A.click("#fadd");await A.waitForSelector("text=Venter på svar");
 await B.evaluate(()=>refresh());await B.waitForSelector("#reqs:not([hidden]) button");
 await B.click("#reqs button:has-text('Godta')");await B.waitForSelector(".conv[data-id]");
 await A.evaluate(()=>refresh());await A.waitForSelector(".conv[data-id]");
 await A.click(".conv[data-id]");await A.waitForSelector("#tx:visible");
 await B.click(".conv[data-id]");await B.waitForSelector("#tx:visible");
 const send=async(text)=>{await A.fill("#tx",text);await A.click("#sd");await A.waitForFunction(()=>!document.querySelector("#sd").disabled,null,{timeout:15000});await A.waitForTimeout(600)};
 const pics=p=>p.evaluate(()=>document.querySelectorAll("#log .pic-box img").length);
 const cards=p=>p.evaluate(()=>document.querySelectorAll("#log a.lkc").length);
 const frames=p=>p.evaluate(async()=>{const imgs=document.querySelectorAll("#log .pic-box img");const i=imgs[imgs.length-1];const b=await fetch(i.src).then(r=>r.arrayBuffer());const d=new ImageDecoder({data:b,type:"image/gif"});await d.tracks.ready;await d.completed;return{head:new TextDecoder().decode(new Uint8Array(b).slice(0,6)),frames:d.tracks.selectedTrack.frameCount}});

 // 1. just a link to a GIF: sent as a GIF image, no card, no link text
 await send("https://media.giphy.com/media/abc/hund.gif");
 await A.waitForFunction(()=>document.querySelectorAll("#log .pic-box img").length>=1,null,{timeout:8000});
 const fa=await frames(A);assert.strictEqual(fa.head,"GIF89a");assert.strictEqual(fa.frames,2);
 assert.strictEqual(await cards(A),0,"ingen lenkekort hos avsender");
 assert.strictEqual(await A.evaluate(()=>document.querySelectorAll("#log a.ulink").length),0,"ingen lenketekst");
 assert.strictEqual(await A.evaluate(()=>window.__gifCalls),1);
 await B.evaluate(()=>refresh());await B.waitForFunction(()=>document.querySelectorAll("#log .pic-box img").length>=1,null,{timeout:8000});
 const fb=await frames(B);assert.strictEqual(fb.frames,2,"mottaker ser animert GIF");assert.strictEqual(await cards(B),0);

 // 2. text around the link: normal message with a card, no GIF fetch
 const n1=await pics(A);
 await send("se denne https://example.com/hund.gif");
 assert.strictEqual(await pics(A),n1);assert.strictEqual(await A.evaluate(()=>window.__gifCalls),1);
 assert.strictEqual(await cards(A),1,"vanlig melding med lenkekort");

 // 3. the function fails: the link goes out as a normal message
 await A.evaluate(()=>{window.__gifFail=true});
 await send("https://example.com/feil.gif");
 assert.strictEqual(await pics(A),n1);assert.strictEqual(await A.evaluate(()=>window.__gifCalls),2);
 assert.strictEqual(await cards(A),2,"lenken gikk ut som vanlig melding med kort");
 await A.evaluate(()=>{window.__gifFail=false});

 // 4. preview switched off: nothing is sent to the function, normal message
 await A.evaluate(()=>{localStorage.setItem("pling_lp","0")});
 const calls=await A.evaluate(()=>window.__gifCalls);
 await send("https://example.com/av.gif");
 assert.strictEqual(await A.evaluate(()=>window.__gifCalls),calls);assert.strictEqual(await pics(A),n1);assert.strictEqual(await cards(A),2,"preview av: ingen nye kort");
 await A.evaluate(()=>{localStorage.removeItem("pling_lp")});

 assert.deepStrictEqual(A.errs.filter(e=>!/Failed to load resource/.test(e)),[],"A feil "+A.errs);
 console.log("ok   giflink");
 await br.close();srv.close();
})().catch(e=>{console.log("FEIL:",e.message);process.exit(1)});
