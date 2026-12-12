const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const width of [375,1350])for(const url of ['http://127.0.0.1:18731/','file://'+__dirname+'/Trading-Predictive-V12825.html']){
 const page=await browser.newPage({viewport:{width,height:840}});page.setDefaultTimeout(4000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);
 await page.locator('[data-a=SPY]').click();await page.click('#trade');await page.click('#confirm');await page.reload();
 await page.locator('#positions').getByText('SPY').waitFor();
 await page.locator('[data-a=SPY]').click();await page.click('#sell');await page.click('#trade');await page.click('#confirm');
 await page.getByText('Explorar por activo',{exact:false}).click();
 for(const [s,n] of [['GLD',4],['SPY',1],['TLT',3],['Todos',8]]){
 await page.locator('#tabs').getByText(s,{exact:true}).click();
 assert.equal(await page.locator('#stats .grid b').nth(2).textContent(),String(n))}
 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));console.log('OK',width,url.slice(0,6));await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
