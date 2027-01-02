"""Verify local fonts, editable template layers, stickers and the project library."""
import os,sys
from playwright.sync_api import sync_playwright, expect

site = (sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:3000").rstrip("/")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"),args=['--no-sandbox'])
    page = browser.new_page(viewport={"width":1390,"height":860})
    page.set_default_timeout(12000)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(site+"/tools/photo-studio/")
    loc=page.locator
    def panel(name):
        loc('[data-panel="'+name+'"]').click()
    def shot(label):
        if 'SCREEN_DIR' in os.environ:
            page.screenshot(path=os.environ['SCREEN_DIR']+'/'+label+'.jpg',quality=80)
    loc(".photo:not([inert]) .live-launch").wait_for()
    assert loc(".template-card").count()==36
    loc(".categories").get_by_text('New',exact=True).click()
    assert loc(".template-card:visible").count()==16
    for card in loc(".template-card:visible").all():
        card.scroll_into_view_if_needed()
        card.locator(".rendered canvas").wait_for()
    loc(".controls").evaluate('e=>e.scrollTop=0')
    shot('gallery')
    loc('[data-template="27"]').click()
    expect(loc('#designName')).to_have_value('Birthday wishes')
    panel("Text")
    assert loc('[data-font]').count()==25
    assert page.evaluate("""async()=>{await document.fonts.ready;const fonts=Array.from(document.fonts).filter(f=>f.status==='loaded');return fonts.length}""")>=18
    loc('[data-font="Pacifico"]').click()
    panel("Edit")
    expect(page.get_by_label('Font',exact=True)).to_have_value("Pacifico")
    panel("Stickers")
    expect(loc('.sticker-grid button')).to_have_count(36)
    shot('stickers')
    loc('[aria-label="Add Happy sticker"]').click()
    expect(loc(".layerlist .selected")).to_contain_text('Happy sticker')
    expect(loc('.draft-status')).to_have_text('Draft saved')
    loc('.open-library').click()
    loc('.save-draft').click()
    expect(loc('.open-project').first).to_be_visible()
    page.reload()
    loc('.open-library').click()
    loc('.open-project').first.click()
    expect(loc('.layerlist')).to_contain_text('Happy sticker')
    expect(loc('#designName')).to_have_value('Birthday wishes')
    print('Reopened draft with sticker')
    for width in (320,390,768,930,1100,1200,1440):
        page.set_viewport_size(dict(width=width,height=845))
        panel('Stickers')
        if width==390:
            loc('.tray-grow').click()
            shot('mobile')
        widths=page.evaluate("""()=>[document.documentElement.scrollWidth,...['.studio-bar','.controls','.toolbar'].map(s=>{const e=document.querySelector(s);return e.scrollWidth-e.clientWidth})]""")
        print(width,widths)
        assert widths[0]<=width and widths[1]<=1
    loc('.live-launch').click()
    shot('collaborate')
    assert not errors,errors
    browser.close()
    print('36 template cards, 25 font options, 36 sticker choices and local autosave passed')

