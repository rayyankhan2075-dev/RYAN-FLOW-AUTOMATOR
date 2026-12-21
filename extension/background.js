chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true});
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(msg?.type!=="RYAN_FLOW_DOWNLOAD") return;
 (async()=>{try{
  const safe=String(msg.filename||"image.png").replace(/[\\/:*?"<>|]/g,"-");
  const folder=String(msg.folder||"RYAN FLOW OUTPUT").replace(/[\\/:*?"<>|]/g,"-");
  const id=await chrome.downloads.download({url:msg.url,filename:folder+"/"+safe,conflictAction:"uniquify",saveAs:false});
  reply({ok:true,id});
 }catch(e){reply({ok:false,error:e.message||String(e)});}})();return true;
});