import asyncio, json, subprocess, sys, os
from playwright.async_api import async_playwright
OUT='/tmp/shots'; os.makedirs(OUT,exist_ok=True)
NODE="import {fake} from './test/fake.mjs';import http from 'node:http';const w=fake(Date.now()+ +process.env.OFF);w.live=JSON.parse(process.env.LIVE);http.createServer(async(q,r)=>{try{r.end(await w.get(decodeURIComponent(q.url.slice(4))))}catch(e){r.statusCode=500;r.end()}}).listen(8099)"
async def main():
    env=dict(os.environ,OFF=str(-2*3600000-34*60000),LIVE=json.dumps(dict(state='in',name='STATUS_FIRST_HALF',h=1,a=0,goal='Bo Ek')))
    srv=subprocess.Popen(['node','--input-type=module','-e',NODE],env=env); web=subprocess.Popen([sys.executable,'-m','http.server','8098','-d','www'],stderr=subprocess.DEVNULL)
    await asyncio.sleep(1.2)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch()
            c=await b.new_context(viewport=dict(width=390,height=844),device_scale_factor=1.5,has_touch=True,locale='sv-SE',timezone_id='Europe/Stockholm')
            pg=await c.new_page(); errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)))
            down={'v':False}
            async def h(route):
                u=route.request.url
                if 'localhost:8098' in u: return await route.continue_()
                if down['v'] or 'espncdn' in u: return await route.abort()
                import urllib.parse,urllib.request
                try:
                    d=await asyncio.to_thread(lambda:urllib.request.urlopen('http://localhost:8099/?u='+urllib.parse.quote(u,safe=''),timeout=5).read())
                    await route.fulfill(body=d,headers={'access-control-allow-origin':'*'})
                except Exception: await route.abort()
            await pg.route('**/*',h)
            async def shot(n,full=False): await pg.wait_for_timeout(350); await pg.screenshot(path=f'{OUT}/{n}.png',full_page=full)
            await pg.goto('http://localhost:8098/'); await pg.wait_for_selector('[data-a=pick]'); await shot('1-welcome')
            await pg.click('[data-a=group][data-v=Landslag]'); await shot('1b-landslag'); await pg.fill('#q','sver'); await pg.wait_for_selector('[data-a=pick][data-v="466"]')
            await pg.fill('#q','malm'); await pg.wait_for_timeout(500); await pg.click('[data-a=pick]'); await pg.wait_for_selector('.pickl'); await shot('2-niva'); await pg.click('[data-a=level][data-v=allt]')
            await pg.wait_for_selector('.hero'); await pg.wait_for_timeout(500); await shot('3-hem',True)
            await pg.click('nav [data-v=squad]'); await shot('4-lag',True); await pg.click('[data-a=part][data-v=tops]'); await shot('4b-topp'); await pg.click('[data-a=player]'); await shot('4c-spelare'); await pg.click('[data-a=close]')
            await pg.click('nav [data-v=matches]'); await pg.click('[data-a=mtab][data-v=last]'); await pg.click('[data-a=match][data-v="90"]'); await pg.wait_for_timeout(400); await pg.click('[data-a=close]')
            await pg.click('nav [data-v=home]'); await pg.click('.hero'); await pg.wait_for_selector('.ev'); await shot('5-match')
            for t in ['stats','xi','h2h']: await pg.click(f'[data-a=mpart][data-v={t}]'); await shot('5-'+t)
            await pg.click('[data-a=close]'); await pg.click('[data-a=settings]'); await pg.wait_for_timeout(300); await shot('6-info')
            await pg.click('[data-a=level][data-v=lite]'); assert await pg.locator('nav .tab').count()==3; await pg.click('[data-a=level][data-v=allt]')
            for t in ['look','notis','news']: await pg.click(f'[data-a=setpart][data-v={t}]'); await shot('6-'+t)
            await pg.click('[data-a=setpart][data-v=look]'); await pg.click('[data-a="set:mode"][data-v=dark]'); await pg.click('[data-a=close]'); await shot('7-mork',False)
            await pg.click('nav [data-v=table]'); await shot('7-tabell'); await pg.click('nav [data-v=home]'); await pg.evaluate("scrollTo(0,230)"); await shot('9-tv'); await pg.click('nav [data-v=matches]'); await pg.click('[data-a=mtab][data-v=next]'); await pg.click('[data-a=match][data-v="101"]'); await pg.wait_for_timeout(400); await shot('9-tv-match'); await pg.click('[data-a=close]')
            down['v']=True; await pg.reload(); await pg.wait_for_timeout(800); await pg.click('nav [data-v=home]'); assert await pg.locator('.hero').count()==1; await pg.click('[data-a=refresh]'); await pg.wait_for_timeout(500); await shot('8-offline')
            assert (await pg.evaluate("document.documentElement.dataset.mode"))=='dark'
            await pg.set_viewport_size(dict(width=320,height=640)); await pg.wait_for_timeout(100); assert await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"),'overflow'
            print('errors',errs); await b.close()
    finally: srv.kill(); web.kill()
asyncio.run(main())
