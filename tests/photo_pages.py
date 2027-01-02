"""Exercise multi-page publishing through the browser, with static-host sharing."""
import base64
import gzip
import json
import mimetypes
import os
import re
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlparse
from zipfile import ZipFile

from PIL import Image
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1] / 'dist'
base = os.getenv('TEST_SITE', 'https://hub.test').rstrip('/')


def serve(route):
    url = urlparse(route.request.url)
    if url.path == '/api/photo':
        return route.fulfill(json={'version': 0})
    path = root / url.path.lstrip('/')
    if path.is_dir():
        path = path / 'index.html'
    if not path.is_file():
        return route.fulfill(status=404)
    route.fulfill(path=path, content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'), args=['--no-sandbox'])
    errors = []

    def tab(url, width=1440):
        page = browser.new_page(viewport={'width': width, 'height': 940}, accept_downloads=True)
        page.set_default_timeout(18000)
        page.on('pageerror', lambda err: errors.append(str(err)))
        if not os.getenv('TEST_SITE'):
            page.route('**/*', serve)
        page.goto(url, timeout=50000)
        return page

    p = tab(base + '/')
    find = p.locator

    def click(name):
        p.get_by_role('button', name=name, exact=True).click()

    def count(text):
        expect(find('.page-count')).to_have_text(text)
        p.wait_for_selector('.photo:not([inert])')

    def download(selector):
        with p.expect_download(timeout=60000) as result:
            p.click(selector)
        file = result.value
        print(file.suggested_filename, file.path().stat().st_size)
        return file.path()

    assert find('#demo-film video').get_attribute('src') is None
    p.click('#watch-demo')
    expect(find('#demo-film video')).to_be_visible()
    expect(find('#demo-film video')).to_have_attribute('src', '/media/studio.mp4')
    click('Close demo')
    p.keyboard.press('Control+k')
    p.fill('.drawer-search input', 'photo design')
    expect(find('#tool-drawer nav a').first).to_have_attribute('href', '/tools/photo-studio/')
    p.keyboard.press('Enter')
    p.wait_for_url('**/tools/photo-studio/')
    count('1 / 1')
    p.goto(base + '/')
    p.keyboard.press('Control+k')
    expect(find('#tool-drawer h3').first).to_contain_text('Recently used')
    click('Clear recent tools')
    p.keyboard.press('Escape')
    p.click('.studio-feature a')
    count('1 / 1')
    expect(find('.stack .layerlist li')).to_have_count(7)
    expect(find('[data-a=undo]')).to_be_disabled()
    click('Duplicate page')
    count('2 / 2')
    click('Undo')
    count('1 / 1')
    expect(find('[data-a=undo]')).to_be_disabled()
    click('Redo')
    count('2 / 2')
    click('Delete page')
    count('1 / 1')
    click('Add page')
    count('2 / 2')
    click('Canvas')
    p.fill('#dw', '640')
    p.fill('#dh', '360')
    click('Resize canvas')
    click('Elements')
    p.click('.qr-maker summary')
    p.fill('#qrContent', 'https://mt-hub.lenlu.me/')
    click('Add QR code')
    expect(find('.stack .layerlist li')).to_have_count(1)
    p.fill('#designName', 'Field journal')
    p.locator('#designName').blur()
    click('Move page earlier')
    count('1 / 2')
    click('Present')
    expect(find('.slide-image img')).to_have_attribute('alt', 'Page 1')
    p.keyboard.press('ArrowRight')
    expect(find('.slide-image img')).to_have_attribute('alt', 'Page 2')
    click('Play')
    click('Pause')
    click('Exit')
    expect(find('.draft-status')).to_have_text('Draft saved')
    p.keyboard.press('Control+s')
    expect(find('.draft-status')).to_have_text('Copy saved')
    p.reload()
    count('1 / 1')
    click('My projects')
    expect(find('.saved-project')).to_have_count(2)
    find('.open-project').filter(has_text='Draft').click()
    count('1 / 2')
    expect(find('#designName')).to_have_value('Field journal')
    expect(find('[data-a=undo]')).to_be_disabled()
    expect(find('#artboardInfo')).to_contain_text('640 × 360')
    print('History, page order, QR layer, slideshow and draft recovery passed.')

    p.click('.studio-download')
    pdf = download('[data-publish=pdf]')
    assert len(re.findall(rb'/Type\s*/Page\b', pdf.read_bytes())) == 2
    archive = download('[data-publish=zip]')
    with ZipFile(archive) as bundle:
        assert bundle.namelist() == ['page-01.png', 'page-02.png']
        for n, size in zip(bundle.namelist(), [(640, 360), (1080, 1350)]):
            with Image.open(bundle.open(n)) as img:
                assert img.size == size and any(lo != hi for lo, hi in img.convert("RGB").getextrema())
    p.select_option('#format', 'Editable JSON')
    project = download('[data-a=export]')
    data = json.loads(project.read_text())
    assert data['version'] == 2 and len(data['pages']) == 2
    assert data['pages'][0]['canvas']['objects'][0]['layerName'] == 'QR code'
    click('Delete page')
    count('1 / 1')
    # Playwright stores downloads under extensionless UUIDs. Reopen with the browser's filename.
    p.set_input_files('#project', {'name': 'Field journal.json', 'mimeType': 'application/json',
                                   'buffer': project.read_bytes()})
    count('1 / 2')
    click('Share')
    p.check('.scope input')
    for mode in ['viewer', 'editor']:
        p.check('input[value='+mode+']')
        click('Create link')
        expect(find('.link-result')).to_be_visible(timeout=25000)
        url = p.get_by_label('Share link').input_value()
        packed = base64.urlsafe_b64decode(url.split('#studio-v1.')[1] + '===')
        payload = json.loads(gzip.decompress(packed))
        other = tab(url, 390)
        if mode == 'viewer':
            assert set(payload) == {'images', 'mode', 'name'} and len(payload['images']) == 2
            expect(other.locator('canvas')).to_have_count(0)
            expect(other.locator('.viewer-pages span')).to_have_text('1 / 2')
            other.keyboard.press('ArrowRight')
            expect(other.locator('.viewer-pages span')).to_have_text('2 / 2')
            expect(other.locator('.viewer img')).to_have_attribute('alt', 'Field journal · page 2')
        else:
            expect(other.locator('.page-list button')).to_have_count(2)
            other.click('.page-list button:nth-child(2)')
            expect(other.locator('#artboardInfo')).to_contain_text('7 layers')
        assert other.evaluate('document.documentElement.scrollWidth') <= 390
        other.close()
    click('Close sharing')
    print('Mixed-size PDF, PNG archive, project import and multi-page links passed.')

    p.click('.studio-download')
    p.select_option('#clipTime', '2')
    p.select_option('#clipStyle', 'Slide')
    p.select_option('#clipFrame', '1080x1080')
    if p.evaluate("typeof VideoEncoder !== 'undefined'"):
        movie = download('.make-video')
        if shutil.which('ffprobe'):
            info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-of', 'json',
                              '-show_streams', '-show_format', str(movie)]))
            stream, = info['streams']
            assert (stream['width'], stream['height']) == (1080, 1080)
            assert abs(float(info['format']['duration']) - 4) < .05
        p.click('.make-video')
        click('Cancel')
        expect(find('.notice')).to_have_text('Export cancelled.')
    else:
        p.click('.make-video')
        expect(find('.notice')).to_contain_text('WebCodecs')
    assert not errors, errors
    print('Browser publishing checks passed.')
    browser.close()
