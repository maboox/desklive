import AppKit
import WebKit
import ServiceManagement

typealias Message = [String:Any]

final class Desklive: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate {
    private let testing=CommandLine.arguments.contains("--test-wallpaper")
    private var item: NSStatusItem!
    private var wall: NSWindow!
    private var canvas: WKWebView!
    private var studio: NSWindow?
    private var inspector: WKWebView?
    private var paused = false
    private var eco = false
    private var monitor: Any?
    private var start: NSPoint?
    private var drawing = false
    private var lastMove = 0.0
    private var last: [[Double]] = []
    private var polling = false
    private var settings: Message = ["type":"settings","widgets":[],"index":0,"layout":1]
    private let profile = FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
        .appendingPathComponent("Desklive").appendingPathComponent("scene-v3.json")
    private let page = Bundle.main.url(forResource:"index",withExtension:"html")!
    private var finder: Bool {
        get { UserDefaults.standard.bool(forKey:"followFinder") }
        set { UserDefaults.standard.set(newValue,forKey:"followFinder") }
    }
    private var day: Int {
        let c = Calendar.current.dateComponents([.year,.month,.day],from:Date())
        var utc = Calendar.current
        utc.timeZone = TimeZone(secondsFromGMT:0)!
        return Int(utc.date(from:c)!.timeIntervalSince1970 / 86400)
    }
    private func notice(_ detail:String) {
        let a = NSAlert()
        a.messageText="Desklive"
        a.informativeText=detail
        a.runModal()
    }
    private func save(_ value:Message) throws {
        let bytes = try JSONSerialization.data(withJSONObject:value)
        guard bytes.count <= 1048576 else { throw CocoaError(.fileWriteOutOfSpace) }
        try FileManager.default.createDirectory(at:profile.deletingLastPathComponent(),withIntermediateDirectories:true)
        try bytes.write(to:profile,options:.atomic)
        settings=value
    }
    private func send(_ web: WKWebView?,_ message:Message) {
        web?.callAsyncJavaScript("window.deskliveReceive(value)",arguments:["value":message],in:nil,in:.page,completionHandler:nil)
    }
    private func state() {
        send(canvas,["type":"state","paused":paused,"fps":eco ? 30 : 60])
    }
    private func menu() {
        let list = NSMenu()
        func add(_ name:String,_ selector:Selector,_ key:String="",_ check:Bool=false) {
            let option=list.addItem(withTitle:name,action:selector,keyEquivalent:key)
            option.target=self
            option.state=check ? .on : .off
        }
        add("Open Desklive Studio…",#selector(openStudio),",")
        add("Follow Finder icons",#selector(toggleFinder),"",finder)
        add("Pause",#selector(togglePause),"",paused)
        add("Limit to 30 FPS",#selector(toggleRate),"",eco)
        list.addItem(.separator())
        add("Releases…",#selector(releases))
        add("Quit Desklive",#selector(quit),"q")
        item.menu=list
    }
    @objc func releases(){ NSWorkspace.shared.open(URL(string:"https://github.com/maboox/desklive/releases/latest")!) }
    @objc func quit(){ NSApp.terminate(self) }
    @objc func togglePause(){ paused.toggle(); state(); menu() }
    @objc func toggleRate(){ eco.toggle(); state(); menu() }
    @objc func toggleFinder(){
        finder.toggle();menu()
        if finder { readIcons() } else { layout([]) }
    }
    private func layout(_ icons:[[Double]]) {
        guard icons != last else { return }
        last=icons
        for web in [canvas,inspector] { send(web,["type":"layout","icons":last]) }
    }
    // Ask only for positions. No file names or paths enter the renderer.
    private func readIcons() {
        guard finder, !polling, let screen=NSScreen.screens.first else {return}
        polling=true
        let size=screen.frame.size
        DispatchQueue.global(qos:.utility).async {
            let job=Process(), pipe=Pipe()
            job.executableURL=URL(fileURLWithPath:"/usr/bin/osascript")
            job.arguments=["-e","tell application \"Finder\" to get desktop position of every item of desktop"]
            job.standardOutput=pipe
            job.standardError=FileHandle.nullDevice
            var icons=[[Double]](),ok=false
            do {
                try job.run()
                let data=pipe.fileHandleForReading.readDataToEndOfFile()
                job.waitUntilExit()
                ok=job.terminationStatus==0
                let pos=String(decoding:data,as:UTF8.self).split(separator:",").compactMap{Double($0.trimmingCharacters(in:.whitespacesAndNewlines))}
                for k in stride(from:0,to:pos.count-1,by:2) {
                    let x=pos[k], y=pos[k+1]
                    if x>=0 && y>=0 && x<size.width && y<size.height {
                        icons.append([(x-38)/size.width,(y-30)/size.height,76/size.width,80/size.height])
                    }
                }
            } catch {}
            let answer=icons.sorted{$0[1]==$1[1] ? $0[0]<$1[0] : $0[1]<$1[1]}, success=ok
            DispatchQueue.main.async {
                self.polling=false
                guard self.finder else {return}
                if success { self.layout(answer) }
                else {
                    self.finder=false;self.layout([]);self.menu()
                    self.notice("Could not read icon positions. Check Automation permission for Finder, then choose Follow Finder icons again. Wallpapers still work without it.")
                }
            }
        }
    }
    private func makeView(_ window:NSWindow, editing:Bool)->WKWebView {
        let config=WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback=[]
        let scripts=config.userContentController
        scripts.add(self,name:"desklive")
        let size=wall.frame.size
        let options=editing ? "editor=1&aspect=\(size.width/size.height)" : "desktop=1"
        scripts.addUserScript(WKUserScript(source:"window.deskliveOptions='\(options)'",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        let web=WKWebView(frame:window.contentView!.bounds,configuration:config)
        web.autoresizingMask=[.width,.height]
        web.navigationDelegate=self
        window.contentView=web
        web.loadFileURL(page,allowingReadAccessTo:page)
        return web
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
        decisionHandler(action.request.url?.standardizedFileURL==page.standardizedFileURL && action.targetFrame?.isMainFrame==true ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){ webView.reload() }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame,let web=message.webView, let data=message.body as? Message,
              let kind=data["type"] as? String else { return }
        let editing=web===inspector
        switch kind {
        case "ready":
            if testing {
                let script = """
                window.deskliveReceive({type:'settings',index:10,layout:1,widgets:[]});
                window.deskliveReceive({type:'layout',icons:[[.21,.13,.06,.08]]});
                draw(.05);
                const rendered = gl ? gl.getError() === 0 && !!scene.mesh :
                    ctx.getImageData(art.width>>1,art.height>>1,1,1).data[3] === 255;
                if(!rendered || scene.koi.length===0 || scene.pads.length!==1) return "failed";
                for(const index of [11,12,13]){
                    window.deskliveReceive({type:'settings',index,layout:1,widgets:[],world:{pet:true,light:'auto'}});
                    window.deskliveReceive({type:'tap',x:.51,y:.44});
                    draw(.04);
                    if(theme!==index || !world.pet || !underlay || gl && gl.getError()) return "failed";
                }
                return gl ? "WebGL 2" : "Canvas 2D";
                """
                web.callAsyncJavaScript(script,arguments:[:],in:nil,in:.page){ result in
                    switch result {
                    case .success(let value):
                        guard let mode=value as? String,["WebGL 2","Canvas 2D"].contains(mode) else {print("Mac scene failed");exit(4)}
                        print("Verified WKWebView desktop, koi, Railway, Rain, Zen and synthetic icon layout via "+mode)
                        exit(0)
                    case .failure(let err):print(err.localizedDescription);exit(5)
                    }
                }
                return
            }
            settings["startup"]=SMAppService.mainApp.status == .enabled
            if editing {send(web,["type":"fonts","names":NSFontManager.shared.availableFontFamilies.sorted()])}
            send(web,settings)
            if !last.isEmpty {send(web,["type":"layout","icons":last])}
            if !editing {state()}
        case "settings" where editing:
            guard let idx=data["index"] as? Int,(0...13).contains(idx),let widgets=data["widgets"] as? [Message],widgets.count<=12 else {return}
            do {
                let on=(data["startup"] as? Bool)==true
                if on != (SMAppService.mainApp.status == .enabled) {
                    if on {try SMAppService.mainApp.register()} else {try SMAppService.mainApp.unregister()}
                }
                var cfg=data
                cfg["day"]=day
                try save(cfg);send(canvas,settings);studio?.close()
            } catch {notice("Could not apply settings. Check Login Items in System Settings. "+error.localizedDescription)}
        case "cancel" where editing: studio?.close()
        case "workshop" where editing:
            let path=(data["share"] as? Bool)==true ? "/new?template=workshop.yml" : "?q=is%3Aissue%20in%3Atitle%20Workshop"
            if let link=URL(string:"https://github.com/maboox/desklive/issues"+path) { NSWorkspace.shared.open(link) }
        case "update" where editing: releases()
        case "feed":
            send(web,["type":"headlines","url":data["url"] as? String ?? "","items":[],"error":"RSS is unavailable in the Mac preview."])
        case "error":
            let reason=data["message"] as? String ?? "Could not render the scene."
            if testing {
                print("Mac rendering check: "+reason)
                exit(6)
            }
            notice(reason)
        default: break
        }
    }
    @objc func openStudio(){
        if studio==nil {
            let area=NSScreen.screens[0].visibleFrame
            let rect=NSRect(x:0,y:0,width:min(1370,area.width*0.9),height:min(880,area.height*0.9))
            let win=NSWindow(contentRect:rect,styleMask:[.titled,.resizable,.closable,.miniaturizable],backing:.buffered,defer:false)
            win.isReleasedWhenClosed=false
            win.minSize=NSSize(width:650,height:440);win.title="Desklive Studio";win.delegate=self
            win.center();studio=win;inspector=makeView(win,editing:true)
        }
        NSApp.activate(ignoringOtherApps:true)
        studio?.makeKeyAndOrderFront(nil)
    }
    func windowWillClose(_ notification:Notification) {
        if let window=notification.object as? NSWindow,window === studio {
            inspector?.configuration.userContentController.removeScriptMessageHandler(forName:"desklive")
            inspector=nil;studio=nil
        }
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool { openStudio();return true }
    private func tick(){
        if studio==nil,settings["daily"] as? Bool==true,let d=settings["day"] as? Int,d<day,let idx=settings["index"] as? Int {
            var next=settings;next["index"]=(idx+day-d)%14;next["day"]=day
            try? save(next); send(canvas,settings)
        }
        if !paused { readIcons() }
    }
    func applicationDidChangeScreenParameters(_ notification:Notification) {
        guard !testing else {return}
        if let screen=NSScreen.screens.first {wall?.setFrame(screen.frame,display:true);readIcons()}
    }
    // A Finder desktop gesture must start outside all ordinary windows.
    private func desktopPoint(_ p:CGPoint)->Bool {
        guard let windows=CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]] else {return false}
        for entry in windows {
            guard let bounds=entry[kCGWindowBounds as String] as? [String:Double],
                  let x=bounds["X"],let y=bounds["Y"],let w=bounds["Width"],let h=bounds["Height"] else {continue}
            if CGRect(x:x,y:y,width:w,height:h).contains(p) {return false}
        }
        return true
    }
    private func pointer(_ e:NSEvent) {
        guard !paused,NSWorkspace.shared.frontmostApplication?.bundleIdentifier=="com.apple.finder",
              let p=e.cgEvent?.location else {start=nil;return}
        let size=wall.frame.size,x=p.x/size.width,y=p.y/size.height
        guard x>=0,x<=1,y>=0,y<=1 else {start=nil;return}
        if e.type == .leftMouseDown {
            start=desktopPoint(p) ? p : nil;drawing=false;return
        }
        guard let origin=start else {return}
        let distance=hypot(origin.x-p.x,origin.y-p.y)
        if e.type == .leftMouseUp {
            if !drawing && distance<5 && desktopPoint(p) {send(canvas,["type":"tap","x":x,"y":y])}
            start=nil
        } else if [7,12,13].contains(settings["index"] as? Int ?? -1) && distance>4 && e.timestamp-lastMove>0.012 {
            lastMove=e.timestamp
            send(canvas,["type":"ink","x":x,"y":y,"begin":!drawing,"sx":origin.x/size.width,"sy":origin.y/size.height])
            drawing=true
        }
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        if !testing,let data=try? Data(contentsOf:profile), let cfg=try? JSONSerialization.jsonObject(with:data) as? Message { settings=cfg }
        item=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        item.button?.image=NSImage(systemSymbolName:"water.waves",accessibilityDescription:"Desklive")
        if item.button?.image==nil {item.button?.title="D"}
        menu()
        wall=NSWindow(contentRect:NSScreen.screens[0].frame,styleMask:.borderless,backing:.buffered,defer:false)
        wall.level=NSWindow.Level(rawValue:Int(CGWindowLevelForKey(.desktopWindow))+1)
        wall.collectionBehavior=[.canJoinAllSpaces,.stationary,.ignoresCycle]
        wall.ignoresMouseEvents=true;wall.hasShadow=false;wall.isReleasedWhenClosed=false
        canvas=makeView(wall,editing:false)
        if testing {
            wall.level = .normal
            wall.orderFrontRegardless()
            DispatchQueue.main.asyncAfter(deadline:.now()+60){print("WebKit startup timed out");exit(7)}
            return
        }
        wall.orderFrontRegardless()
        monitor=NSEvent.addGlobalMonitorForEvents(matching:[.leftMouseDown,.leftMouseDragged,.leftMouseUp]){[weak self] e in self?.pointer(e)}
        Timer.scheduledTimer(withTimeInterval:3.0,repeats:true){[weak self] _ in self?.tick()}
        tick()
        if !FileManager.default.fileExists(atPath:profile.path){openStudio()}
    }
}

if CommandLine.arguments.contains("--check") {
    let path=Bundle.main.url(forResource:"index",withExtension:"html")!
    let html=try String(contentsOf:path,encoding:.utf8)
    guard html.contains("deskliveReceive"),html.contains("data:image/jpeg;base64,"),html.contains("function koiGarden") else {exit(2)}
    print("Verified local Studio, gallery, desktop bridge and themes")
    exit(0)
}
let app=NSApplication.shared
let controller=Desklive()
app.setActivationPolicy(.accessory)
app.delegate=controller
app.run()
