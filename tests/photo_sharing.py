"""Test the real local share handler and a static snapshot in fresh contexts."""
import base64
import gzip
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
port = os.getenv('TEST_PORT', '3145')
base = 'http://localhost:' + port
server = subprocess.Popen(['node', 'scripts/serve.mjs'], cwd=root, env={**os.environ, 'PORT': port})
try:
    for attempt in range(50):
        try:
            with urllib.request.urlopen(base + '/api/photo') as response:
                assert json.load(response)['temporary']
            break
        except OSError:
            time.sleep(.1)
    else:
        raise RuntimeError('The local photo server did not start')

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'), args=['--no-sandbox'])
        errors = []
        def tab(url, width=1440):
            page = browser.new_page(viewport={'width':width,'height':900})
            page.set_default_timeout(12000)
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(url)
            return page

        p = tab(base + '/tools/photo-studio/')
        def click(name):
            p.get_by_role('button', name=name, exact=True).click()

        p.wait_for_selector('.photo:not([inert])')
        expect(p.locator('.stack .layerlist canvas')).to_have_count(6)
        assert p.locator('.layer-name canvas').nth(2).evaluate(
            'c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(x=>x)')
        click('Preview selected layer')
        expect(p.locator('.isolate canvas')).to_be_visible()
        click('Close layer preview')
        click('Elements')
        p.fill('#findShape','heart')
        expect(p.locator('[data-shape]:visible')).to_have_count(1)
        click('Heart')
        click('Lock Heart')
        click('Move layer down')
        expect(p.locator('.layer-name').nth(1)).to_have_text('HeartShape · 100%')
        p.locator('.layer-name').nth(1).drag_to(p.locator('.layer-name').first)
        expect(p.locator('.layer-name').first).to_have_text('HeartShape · 100%')
        click('Hide Heart')
        click('Share')
        expect(p.locator('.hosted')).to_be_visible()
        def create():
            click('Create link')
            expect(p.locator('.link-result')).to_be_visible(timeout=20000)
            return p.get_by_label('Share link').input_value()
        view = create()
        assert len(view)<180 and '#studio-kv1.' in view
        v = tab(view,390)
        expect(v.locator('.viewer img')).to_be_visible()
        expect(v.locator('canvas')).to_have_count(0)
        assert v.locator('.viewer img').evaluate('img=>img.naturalWidth')==1080
        v.close()
        p.check('input[value=editor]')
        edit = create()
        e = tab(edit,390)
        e.wait_for_selector('.photo:not([inert])')
        e.locator('[data-panel=Layers]').click()
        expect(e.locator('.layerlist li')).to_have_count(7)
        expect(e.get_by_role('button',name='Unlock Heart')).to_be_visible()
        e.get_by_role('button',name='Show Heart').click()
        e.get_by_role('button',name='Heart',exact=True).click()
        expect(e.get_by_label('Layer name',exact=True)).to_have_value('Heart')
        e.close()
        p.uncheck('.hosted input')
        p.check('input[value=viewer]')
        inline = create()
        assert '#studio-v1.' in inline
        decoded = json.loads(gzip.decompress(base64.urlsafe_b64decode(inline.split('#studio-v1.')[1]+'===')))
        assert set(decoded)=={'mode','name','image'} and decoded['mode']=='viewer'
        v = tab(inline)
        expect(v.locator('.viewer img')).to_be_visible()
        v.close()
        p.check('input[value=editor]')
        inline = create()
        e = tab(inline)
        expect(e.locator('.layerlist li')).to_have_count(7)
        e.close()
        bad = tab(inline[:140])
        expect(bad.get_by_text('Unable to open this link')).to_be_visible()
        bad.close()
        click('Close sharing')
        expect(p.get_by_role('button',name='Show Heart')).to_be_visible()
        for width in [320,390,768,1000,1100,1400]:
            p.set_viewport_size({'width':width,'height':860})
            assert p.evaluate('document.documentElement.scrollWidth')<=width
            expect(p.locator('.layerlist li')).to_have_count(7)
        assert not errors, errors
        browser.close()
        print('Layer controls, layout, viewer isolation and editable snapshots passed.')
finally:
    server.terminate()
    server.wait()
