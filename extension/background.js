// Open RYAN FLOW AUTOMATOR in Chrome Side Panel
chrome.sidePanel.setPanelBehavior({
  openPanelOnActionClick: true
});


chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(message?.action!=="RYAN_DOWNLOAD_IMAGE") return;
  (async()=>{
    try{
      if(!message.url||!/^https?:/i.test(message.url)) throw new Error("Image URL is not a direct HTTP(S) URL.");
      const clean=s=>String(s||"").replace(/[\\\\/:*?"<>|]/g,"-").trim();
      const folder=clean(message.folder)||"RYAN FLOW OUTPUT";
      const filename=clean(message.filename)||"image.png";
      const id=await chrome.downloads.download({url:message.url,filename:folder+"/"+filename,conflictAction:"uniquify",saveAs:false});
      sendResponse({ok:true,downloadId:id});
    }catch(e){sendResponse({ok:false,error:e.message||String(e)});}
  })();
  return true;
});
