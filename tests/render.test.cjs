const {test, before,after}=require('node:test');
const {strict:assert}=require('node:assert');
const {chromium}=require('playwright');
const check=require('../skills/pre-slop/scripts/page-check.cjs');
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true})});
after(async()=>await browser?.close());
async function render(html,publicPage=true,width=375) {
  const page=await browser.newPage({viewport:{width,height:740}});
  await page.route('**/*',r=>r.fulfill({status:200,body:html,contentType:'text/html'}));
  await page.goto('https://example.test/');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.waitForFunction(()=>performance.getEntriesByName('first-contentful-paint').length > 0, null, {timeout:5000});
  const result=await check(page,{publicPage});
  await page.close();
  return result;
}
const good='<!doctype html><html lang="en"><head><title>Visit the orchard</title><link rel="canonical" href="https://example.test/"></head><body><h1>Visit the orchard</h1><a href="/map">See map</a></body></html>';
test('mobile and desktop clean markup plus paint observations',async()=>{
  for(const width of [320,1280]){
    const result=await render(good,true,width);

    assert.equal(result.viewport[0],width);
    assert.deepEqual(result.issues,[]);
    assert.equal(result.axe,null);
    assert(result.labSnapshot.provisional && result.labSnapshot.fcpMs>0);
  }
});
test('bad HTML and search metadata',async()=>{
 const result=await render('<meta name="robots" content="noindex"><link rel="canonical" href="http://["><img src="y.png" loading="lazy" fetchpriority="high"><input><button></button><script type="application/ld+json">broken</script><a href="javascript:void(0)">Home</a>');
 const keys=result.issues.map(x=>x.issue);
 for(const key of ['review-field-label','missing-alt','lazy-high','review-button-name','missing-language','missing-title','review-main-heading','review-canonical','review-noindex','review-link','invalid-json-ld']) assert(keys.includes(key),key);
});
test('private noindex stays private',async()=>{
 const result=await render('<html lang="en"><title>My profile</title><meta name="robots" content="noindex"><main>Private</main></html>',false);
 assert.deepEqual(result.issues,[]);
});
test('overflow at narrow widths',async()=>{
 const result=await render(good+'<div style="width:900px">Wide</div>');
 assert(result.issues.some(x=>x.issue==='horizontal-overflow'));
});
test('icon in both themes',async()=>{
 const p=await browser.newPage({viewport:{width:260,height:128}});
 const svg=require('node:fs').readFileSync('assets/check.svg','utf8');
 await p.setContent('<body style="margin:0;background:linear-gradient(to right,white 50%,#111 50%)">'+svg+' '+svg+'</body>');
 assert.equal(await p.locator('svg').count(),2);
 assert((await p.screenshot()).length>1000);
 await p.close();
});
// TIMESTAMP START 2026-12-23T19:27:11-05:00 | REVISION R000018
test('empty alt, whitespace title, and broken aria-labelledby do not name buttons',async()=>{
 const html='<!doctype html><html lang="en"><head><title>Buttons</title><link rel="canonical" href="https://example.test/"></head><body><h1>Buttons</h1>'
  +'<button><img src="x.png" alt=""></button>'
  +'<button><img src="x.png" alt="   "></button>'
  +'<button title="   "></button>'
  +'<button><svg><title>   </title></svg></button>'
  +'<button aria-labelledby="missing-id"></button>'
  +'<button aria-labelledby="empty-id"></button><span id="empty-id">   </span>'
  +'</body></html>';
 const result=await render(html);
 const issue=result.issues.find(x=>x.issue==='review-button-name');
 assert(issue,'expected review-button-name');
 assert.equal(issue.count,6);
});
test('legitimate accessible button names pass',async()=>{
 const html='<!doctype html><html lang="en"><head><title>Buttons</title><link rel="canonical" href="https://example.test/"></head><body><h1>Buttons</h1>'
  +'<button>Save</button>'
  +'<button aria-label="Close"></button>'
  +'<button aria-labelledby="lbl-open"></button><span id="lbl-open">Open menu</span>'
  +'<button><img src="x.png" alt="Search"></button>'
  +'<button><svg><title>Settings</title></svg></button>'
  +'<button title="Refresh"></button>'
  +'</body></html>';
 const result=await render(html);
 assert.equal(result.issues.some(x=>x.issue==='review-button-name'),false);
});
// TIMESTAMP END 2026-12-23T19:27:11-05:00 | REVISION R000018
