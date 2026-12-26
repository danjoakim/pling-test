// Unit test for the GIF-link parts of src/links.ts: gifLinkOnly (when a message is "just a link to a GIF") and fetchGif (accepts only real, small GIF bytes).
const fs=require("fs"),os=require("os"),path=require("path"),assert=require("assert");
const esbuild=require("esbuild");
(async()=>{
 const out=path.join(fs.mkdtempSync(path.join(os.tmpdir(),"prek-giflink-")),"links.mjs");
 await esbuild.build({entryPoints:[path.join(__dirname,"../src/links.ts")],bundle:true,format:"esm",outfile:out,logLevel:"silent"});
 const L=await import(out);
 const yes=["https://media.giphy.com/media/abc/giphy.gif","https://example.com/hund.GIF","https://example.com/a/b.gif?x=1&y=2","  https://example.com/hund.gif  ","https://giphy.com/gifs/hund-abc123","https://klipy.com/gifs/hund","https://media.klipy.com/x/hund.gif"];
 const no=["","hei","https://example.com/","https://example.com/hund.png","se https://example.com/hund.gif","https://example.com/hund.gif takk","https://example.com/a.gif https://example.com/b.gif","https://example.com/hund.gif.html","https://notgiphy.com/gifs/x","https://evil.test/?u=giphy.com","javascript:alert(1).gif","https://example.com/hund.gif."];
 for(const t of yes)assert.strictEqual(L.gifLinkOnly(t),t.trim(),"skal være GIF-lenke: "+t);
 for(const t of no)assert.strictEqual(L.gifLinkOnly(t),null,"skal ikke være GIF-lenke: "+t);
 const gif=Buffer.from("R0lGODlhCgAHAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAACgAHAAAIEAABCBxIsKDBgwgTKlxIMCAAIfkEAQoAAQAsAAAAAAoABwCBAAD/AAAAAAAAAAAACBAAAQgcSLCgwYMIEypcSDAgADs=","base64");
 const ok=await L.fetchGif(async()=>({data:{ok:true,gif:{ct:"image/gif",b64:gif.toString("base64")}}}),"https://x.test/a.gif");
 assert(ok&&ok.length===gif.length&&Buffer.from(ok).equals(gif),"gyldig GIF gir bytene");
 const bad=[null,{data:null},{data:{ok:false}},{data:{ok:true}},{data:{ok:true,gif:{b64:5}}},{data:{ok:true,gif:{b64:Buffer.from("PNGxxxxxxxxxxxxxxxxxxx").toString("base64")}}},{data:{ok:true,gif:{b64:Buffer.from("GIF8").toString("base64")}}},{data:{ok:true,gif:{b64:"A".repeat(9_000_000)}}}];
 for(const r of bad)assert.strictEqual(await L.fetchGif(async()=>r,"https://x.test/a.gif"),null,"skal avvises: "+JSON.stringify(r).slice(0,60));
 assert.strictEqual(await L.fetchGif(async()=>{throw new Error("x")},"https://x.test/a.gif"),null);
 assert.strictEqual(await L.fetchGif(()=>new Promise(()=>{}),"https://x.test/a.gif",50),null,"tidsavbrudd gir null");
 console.log("ok   giflink-unit");
})().catch(e=>{console.log("FEIL:",e.message);process.exit(1)});
