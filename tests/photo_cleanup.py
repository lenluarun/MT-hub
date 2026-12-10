"""Exercise touch cleanup, embedded content edits and native PSD round trips."""
import base64
import io
import json
import mimetypes
import os
import tempfile
from pathlib import Path
from urllib.parse import urlparse

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]/'dist'
def serve(route):
    path=root/urlparse(route.request.url).path.lstrip('/')
    if path.is_dir(): path=path/'index.html'
    route.fulfill(path=path,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    tmp=Path(tmp)
    image=Image.new('RGB',(160,120),'white')
    draw=ImageDraw.Draw(image)
    draw.rectangle((25,15,135,105),fill='#397590')
    draw.rectangle((40,30,44,34),fill='white')
    draw.rectangle((76,57,83,63),fill='red')
    source=tmp/'Color study.png'
    image.save(source)
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox'])
    for width in [320,390,1280]:
        page=browser.new_page(viewport={'width':width,'height':840},has_touch=True)
        page.route('https://mt.test/**',serve)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto('https://mt.test/tools/photo-studio/')
        page.wait_for_selector('.photo:not([inert])')
        studio=page.locator('.photo:visible')
        def panel(name):studio.locator('[data-panel="'+name+'"]').click()
        def button(name):return studio.get_by_role('button',name=name,exact=True)
        def export(fmt):
            panel('Export')
            studio.locator('#format').select_option(fmt)
            with page.expect_download() as event:button('Export design').click()
            path=tmp/event.value.suggested_filename
            event.value.save_as(path)
            return path
        panel('Canvas')
        button('New blank design').click()
        studio.locator('#dw').fill('360');studio.locator('#dh').fill('300')
        button('Resize canvas').click()
        panel('Elements')
        studio.locator('#images').set_input_files(source)
        button('Convert to smart object').wait_for()
        panel('Cleanup')
        surface=studio.get_by_label('Photo cleanup surface')
        def touch(x,y):
            surface.scroll_into_view_if_needed()
            b=surface.bounding_box()
            page.touchscreen.tap(b['x']+x*b['width'],b['y']+y*b['height'])
        touch(.06,.08)
        button('Remove background').click()
        expect(studio.locator('.notice')).to_contain_text('Photo updated')
        studio.get_by_label('Cleanup tool').select_option('heal')
        studio.get_by_label('Brush size').fill('10')
        touch(.5,.5);button('Erase marked object').click()
        expect(studio.get_by_label('Cleanup tool')).to_have_value('cutout')
        project=json.loads(export('Editable JSON').read_bytes())
        raster=Image.open(io.BytesIO(base64.b64decode(project['canvas']['objects'][0]['src'].split(',')[1]))).convert('RGBA')
        assert raster.getpixel((5,5))[3]==0
        assert raster.getpixel((42,32))==(255,255,255,255)
        assert raster.getpixel((80,60))==(57,117,144,255)
        panel('Layers');button('Color study.png').click()
        button('Convert to smart object').click();button('Edit smart object contents').click()
        expect(studio.locator('.contents-bar')).to_be_visible()
        panel('Text');button('Add text').click()
        studio.get_by_label('Text content').fill('Embedded title');studio.get_by_label('Text content').press('Tab')
        button('Save contents').click()
        expect(page.locator('.contents-bar')).to_have_count(0)
        button('Edit smart object contents').click()
        expect(studio.locator('.layerlist li')).to_have_count(2)
        button('Cancel contents').click()
        panel('Text');button('Add text').click()
        studio.get_by_label('Text content').fill('MT HUB test');studio.get_by_label('Text content').press('Tab')
        path=export('Layered PSD')
        if sample:=os.getenv('SMART_PSD_SAMPLE'):Path(sample).write_bytes(path.read_bytes())
        panel('Canvas');studio.locator('#psdFile').set_input_files(path)
        expect(studio.locator('.notice')).to_contain_text('Imported')
        button('Color study.png').click();button('Edit smart object contents').click()
        expect(studio.locator('.layerlist li')).to_have_count(2)
        button('Your text').click();expect(studio.get_by_label('Text content')).to_have_value('Embedded title')
        button('Cancel contents').click()
        assert page.evaluate('document.documentElement.scrollWidth')<=width
        assert not errors,errors
        print('Passed cleanup, PNG content conversion and nested PSD reopening at',width,flush=True)
        page.close()
    browser.close()
