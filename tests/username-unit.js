// Brukernavn (10. des 2026): rensing, format, «Legg til»-oppslag og forslag (src/username.ts).
const fs=require("fs"),os=require("os"),path=require("path"),assert=require("assert");
const esbuild=require("esbuild");
(async()=>{
 const out=path.join(fs.mkdtempSync(path.join(os.tmpdir(),"prek-un-")),"u.mjs");
 await esbuild.build({entryPoints:[path.join(__dirname,"../src/username.ts")],bundle:true,format:"esm",outfile:out,logLevel:"silent"});
 const U=await import(out);
 assert.strictEqual(U.normalizeUsername("  @Dan_Joakim "),"dan_joakim");
 assert.strictEqual(U.normalizeUsername(null),"");
 for(const ok of["abc","dan_joakim","a1b2c3","x".repeat(20),"___"])assert.ok(U.usernameFormatOk(ok),"gyldig: "+ok);
 for(const bad of["ab","x".repeat(21),"Dan","dan joakim","dan-j","dån","","@dan"])assert.ok(!U.usernameFormatOk(bad),"ugyldig: "+bad);
 assert.deepStrictEqual(U.parseLookup("@Alice_B"),{kind:"username",value:"alice_b"});
 assert.deepStrictEqual(U.parseLookup("alice_b"),{kind:"username",value:"alice_b"});
 assert.deepStrictEqual(U.parseLookup(" bob@x.test "),{kind:"email",value:"bob@x.test"});
 assert.strictEqual(U.parseLookup("   "),null);assert.strictEqual(U.parseLookup("@"),null);assert.strictEqual(U.parseLookup(5),null);
 assert.deepStrictEqual(U.nameWords("Dan Joakim Øvrebø"),["dan","joakim","ovrebo"]);
 assert.deepStrictEqual(U.nameWords("Zoë  O'Neil-Åse"),["zoe","o","neil","ase"]);
 assert.deepStrictEqual(U.suggestUsernames("Dan Joakim").slice(0,3),["dan_joakim","danjoakim","dan_j"]);
 assert.deepStrictEqual(U.suggestUsernames("Alice"),["alice"]);
 assert.deepStrictEqual(U.suggestUsernames("Al"),[],"for kort");
 assert.deepStrictEqual(U.suggestUsernames("Al","alice.b@x.test"),["aliceb"],"fra e-posten når navnet er for kort");
 assert.deepStrictEqual(U.suggestUsernames("😀😀"),[]);
 for(const s of U.suggestUsernames("Maximilian Alexander Schwarzenegger Jr"))assert.ok(U.usernameFormatOk(s),"gyldig forslag: "+s);
 let k=0;const r=()=>[0.06,0.41,0.98][k++%3];
 assert.deepStrictEqual(U.numberedVariants("dan_joakim",3,r),["dan_joakim6","dan_joakim41","dan_joakim98"]);
 const long=U.numberedVariants("x".repeat(20),2,()=>0.5);for(const s of long)assert.ok(U.usernameFormatOk(s),"nummer holder seg innenfor 20");
 console.log("brukernavn-hjelpere ok");
})().catch(e=>{console.log("TESTFEIL",e.message);process.exit(1)});
