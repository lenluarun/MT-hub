"""Browser regression for handles, alignment, precise dimensions and both guides."""
import os
import sys
from playwright.sync_api import sync_playwright, expect

expect.set_options(timeout=20000)
origin = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3000').rstrip('/')
studio = origin + '/tools/photo-studio/'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'))
    errors = []

    def page(width, phone=False):
        tab = b.new_page(viewport={'width': width, 'height': 850}, is_mobile=phone, has_touch=phone)
        tab.set_default_timeout(25000)
        tab.on('pageerror', lambda error: errors.append(str(error)))
        return tab

    def center(node):
        r = node.bounding_box()
        return (r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)

    def corner(tab):
        return tab.locator('[data-grip=br]')

    def dimensions(tab):
        return tab.locator('.resize-layer summary').get_attribute('data-dimensions')

    p = page(1380)
    p.goto(studio)
    loc = p.locator
    expect(corner(p)).to_be_visible()
    initial = dimensions(p)
    for option in ('.75', '1.25', '1'):
        p.select_option('#viewZoom', option)
        expect(corner(p)).to_have_css('width', '17px')
    p.keyboard.press('?')
    expect(loc('.studio-guide')).to_be_visible()
    expect(loc('.guide-content details')).to_have_count(26)
    p.fill('.studio-guide input', 'handle color')
    loc('.guide-content summary').filter(has_text='Change handle').wait_for()
    loc('details[open] .open-guide-tool').click()
    expect(loc('.grip-settings')).to_be_visible()
    p.click('[data-tint=Pink]')
    p.check('[data-pref=large]')
    p.check('[data-pref=angles]')
    expect(corner(p)).to_have_css('width', '23px')
    expect(corner(p)).to_have_css('background-color', 'rgb(220, 0, 90)')
    p.reload()
    expect(corner(p)).to_have_css('width', '23px')
    x, y = center(corner(p))
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x-55, y-45, steps=5)
    expect(loc('.transform-meter')).to_contain_text('px')
    p.mouse.up()
    assert dimensions(p) != initial
    expect(loc('.transform-meter')).to_be_hidden()
    p.click('[data-open=Edit]')
    p.click('.resize-layer summary')
    p.fill('[aria-label="Layer width (px)"]', '450')
    p.get_by_role('button', name='Apply size').click()
    assert dimensions(p) == '450 × 350 px', dimensions(p)
    p.get_by_label('Keep proportions').uncheck()
    p.fill('[aria-label="Layer height (px)"]', '250')
    p.get_by_role('button', name='Apply size').click()
    assert dimensions(p) == '450 × 250 px'
    p.get_by_role('button', name='Rotate 90°').click()
    expect(p.get_by_label('Rotation (degrees)')).to_have_value('90')
    p.get_by_role('button', name='Fit to page').click()
    assert dimensions(p).startswith('1350 × '), dimensions(p)
    p.click('[data-a=undo]')
    expect(loc('.photo:not([inert])')).to_be_visible()
    p.click('.layer-name[aria-label="Mountain photograph"]')
    assert dimensions(p) == '450 × 250 px'
    print('Color, size, persistence, zoom, resize, fit, rotation and undo passed.')
    # Drag near the canvas center. Both guide lines should appear.
    p.get_by_role('button', name='Center', exact=True).click()
    x, y = center(loc('.upper-canvas'))
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x+20, y+15, steps=3)
    p.mouse.move(x+2, y+2)
    expect(loc('.guide-x')).to_be_visible()
    expect(loc('.guide-y')).to_be_visible()
    p.mouse.up()
    expect(loc('.guide-y')).to_be_hidden()
    p.get_by_label('Lock Mountain photograph', exact=True).click()
    expect(corner(p)).to_be_hidden()
    p.get_by_label('Unlock Mountain photograph', exact=True).click()
    expect(corner(p)).to_be_visible()
    print('Smart alignment, guide removal and transform lock passed.')
    p.close()

    m = page(390, True)
    m.goto(studio)
    expect(corner(m)).to_be_visible()
    touch = m.context.new_cdp_session(m)
    x, y = center(corner(m))
    for kind, offset in [('touchStart',0), ('touchMove',-15), ('touchMove',-33), ('touchEnd',0)]:
        points = [] if kind == 'touchEnd' else [{'x':x+offset,'y':y+offset,'id':1}]
        touch.send('Input.dispatchTouchEvent', {'type':kind,'touchPoints':points})
    expect(m.locator('.resize-layer summary')).not_to_have_attribute('data-dimensions',initial)
    m.locator('.studio-help').tap()
    expect(m.locator('.studio-guide')).to_be_visible()
    m.fill('.studio-guide input', 'precise')
    m.locator('details[open] .open-guide-tool').tap()
    expect(m.locator('.resize-layer input').first).to_be_visible()
    print('Mobile touch resize and guide shortcuts passed.')
    m.goto(origin+'/guide/')
    expect(m.locator('article')).to_have_count(42)
    m.fill('input[type=search]', 'smart guides')
    expect(m.locator('article:visible h3').first).to_contain_text('Align layers')
    m.fill('input[type=search]', 'UPI')
    expect(m.locator('article:visible h3').first).to_contain_text('UPI')
    m.fill('input[type=search]', '')
    expect(m.locator('article:visible')).to_have_count(42)
    assert m.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors, errors
    print('Searchable reference for all 17 tools passed.')
    b.close()
