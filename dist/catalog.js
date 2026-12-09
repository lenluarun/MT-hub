const groups=['All tools','Developer & AI','Media & Design','Business & Finance','Productivity'];
const mods=[
['receipt-builder','Receipt & Bill Generator','Design itemized receipts and invoices with your logo, tax rates, discounts, and payment details.',3,'BILL','<path d="M5 2h14v20l-3-2-4 2-4-2-3 2zM8 7h8M8 11h8m-8 4h4"/>'],
['photo-studio','Photo & Design Studio','Edit photos, compose layered designs, and export for social, print, or another editor.',2,'DESIGN','<rect x="2" y="3" width="20" height="17" rx="2"/><path d="m3 17 6-7 5 6 3-3 4 4"/><circle cx="16" cy="8" r="2"/>'],
['model-comparator','LLM Model Comparator','Compare model responses, speed, and latency across API endpoints.',1,'API','<path d="m7 7-5 5 5 5m10-10 5 5-5 5m-4-13-3 17"/>'],
['error-explainer','Stack Trace Explainer','Decode cryptic errors into plain-English causes and practical fixes.',1,'WEB','<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m6 9 3 3-3 3m6 0h5"/>'],
['env-vault','Environment Vault','Encrypt and restore project secrets locally with a single passphrase.',1,'LOCAL','<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>'],
['webhook-replay','Webhook Replay Sandbox','Inspect headers, verify signatures, and replay payloads to localhost.',1,'WEB','<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="m10 8-4 7m8-7 4 7m-10 3h8"/>'],
['alpha-cleaner','Background & Alpha Cleaner','Remove solid backgrounds and export clean, transparent images in batches.',2,'IMAGE','<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m4 16 5-5 4 4 3-3 5 5"/><circle cx="15" cy="8" r="2"/>'],
['silence-trimmer','Auto-Silence Trimmer','Identify quiet intervals in recordings and export an editing timeline.',2,'AUDIO','<path d="M2 11v2m4-7v12m4-16v20m4-15v10m4-13v16m4-10v4"/>'],
['svg-to-3d','SVG-to-3D Extruder','Turn vector paths into beveled 3D geometry and export a mesh.',2,'3D','<path d="m12 2 9 5v10l-9 5-9-5V7zm0 10 9-5m-9 5L3 7m9 5v10"/>'],
['thumbnail-preview','Thumbnail & Title Preview','Check mobile and desktop previews, title length, and image contrast.',2,'WEB','<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m10 8 6 4-6 4z"/>'],
['invoice-ocr','Receipt & GST Converter','Read supplier receipts with OCR and export a spreadsheet for review.',3,'OCR','<path d="M5 2h14v20l-3-2-4 2-4-2-3 2zm3 5h8m-8 4h8m-8 4h4"/>'],
['contract-scanner','Contract Red Flag Scanner','Find payment, ownership, and termination language in contracts.',3,'PDF','<path d="M5 2h10l4 4v16H5zM9 9h6m-6 4h6m-6 4h4"/>'],
['upi-qr','UPI Payment QR Generator','Create a printable payment QR with an amount and invoice reference.',3,'QR','<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h4v4h-7z"/>'],
['spreadsheet-cleaner','Spreadsheet Cleaner','Normalize phone numbers and dates, remove duplicates, and flag gaps.',3,'CSV','<rect x="2" y="4" width="20" height="16"/><path d="M2 9h20M8 9v11m7-11v11M2 14h20"/>'],
['lecture-notes','Lecture Timestamp Notes','Capture video links and code snippets in timestamped Markdown notes.',4,'NOTES','<path d="M4 3h16v18H4zm4 5h8m-8 4h8m-8 4h5"/>'],
['tab-bundler','Tab Session Bundler','Collect research links and notes into a shareable Markdown digest.',4,'LINKS','<rect x="2" y="6" width="17" height="15"/><path d="M6 3h16v14M2 10h17"/>'],
['job-tracker','Application Tracker','Save job descriptions, compare résumé keywords, and track applications.',4,'LOCAL','<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V4h8v3M2 12q10 5 20 0m-10 0v4"/>']
];
const $=s=>document.querySelector(s),svg=s=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>',esc=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
