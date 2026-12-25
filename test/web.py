import asyncio, json, subprocess, sys, urllib.parse
from playwright.async_api import async_playwright
IP='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
AN='Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
NODE="import {fake} from './test/fake.mjs';import http from 'node:http';const w=fake(Date.now());http.createServer(async(q,r)=>{r.setHeader('access-control-allow-origin','*');try{r.end(await w.get(decodeURIComponent(q.url.slice(4))))}catch(e){r.statusCode=500;r.end()}}).listen(8089)"
async def main():
    now=__import__('time').time()*1000
    json.dump([dict(id='a',title='MFF klart for final i cupen',src='FotbollDirekt',at=now,tags=[]),dict(id='b',title='MFF-spelare gripen av polis efter matchen',src='X',at=now,tags=[]),dict(id='c',title='GAIS vann derbyt',src='X',at=now,tags=[])],open('web/news.json','w'))
    api=subprocess.Popen(['node','--input-type=module','-e',NODE]); web=subprocess.Popen([sys.executable,'-m','http.server','8088','-d','web'],stderr=subprocess.DEVNULL)
    await asyncio.sleep(1.2)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch()
            for name,ua in (('iphone',IP),('android',AN),('dator',None)):
                c=await b.new_context(viewport=dict(width=390,height=780) if ua else dict(width=1100,height=780),user_agent=ua,device_scale_factor=1.5)
                pg=await c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
                await pg.goto('http://localhost:8088/'); await pg.wait_for_selector('.inst'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'/tmp/shots/w-{name}.png'); print(name,errs)
                if name!='iphone': await c.close(); continue
                off={'v':False}
                async def h(r):
                    if off['v']: return await r.abort()
                    try:
                        import urllib.request
                        d=await asyncio.to_thread(lambda:urllib.request.urlopen('http://localhost:8089/?u='+urllib.parse.quote(r.request.url,safe=''),timeout=5).read())
                        await r.fulfill(body=d,headers={'access-control-allow-origin':'*'})
                    except Exception: await r.abort()
                await pg.route('https://**/*',h)
                await pg.click('[data-a=skip]'); await pg.fill('#q','malm'); await pg.wait_for_selector('[data-a=pick]'); await pg.wait_for_timeout(500); await pg.click('[data-a=pick]'); await pg.click('[data-a=level][data-v=allt]'); await pg.wait_for_timeout(900)
                await pg.click('nav [data-v=news]'); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/shots/w-lagnytt.png',full_page=False); await pg.click('[data-a=news][data-v=heads]'); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/shots/w-rubriker.png')
                t=await pg.inner_text('#app'); assert 'MFF klart for final' in t and 'polis' not in t and 'GAIS' not in t, t
                await pg.click('[data-a=settings]'); await pg.click('[data-a=setpart][data-v=notis]'); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/shots/w-kalender.png')
                async with pg.expect_download() as d: await pg.click('[data-a=cal]')
                t=open(await (await d.value).path()).read(); print('kalender',t.count('BEGIN:VEVENT'),'matcher')
                await pg.evaluate('navigator.serviceWorker.ready'); off['v']=True; web.kill(); await pg.wait_for_timeout(400)
                await pg.reload(); await pg.wait_for_selector('.hero'); print('startar offline med servern avstangd',errs)
                await c.close(); web=subprocess.Popen([sys.executable,'-m','http.server','8088','-d','web'],stderr=subprocess.DEVNULL); await asyncio.sleep(1)
            await b.close()
    finally: api.kill(); web.kill()
asyncio.run(main())
