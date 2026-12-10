"""Exercise both editors through their published routes and read their export files."""
import io
import json
import mimetypes
import os
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlparse
from zipfile import ZipFile

from PIL import Image
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1] / "dist"

def serve(route):
    path = root / urlparse(route.request.url).path.lstrip("/")
    if path.is_dir():
        path = path / "index.html"
    if path.is_file():
        route.fulfill(path=path, content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")
    else:
        route.fulfill(status=404, body="missing")

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    tmp = Path(tmp)
    logo = tmp / "business.png"
    Image.new("RGB", (128, 96), "#156766").save(logo)
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"), args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    context = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
    context.route("**/*", serve)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(12000)

    def panel(name):
        page.locator('[data-panel="'+name+'"]').click()

    def export(format_label, button, fmt):
        if format_label=="Design export format":
            panel("Export")
        page.get_by_label(format_label).select_option(fmt)
        try:
            with page.expect_download(timeout=20000) as download:
                page.get_by_role("button", name=button, exact=True).click()
        except Exception:
            print("Export status:", page.locator(".notice").inner_text(), flush=True)
            raise
        path = tmp / download.value.suggested_filename
        download.value.save_as(path)
        assert path.stat().st_size > 50
        print(button, fmt, path.stat().st_size, flush=True)
        return path

    page.goto("https://dev-use.test/tools/receipt-builder/")
    page.get_by_label("Business name").fill("Arunesh Studio")
    page.get_by_label("Business logo").set_input_files(logo)
    page.get_by_label("Description", exact=True).fill("Design work")
    page.get_by_label("Quantity").fill("2")
    page.get_by_label("Unit price").fill("100")
    page.get_by_label("Tax rate (%)").fill("18")
    page.get_by_role("button",name="Add line item").click()
    page.get_by_label("Description",exact=True).nth(1).fill("Print")
    page.get_by_label("Unit price").nth(1).fill("10")
    page.get_by_text("Taxes, payments & notes",exact=True).click()
    page.get_by_label("After-tax discount").fill("6")
    page.get_by_label("Amount received").fill("200")
    assert "240.00" in page.locator(".grand").inner_text()
    assert "40.00" in page.locator(".totals").inner_text()
    for fmt in ["PDF","PNG","JPEG","CSV","Excel (.xlsx)","HTML","Editable JSON"]:
        path = export("Receipt export format","Export",fmt)
        if fmt=="PDF": assert path.read_bytes().startswith(b"%PDF")
        if fmt in ["PNG","JPEG"]: assert Image.open(path).width>=760
        if fmt=="Excel (.xlsx)": assert "xl/workbook.xml" in ZipFile(path).namelist()
        if fmt in ["CSV","HTML"]: assert "Arunesh Studio" in path.read_text()
    page.reload()
    expect(page.get_by_label("Business name")).to_have_value("Arunesh Studio")
    page.get_by_label("Business name").fill("Other")
    page.locator("[data-load]").set_input_files(path)
    expect(page.get_by_label("Business name")).to_have_value("Arunesh Studio")
    page.goto("https://dev-use.test/tools/photo-studio/")
    expect(page.locator(".layerlist li")).to_have_count(6)
    page.locator("#replaceImage").set_input_files(logo)
    expect(page.locator(".notice")).to_have_text("Photo replaced.")
    panel("Looks")
    page.get_by_role("button",name="Monochrome",exact=True).click()
    expect(page.locator('[data-look="Monochrome"]')).to_have_attribute("aria-pressed","true")
    panel("Palette")
    page.get_by_role("button",name="Sample design colors").click()
    page.locator(".swatches button").first.click()
    panel("Text")
    page.get_by_role("button",name="Pull quote",exact=True).click()
    expect(page.get_by_label("Text content")).to_have_value("Pull quote")
    panel("Canvas")
    page.get_by_role("button",name="New blank design").click()
    page.get_by_label("Width (px)").fill("320")
    page.get_by_label("Height (px)").fill("240")
    page.get_by_role("button",name="Resize canvas").click()
    panel("Templates")
    page.locator('[data-template="1"]').click()
    panel("Text")
    page.get_by_role("button",name="Add text",exact=True).click()
    page.get_by_label("Text content").fill("Arunesh")
    page.get_by_label("Text content").press("Tab")
    page.locator("#images").set_input_files(logo)
    page.get_by_label("Crop width").fill("100")
    page.get_by_role("button",name="Apply crop").click()
    originals=page.locator(".layerlist li").count()
    page.get_by_text("Color grading & retouching",exact=True).click()
    page.get_by_label("Color preset").select_option("Sepia")
    page.get_by_role("button",name="Retouch photo pixels").click()
    page.get_by_label("Retouch brush surface").click(position={"x":15,"y":15})
    page.get_by_role("button",name="Apply retouch").click()
    page.get_by_role("button",name="Retouch photo pixels").wait_for()
    page.get_by_text("Outline, shadow & mask",exact=True).click()
    page.get_by_label("Layer mask").select_option("Ellipse")
    page.get_by_text("Position, alignment & blending",exact=True).click()
    page.get_by_label("Blend mode").select_option("multiply")
    page.get_by_role("button",name="Duplicate",exact=True).click()
    expect(page.locator(".layerlist li")).to_have_count(originals+1)
    count=page.locator(".layerlist li").count()
    page.get_by_role("button",name="Undo",exact=True).click()
    expect(page.locator(".layerlist li")).to_have_count(count-1)
    page.get_by_role("button",name="Redo",exact=True).click()
    expect(page.locator(".layerlist li")).to_have_count(count)
    for fmt in ["PNG","JPEG","WebP","SVG","PDF","TIFF","BMP","Layered PSD","Editable JSON"]:
        path = export("Design export format","Export design",fmt)
        if fmt in ["PNG","JPEG","WebP","TIFF","BMP","Layered PSD"]:
            with Image.open(path) as image:
                assert image.size==(320,240)
                if fmt=="Layered PSD": assert path.read_bytes().startswith(b"8BPS")
        if fmt=="Layered PSD": psd_file=path
        if fmt=="SVG": assert "<svg" in path.read_text()
        if fmt=="PDF": assert path.read_bytes().startswith(b"%PDF")
    exported=json.loads(path.read_text())
    image_layer=exported["canvas"]["objects"][-1]
    assert image_layer["clipPath"]["type"]=="Ellipse"
    assert image_layer["globalCompositeOperation"]=="multiply"
    assert image_layer["adjustments"]["look"]=="Sepia"
    page.reload()
    page.locator("#project").set_input_files(path)
    page.get_by_text("Project opened.",exact=True).wait_for()
    expect(page.locator(".layerlist li")).to_have_count(count)
    page.locator("#psdFile").set_input_files(psd_file)
    expect(page.locator(".layerlist li")).to_have_count(count+1)
    page.locator(".layerlist button").last.click()
    expect(page.get_by_label("Layer name",exact=True)).to_have_value("Background")
    page.get_by_role("button",name="Undo",exact=True).click()
    expect(page.locator(".layerlist li")).to_have_count(count)
    for width in [320,390,768,1200]:
        page.set_viewport_size({"width":width,"height":800})
        assert page.locator("body").evaluate("e=>e.scrollWidth<=e.clientWidth+1"),width
    fixture=tmp / "layer-test.psd"
    subprocess.run(["node","-e", """
      const {writePsdBuffer}=require('ag-psd'),fs=require('node:fs');
      const tile={width:4,height:4,data:new Uint8ClampedArray(64).fill(255)};
      fs.writeFileSync(process.argv[1],writePsdBuffer({width:100,height:100,children:[
        {name:'Art',children:[{name:'Hidden patch',left:12,top:20,hidden:true,opacity:.5,imageData:tile}]},
        {name:'Title',left:4,top:5,text:{text:'Edit me',style:{fontSize:8}},imageData:tile}
      ]}));
    """,str(fixture)],cwd=root.parent,check=True)
    page.set_viewport_size({"width":390,"height":844})
    page.locator("#psdFile").set_input_files(fixture)
    expect(page.locator(".layerlist li")).to_have_count(2)
    page.get_by_role("button",name="Title",exact=True).click()
    page.get_by_label("Text content").fill("Edited on mobile")
    page.get_by_label("Text content").press("Tab")
    page.get_by_label("Layer folder").fill("Design / Headings")
    page.get_by_label("Layer folder").press("Tab")
    page.get_by_text("Outline, shadow & mask",exact=True).click()
    page.get_by_label("Shadow blur",exact=True).fill("5")
    page.get_by_label("Shadow blur",exact=True).press("Tab")
    page.get_by_label("Outline width",exact=True).fill("2")
    page.get_by_label("Outline width",exact=True).press("Tab")
    page.get_by_label("Layer mask",exact=True).select_option("Ellipse")
    panel("Layers")
    page.get_by_label("Find layer").fill("Hidden patch")
    expect(page.locator(".layerlist li")).to_have_count(1)
    page.get_by_role("button",name="[Hidden] Art / Hidden patch",exact=True).click()
    panel("Layers")
    page.get_by_label("Find layer").fill("")
    panel("Edit")
    expect(page.get_by_label("Layer name",exact=True)).to_have_value("Hidden patch")
    saved=json.loads(export("Design export format","Export design","Editable JSON").read_text())
    patch,title=saved["canvas"]["objects"]
    assert patch["left"]==12 and patch["top"]==20 and not patch["visible"]
    assert abs(patch["opacity"]-.5)<.01 and title["text"]=="Edited on mobile"
    native=export("Design export format","Export design","Layered PSD")
    if target:=os.getenv("PSD_ROUNDTRIP_SAMPLE"):
        Path(target).write_bytes(native.read_bytes())
    subprocess.run(["node","-e", """
      const {readPsd}=require('ag-psd'),fs=require('node:fs'),assert=require('node:assert/strict');
      require('ag-psd').initializeCanvas(()=>{throw Error('Unexpected canvas allocation')},(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}));
      const psd=readPsd(fs.readFileSync(process.argv[1]),{useImageData:true,skipCompositeImageData:true,logMissingFeatures:true,log:console.log});
      const art=psd.children.find(x=>x.name==='Art'),head=psd.children.find(x=>x.name==='Design').children[0];
      assert.equal(head.name,'Headings');const text=head.children[0];
      assert.equal(text.text.text,'Edited on mobile');assert.equal(text.text.shapeType,'box');
      assert.ok(text.mask.imageData.data.some(v=>v===0));assert.ok(text.mask.imageData.data.some(v=>v===255));
      assert.equal(text.effects.dropShadow[0].size.value,5);assert.equal(text.effects.stroke[0].size.value,2);
      assert.equal(art.children[0].hidden,true);assert.ok(Math.abs(art.children[0].opacity-.5)<.01);
    """,str(native)],cwd=root.parent,check=True)
    page.locator("#psdFile").set_input_files(native)
    page.get_by_role("button",name="Design / Headings / Title",exact=True).click()
    expect(page.get_by_label("Text content")).to_have_value("Edited on mobile")
    expect(page.get_by_label("Shadow blur",exact=True)).to_have_value("5")
    page.get_by_role("button",name="Open tool navigation").click()
    expect(page.locator("#tool-drawer")).to_be_visible()
    page.locator("#tool-drawer").get_by_role("link",name="Receipt & Bill Generator").click()
    expect(page.get_by_label("Business name")).to_be_visible()
    page.goto("https://dev-use.test/")
    page.get_by_role("button",name="Open tool navigation").click()
    page.keyboard.press("Escape")
    expect(page.locator("#tool-drawer")).not_to_be_visible()
    assert not errors,errors
    print("Editor workflows and exports passed.",flush=True)
