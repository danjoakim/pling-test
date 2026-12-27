// Videoklipp (27. des): filtype, kontroll av det som kommer fra en annen person, tid og størrelse (src/video.ts).
const fs=require("fs"),os=require("os"),path=require("path"),assert=require("assert");
const esbuild=require("esbuild");
(async()=>{
 const out=path.join(fs.mkdtempSync(path.join(os.tmpdir(),"prek-video-")),"video.mjs");
 await esbuild.build({entryPoints:[path.join(__dirname,"../src/video.ts")],bundle:true,format:"esm",outfile:out,logLevel:"silent"});
 const V=await import(out);
 // vidMime
 assert.strictEqual(V.vidMime({type:"video/mp4",name:"a.mp4"}),"video/mp4");
 assert.strictEqual(V.vidMime({type:"video/quicktime",name:"IMG_1.MOV"}),"video/quicktime");
 assert.strictEqual(V.vidMime({type:"",name:"IMG_2.MOV"}),"video/quicktime","tom type fra iOS: filnavnet avgjør");
 assert.strictEqual(V.vidMime({type:"",name:"klipp.mp4"}),"video/mp4");
 assert.strictEqual(V.vidMime({type:"video/x-m4v",name:"a.m4v"}),"video/mp4");
 assert.strictEqual(V.vidMime({type:"video/webm",name:"a.webm"}),"video/webm");
 assert.strictEqual(V.vidMime({type:"image/png",name:"a.mov"}),null,"bilde er ikke video, uansett filnavn");
 assert.strictEqual(V.vidMime({type:"",name:"a.exe"}),null);
 assert.strictEqual(V.vidMime({type:"video/x-flv",name:"a.flv"}),null,"ukjent video");
 assert.strictEqual(V.vidMime(null),null);
 // validVid
 const P="0a1b2c3d-0000-4000-8000-1234567890ab/0a1b2c3d-1111-4000-8000-1234567890ab";
 assert.deepStrictEqual(V.validVid({p:P,w:1080,h:1920,d:17.6,s:2400000,t:"video/mp4"}),{p:P,w:1080,h:1920,d:18,s:2400000,t:"video/mp4"});
 assert.strictEqual(V.validVid(null),null);assert.strictEqual(V.validVid("x"),null);assert.strictEqual(V.validVid([1]),null);
 assert.strictEqual(V.validVid({p:"../../etc/passwd",w:1,h:1}),null,"ukjent sti");
 assert.strictEqual(V.validVid({p:P+"/x"}),null);assert.strictEqual(V.validVid({p:7}),null);
 assert.strictEqual(V.validVid({p:"javascript:alert(1)"}),null);
 const w=V.validVid({p:P,w:"x",h:-5,d:"9",s:1e12,t:"text/html"});
 assert.deepStrictEqual([w.w,w.h,w.d],[16,9,0],"feil typer: trygge standardverdier");
 assert.strictEqual(w.t,"video/mp4","ukjent type erstattes");assert.strictEqual(w.s,0,"urimelig størrelse nulles");
 assert.deepStrictEqual(Object.keys(V.validVid({p:P,extra:"y"})).sort(),["d","h","p","s","t","w"],"ingen ekstra felt");
 assert.strictEqual(V.validVid({p:P,w:99999}).w,16,"for stor bredde: standard");
 // fmtDur / fmtSize
 assert.strictEqual(V.fmtDur(0),"0:00");assert.strictEqual(V.fmtDur(7.4),"0:07");assert.strictEqual(V.fmtDur(65),"1:05");assert.strictEqual(V.fmtDur(3723),"1:02:03");
 assert.strictEqual(V.fmtDur(NaN),"0:00");assert.strictEqual(V.fmtDur(-3),"0:00");
 assert.strictEqual(V.fmtSize(0),"");assert.strictEqual(V.fmtSize(500),"1 KB");assert.strictEqual(V.fmtSize(850*1024),"850 KB");
 assert.strictEqual(V.fmtSize(2.4*1024*1024),"2,4 MB");assert.strictEqual(V.fmtSize(14*1024*1024),"14 MB");assert.strictEqual(V.fmtSize(NaN),"");
 // grenser
 assert.ok(V.VID_MAX<50*1024*1024&&V.VID_MAX>49*1024*1024,"under 50 MB med plass til kryptering");
 assert.strictEqual(V.VID_AUTO,10*1024*1024);
 assert.strictEqual(V.vidName("video/quicktime"),"prek-video.mov");assert.strictEqual(V.vidName("video/mp4"),"prek-video.mp4");
 console.log("FEIL: ingen");
})().catch(e=>{console.error("TESTFEIL",e.message);process.exit(1)});
