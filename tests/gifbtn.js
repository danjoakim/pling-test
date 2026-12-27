// «Send en GIF» in the + menu: the item exists, opens its own file input (#gf, GIFs only), and a GIF chosen there is sent animated
// (two frames kept), also when the browser reports no file type and only the name ends in .gif. Uses the fake Supabase.
const {chromium}=require("playwright");
const http=require("http"),fs=require("fs"),os=require("os"),path=require("path"),assert=require("assert");
const DIR=path.resolve(__dirname,"..")+"/",MOCK=fs.readFileSync(__dirname+"/mock.js","utf8");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"prek-gifbtn-"));
const srv=http.createServer((q,r)=>{const f=q.url.startsWith("/lib/")?DIR+q.url.slice(1):DIR+"index.html";r.setHeader("content-type",f.endsWith(".js")?"application/javascript":"text/html; charset=utf-8");r.end(fs.readFileSync(f))}).listen(8791);
(async()=>{
 const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:1000,height:760}});
 await ctx.route("**/lib/supabase.js",r=>r.fulfill({contentType:"application/javascript",body:MOCK}));
 const mk=async()=>{const p=await ctx.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));p.on("console",m=>{if(m.type()==="error")p.errs.push(m.text())});await p.goto("http://localhost:8791/");return p};
 const A=await mk(),B=await mk();
 const signup=async(p,em,name)=>{await p.click("text=Ny konto");await p.fill("#em",em);await p.fill("#pw","hemmelig1");await p.click("#go");await p.fill("#nm",name);await p.click("#mk");await p.waitForSelector("#unok:not([disabled])");await p.click("#unok");await p.waitForSelector("#skip");await p.click("#skip");await p.waitForSelector("#men")};
 await signup(A,"alice@x.test","Alice");await signup(B,"bob@x.test","Bob");
 await A.click("#addf");await A.fill("#fe","bob@x.test");await A.click("#fadd");await A.waitForSelector("text=Venter på svar");
 await B.evaluate(()=>refresh());await B.waitForSelector("#reqs:not([hidden]) button");
 await B.click("#reqs button:has-text('Godta')");await B.waitForSelector(".conv[data-id]");
 await A.evaluate(()=>refresh());await A.waitForSelector(".conv[data-id]");
 await A.click(".conv[data-id]");await A.waitForSelector("#tx:visible");
 const count=p=>p.evaluate(()=>document.querySelectorAll(".pic-box img").length);
 const info=p=>p.evaluate(async()=>{const imgs=document.querySelectorAll(".pic-box img");const i=imgs[imgs.length-1];const b=await fetch(i.src).then(r=>r.arrayBuffer());
  const d=new ImageDecoder({data:b,type:"image/gif"});await d.tracks.ready;await d.completed;
  return{size:b.byteLength,head:new TextDecoder().decode(new Uint8Array(b).slice(0,6)),w:i.naturalWidth,h:i.naturalHeight,frames:d.tracks.selectedTrack.frameCount}});

 const gif=Buffer.from("R0lGODlhCgAHAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAACgAHAAAIEAABCBxIsKDBgwgTKlxIMCAAIfkEAQoAAQAsAAAAAAoABwCBAAD/AAAAAAAAAAAACBAAAQgcSLCgwYMIEypcSDAgADs=","base64");
 fs.writeFileSync(path.join(tmp,"t.gif"),gif);
 await A.setViewportSize({width:390,height:780});await A.waitForTimeout(400);
 await A.click("#plusb");await A.waitForSelector(".plusm");
 const items=await A.$$eval(".plusm button",b=>b.map(x=>x.textContent));
 assert.deepStrictEqual(items,["Send et bilde","Send en GIF","Send en video","Ta bilde med kameraet","Ta opp video"],"menu: "+items);
 const acc=await A.getAttribute("#gf","accept");assert(/gif/.test(acc)&&!/image\/\*/.test(acc),"gf accept: "+acc);
 await A.click("#plusb");
 // typeless file with a .gif name (what iOS can hand over): still sent as a GIF
 await A.setInputFiles("#gf",{name:"hund.gif",mimeType:"",buffer:gif});
 await A.waitForFunction(()=>document.querySelectorAll(".pic-box img").length>=1,null,{timeout:8000});await A.waitForTimeout(300);
 const r=await A.evaluate(async()=>{const imgs=document.querySelectorAll(".pic-box img");const i=imgs[imgs.length-1];const b=await fetch(i.src).then(r=>r.arrayBuffer());const d=new ImageDecoder({data:b,type:"image/gif"});await d.tracks.ready;await d.completed;return{head:new TextDecoder().decode(new Uint8Array(b).slice(0,6)),frames:d.tracks.selectedTrack.frameCount}});
 assert.strictEqual(r.head,"GIF89a");assert.strictEqual(r.frames,2,"frames "+r.frames);
 await B.evaluate(()=>refresh());await B.click(".conv[data-id]");await B.waitForFunction(()=>document.querySelectorAll(".pic-box img").length>=1,null,{timeout:8000});
 assert.deepStrictEqual(A.errs,[],"A errs "+A.errs);
 console.log("ok gifbtn");
 await br.close();srv.close();fs.rmSync(tmp,{recursive:true,force:true});
})().catch(e=>{console.log("FEIL:",e.message);process.exit(1)});
