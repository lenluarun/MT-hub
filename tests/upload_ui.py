"""File picker and local file handoff checks. Run npm run build first, then use Playwright and Pillow."""
from io import BytesIO
import mimetypes
import os
from pathlib import Path
from urllib.parse import urlparse

from PIL import Image
from playwright.sync_api import sync_playwright, expect

dist = Path(__file__).resolve().parents[1] / "dist"
site = "https://hub.test"


def serve(route):
    path = dist / urlparse(route.request.url).path.lstrip("/")
    if path.is_dir():
        path = path / "index.html"
    if not path.is_file():
        return route.fulfill(status=404)
    route.fulfill(path=path, content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")


def photo(name):
    data = BytesIO()
    Image.new("RGB", (50, 30), "#ee7257").save(data, format="PNG")
    return {"name": name + ".png", "mimeType": "image/png", "buffer": data.getvalue()}


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"), args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    ctx.route("**/*", serve)
    errors = []
    ctx.on("page", lambda p: p.on("pageerror", lambda err: errors.append(str(err))))
    page = ctx.new_page()
    page.goto(site)
    page.locator(".start-files input").set_input_files([photo("First"), photo("Second")])
    expect(page.locator("#tool-match")).to_be_visible()
    expect(page.locator(".matches a")).to_have_count(3)
    with ctx.expect_page() as tab:
        page.locator('.matches a[href*="alpha-cleaner"]').click()
    tool = tab.value
    expect(tool.locator(".pick-row")).to_have_count(2)
    expect(page.locator("#tool-match")).to_be_hidden()
    assert "#" not in tool.url
    assert tool.locator(".pick-preview img").first.evaluate("async i => {await i.decode();return i.naturalWidth}") == 50
    picker = tool.locator('form input[type=file]')
    picker.set_input_files(photo("Third"))
    expect(tool.locator(".pick-row")).to_have_count(3)
    tool.get_by_role("button", name="Remove Second.png").click()
    assert picker.evaluate("i => Array.from(i.files,f=>f.name)") == ["First.png", "Third.png"]
    picker.set_input_files({"name": "wrong.csv", "mimeType": "text/csv", "buffer": b"abc"})
    expect(tool.locator(".pick-status")).to_contain_text("wrong.csv")
    assert picker.evaluate("i => i.files.length") == 2
    tool.locator(".run").click()
    expect(tool.locator("#result .dl")).to_be_visible()
    tool.get_by_role("button", name="Clear selection").click()
    assert picker.evaluate("i => i.files.length") == 0
    expect(tool.locator(".pick-row")).to_have_count(0)
    expect(tool.locator("#result .dl")).to_have_count(0)
    tool.close()
    page.locator(".start-files input").set_input_files(photo("Landscape"))
    with ctx.expect_page() as tab:
        page.locator('.matches a[href*="photo-studio"]').click()
    studio = tab.value
    expect(studio.locator("#artboardInfo")).to_have_text("50 × 30 px · 1 layer")
    expect(studio.locator("#designName")).to_have_value("Landscape")
    studio.locator("#images").set_input_files(photo("Layer"))
    expect(studio.locator("#artboardInfo")).to_have_text("50 × 30 px · 2 layers")
    studio.close()
    page.goto(site + "/tools/receipt-builder/")
    page.locator(".pick-zone input").set_input_files(photo("Business"))
    expect(page.locator(".paperhead img").first).to_be_attached()
    page.goto(site + "/tools/contract-scanner/")
    page.locator(".file-area").evaluate("""area => {
        const transfer = new DataTransfer();
        transfer.items.add(new File(["Intellectual property clause"],"terms.txt",{type:"text/plain"}));
        area.dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:transfer}));
    }""")
    expect(page.locator(".pick-row")).to_contain_text("terms.txt")
    page.locator(".run").click()
    expect(page.locator("#result")).to_contain_text("Intellectual property")
    page.goto(site + "/tools/photo-studio/")
    page.wait_for_selector(".photo:not([inert]) .pick-quick")
    with page.expect_file_chooser() as choice:
        page.locator(".pick-quick").click()
    choice.value.set_files(photo("Mountains"))
    expect(page.locator("#artboardInfo")).to_contain_text("7 layers")
    for slug in ["", "tools/alpha-cleaner/", "tools/receipt-builder/", "tools/photo-studio/"]:
        page.goto(site + "/" + slug)
        if slug:
            page.locator("label.pick-zone").first.wait_for(state="attached")
        for width in [320, 390, 768, 1280]:
            page.set_viewport_size({"width":width,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth") <= width, (slug,width)
    assert not errors, errors
    browser.close()
    print("Picker, file transfers, previews, removals, drag and drop, imports and widths passed.")
