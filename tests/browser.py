from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image, ImageDraw,ImageFont
from urllib.parse import urlparse
import mimetypes,math,wave,struct,json,tempfile,os
from io import BytesIO
root=Path(__file__).resolve().parents[1]/'dist'
fixture_dir=tempfile.TemporaryDirectory()
receipt=str(Path(fixture_dir.name)/'receipt.png')
recording=str(Path(fixture_dir.name)/'cut.wav')
def serve(r):
 if 'engine.test' in r.request.url:
  return r.fulfill(json={'choices':[{'message':{'content':'{"ok":true}'}}],'usage':{'completion_tokens':5}})
 if 'localhost' in r.request.url:return r.fulfill(status=200,body='received')
 p=root/urlparse(r.request.url).path.lstrip('/')
 if p.is_dir():p=p/'index.html'
 if p.is_file():r.fulfill(path=p,content_type=mimetypes.guess_type(p)[0] or 'application/octet-stream')
 else:r.fulfill(status=404,body='missing')
im=Image.new('RGB',(520,140),'white');ImageDraw.Draw(im).text((15,30),'ARUNESH STORE\nHSN 1234',font=ImageFont.truetype('DejaVuSans.ttf',30),fill='black');im.save(receipt)
with wave.open(recording,'wb') as w:
 w.setparams((1,2,8000,16000,'NONE',''));w.writeframes(b''.join(struct.pack('<h',int(4000*math.sin(i*.1)) if i<8000 else 0) for i in range(16000)))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':390,'height':844},accept_downloads=True);ctx.route('**/*',serve);p=ctx.new_page();errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def run(slug,fields,expect,files=None):
  p.goto('https://dev-use.test/tools/'+slug+'/');p.locator('dialog[open]').wait_for()
  for n,val in fields.items():
   elm=p.locator('form [name="'+n+'"]')
   if elm.evaluate('e=>e.tagName')=='SELECT':elm.select_option(val)
   else:elm.fill(val)
  if files:p.locator('input[type=file]').set_input_files(files)
  p.locator('.run').click();p.wait_for_function('!document.querySelector(".run").disabled',timeout=45000)
  msg=p.locator('#result').inner_text();assert expect in msg,(slug,msg);print(slug,'passed',flush=True)
 run('model-comparator',dict(prompt='hi',endpoints='https://engine.test/v1/chat/completions example',schema='{"type":"object"}'),'Schema passed')
 run('error-explainer',dict(trace='EADDRINUSE'),'port')
 run('env-vault',{'pass':'a test passphrase'},'project.env.vault',{'name':'.env','mimeType':'text/plain','buffer':b'KEY=hello'})
 def bytes_from_download():
  return bytes(p.locator('#result a').first.evaluate('async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer()))'))
 enc=bytes_from_download()
 run('env-vault',{'pass':'a test passphrase','mode':'Decrypt'},'Download .env',{'name':'test.vault','mimeType':'application/octet-stream','buffer':enc});assert bytes_from_download()==b'KEY=hello'
 run('webhook-replay',dict(body='{}',url='http://localhost:3000/webhook'),'200')
 run('alpha-cleaner',{},'Download',receipt);assert Image.open(BytesIO(bytes_from_download())).getpixel((0,0))[3]==0
 run('silence-trimmer',{},'silence-cut.xml',recording);assert b'<clipitem' in bytes_from_download()
 run('svg-to-3d',{},'extrusion.glb',{'name':'shape.svg','mimeType':'image/svg+xml','buffer':b'<svg xmlns="http://www.w3.org/2000/svg"><rect width="20" height="30"/></svg>'});assert bytes_from_download()[:4]==b'glTF'
 run('thumbnail-preview',{'title':'Mobile test'},'Desktop',receipt)
 run('invoice-ocr',{},'receipts.xlsx',receipt)
 run('contract-scanner',{},'Intellectual property',{'name':'terms.txt','mimeType':'text/plain','buffer':b'The intellectual property shall transfer upon payment.'})
 run('upi-qr',{'vpa':'shop@upi','name':'Test shop','amount':'1'},'payment-stand.png')
 run('spreadsheet-cleaner',{},'1 duplicate rows removed',{'name':'data.csv','mimeType':'text/csv','buffer':b'Phone,Date\n9876543210,23/04/2025\n9876543210,23/04/2025\n'});assert b'+919876543210' in bytes_from_download()
 run('lecture-notes',{'url':'https://youtu.be/example','note':'A sample note'},'lecture-notes.md')
 run('tab-bundler',{'title':'Research','tabs':'https://example.org Topic'},'tab-session.md')
 run('job-tracker',{'title':'Engineer','description':'TypeScript Python','resume':'Python'},'Application saved');assert 'typescript' in p.locator('#jobs').inner_text()
 for width,height in [(320,640),(390,844),(768,1024),(1200,900)]:
  p.set_viewport_size({'width':width,'height':height})
  p.goto('https://dev-use.test/')
  p.locator('a.launch').click()
  assert p.locator('.card').count()==17
  assert p.evaluate('document.documentElement.scrollWidth')==width
  p.locator('#query').fill('vault')
  assert p.locator('.card').count()==1
  p.locator('.book').click()
  p.locator('#navSave').click()
  assert p.locator('.card').count()==1
  p.locator('.book').click()
  assert p.locator('.card').count()==0
 assert not errors,errors
 print('All module checks passed.')
