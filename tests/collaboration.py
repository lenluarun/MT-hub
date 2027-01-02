"""End-to-end test for an explicitly supplied deployed Studio origin, using temporary sample artwork."""
import os,sys
from playwright.sync_api import sync_playwright, expect

base=sys.argv[1].rstrip('/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"),args=['--no-sandbox'])
    errors=[]
    def new(url,width):
        page=b.new_page(viewport={'width':width,'height':880})
        page.set_default_timeout(17500)
        page.on('pageerror',lambda e:errors.append(str(e)[:145]))
        page.on('response',lambda r:print('API',r.request.method,r.status,flush=True) if '/api/rooms' in r.url else None)
        page.goto(url,wait_until='domcontentloaded')
        return page
    def add(page,name):
        page.locator('[data-panel=Elements]').click()
        page.locator('[data-shape="'+name+'"]').click()
    def revision(page):
        return int(page.locator('.photo').get_attribute('data-revision') or 0)
    def wait(page,n):
        page.wait_for_function('n=>Number(document.querySelector(".photo").dataset.revision)>=n',arg=n)
    a=new(base+'/tools/photo-studio/',1390)
    try:
        a.locator('.live-launch').click()
        a.locator('.start-room').click()
        a.locator('.copy-room input').first.wait_for()
        edit=a.get_by_label('Editor link',exact=True).input_value()
        view=a.get_by_label('Viewer link',exact=True).input_value()
        assert edit!=view
        a.get_by_label('Close collaboration').click()
        e=new(edit,1180)
        v=new(view,390)
        e.locator('.live-room').wait_for()
        v.locator('.live-viewer img').wait_for()
        assert v.locator('canvas').count()==0
        expect(e.locator('.layerlist li')).to_have_count(6)
        expect(a.locator('.live-launch')).to_have_attribute('data-people','3',timeout=12000)
        print('three live participants',flush=True)
        original=v.locator('.live-viewer img').get_attribute('src')
        add(a,'heart')
        wait(e,2)
        wait(v,2)
        assert original!=v.locator('.live-viewer img').get_attribute('src')
        expect(e.locator('.layerlist li')).to_have_count(7)
        add(e,'star')
        wait(a,3)
        expect(a.locator('.layerlist li')).to_have_count(8)
        print('bidirectional editing and viewer update',flush=True)
        # Two unacknowledged edits from the same revision must both survive.
        for page in [e,a]:
            page.locator('[data-panel=Elements]').click()
        a.locator('[data-shape=arrow]').evaluate('b=>b.click()')
        e.locator('[data-shape=bloom]').evaluate('b=>b.click()')
        for page in [a,e]:
            expect(page.locator('.layerlist li')).to_have_count(10,timeout=22000)
            expect(page.locator('.live-launch span')).to_have_text('Live · Saved')
        wait(v,5)
        e.reload()
        expect(e.locator('.layerlist li')).to_have_count(10)
        expect(e.locator('.live-launch')).to_have_attribute('data-people','3')
        print('concurrent additions and cloud recovery',revision(e),flush=True)
        # Hold an editor's save while the other editor changes the very same field.
        held=[]
        def hold(route):
            if route.request.method=='PUT' and not held:
                held.append(route)
            else:
                route.continue_()
        e.route('**/api/rooms?*',hold)
        with e.expect_request(lambda req: req.method=='PUT' and '/api/rooms' in req.url):
            e.fill('#designName','Studio cover')
            e.locator('#designName').blur()
        a.fill('#designName','Another cover')
        wait(a,6)
        expect(a.locator('#designName')).to_be_focused()
        a.locator('#designName').blur()
        held[0].continue_()
        e.get_by_role('button',name='Keep mine').click()
        wait(a,7)
        wait(v,7)
        expect(a.locator('#designName')).to_have_value('Studio cover')
        expect(v.locator('.viewer-bar strong')).to_have_text('Studio cover')
        print('autosave while typing and explicit conflict resolution passed',flush=True)
        assert v.evaluate("""async()=>{const u='/api/rooms?id='+new URLSearchParams(location.search).get('room');
          const headers={Authorization:'Bearer '+location.hash.split('.')[1]};
          const r=await fetch(u,{headers});
          const payload=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
          if('pages' in payload||r.headers.get('X-Viewer-Key')||!payload.images?.length)return false;
          return (await fetch(u,{method:'PUT',headers,body:'bad'})).status===403;
        }""")
        assert not errors,errors
        a.on('dialog',lambda d:d.accept())
        a.locator('.live-launch').click()
        a.locator('.room-end').click()
        expect(v.locator('h2')).to_contain_text('ended')
        print('viewer isolation, server write denial and owner revocation passed',flush=True)
    finally:
        print('UI',a.locator('.room-feedback').all_text_contents(),errors,flush=True)
        # Clean up a room even after a failed assertion. Never log link keys.
        a.evaluate("""async()=>{const id=new URLSearchParams(location.search).get('room');
          const token=JSON.parse(localStorage.getItem('mt.owner.'+id))?.key;
          if(token)await fetch('/api/rooms?id='+id,{method:'DELETE',headers:{Authorization:'Bearer '+token}})}""")
        b.close()

