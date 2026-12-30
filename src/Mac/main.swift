import AppKit
import WebKit
import AVFoundation
import UniformTypeIdentifiers
import ServiceManagement

typealias Message = [String:Any]

// Finder and CGEvent measure from the top left of the primary screen.
func desktopArea(_ frame:CGRect,_ top:CGFloat)->CGRect {
    CGRect(x:frame.minX,y:top-frame.maxY,width:frame.width,height:frame.height)
}
func screenIcons(_ points:[[Double]],_ area:CGRect)->[[Double]] {
    let w=Double(area.width),h=Double(area.height)
    return points.compactMap { p -> [Double]? in
        let x=p[0]-Double(area.minX),y=p[1]-Double(area.minY)
        guard x+38>0,y+50>0,x-38<w,y-30<h else {return nil}
        return [(x-38)/w,(y-30)/h,76/w,80/h]
    }
}

final class Desklive: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate, AVAudioPlayerDelegate {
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
    // Only the native open panel can grant an audio file. The two web views
    // receive opaque keys, never file paths or permission to play arbitrary URLs.
    private var stagedAudio = [String:String]()
    private var audioPlayer: AVAudioPlayer?
    private var audioTimer: Timer?
    private var currentSong = ""
    private var playbackState = "idle"
    private var savedAudio: [String:String] {
        settings["audioFiles"] as? [String:String] ?? [:]
    }
    private var publicSettings: Message {
        var copy=settings
        copy.removeValue(forKey:"audioFiles")
        return copy
    }
    private func localAudio(_ url:URL) -> Bool {
        guard url.isFileURL, url.path.hasPrefix("/"),url.path.count<=1024,
              ["mp3","wav","m4a","aac","flac"].contains(url.pathExtension.lowercased()),
              let values=try? url.resourceValues(forKeys:[.isRegularFileKey,.volumeIsLocalKey]) else {return false}
        return values.isRegularFile==true && values.volumeIsLocal==true
    }
    private func pickSongs(_ web:WKWebView) {
        guard let window=studio else {return}
        let panel=NSOpenPanel()
        panel.allowsMultipleSelection=true
        panel.canChooseDirectories=false
        panel.allowedContentTypes=["mp3","wav","m4a","aac","flac"].compactMap{UTType(filenameExtension:$0)}
        panel.beginSheetModal(for:window){[weak self,weak web] result in
            guard let self=self,let web=web,web===self.inspector,result == .OK else {return}
            var tracks=[Message]()
            for url in panel.urls.prefix(100) where self.localAudio(url) {
                let key=self.savedAudio.first(where:{$0.value==url.path})?.key ??
                    self.stagedAudio.first(where:{$0.value==url.path})?.key ??
                    UUID().uuidString.replacingOccurrences(of:"-",with:"").lowercased()
                if self.stagedAudio.count>=200 && self.stagedAudio[key]==nil {continue}
                self.stagedAudio[key]=url.path
                tracks.append(["id":key,"name":url.lastPathComponent])
            }
            self.send(web,["type":"songs","tracks":tracks])
        }
    }
    private func keepSongs(_ widgets:[Message]) -> [String:String] {
        var paths=[String:String]()
        let saved=savedAudio
        if let item=widgets.first(where:{$0["kind"] as? String=="music"}),let tracks=item["tracks"] as? [Message] {
            for entry in tracks.prefix(100) {
                if let key=entry["id"] as? String,let path=saved[key] ?? stagedAudio[key] {paths[key]=path}
            }
        }
        return paths
    }
    private func stopAudio(){
        audioTimer?.invalidate();audioTimer=nil
        audioPlayer?.delegate=nil;audioPlayer?.stop();audioPlayer=nil
        currentSong="";playbackState="idle"
    }
    private func musicReport(){
        guard let player=audioPlayer else {return}
        send(canvas,["type":"playback","id":currentSong,"state":playbackState,
                     "duration":player.duration,"position":player.currentTime])
    }
    private func musicError(_ id:String){
        stopAudio()
        send(canvas,["type":"playback","id":id,"state":"error"])
    }
    func audioPlayerDidFinishPlaying(_ player:AVAudioPlayer,successfully flag:Bool){
        guard player===audioPlayer else {return}
        audioTimer?.invalidate();audioTimer=nil
        playbackState=flag ? "ended" : "error"
        musicReport()
    }
    func audioPlayerDecodeErrorDidOccur(_ player:AVAudioPlayer,error:Error?){
        if player===audioPlayer {musicError(currentSong)}
    }
    private func musicCommand(_ data:Message){
        guard let op=data["op"] as? String else {return}
        if op=="stop" {stopAudio();return}
        guard let id=data["id"] as? String,id.count==32 else {return}
        func ratio(_ name:String) -> Double {min(1.0,max(0.0,data[name] as? Double ?? 0))}
        if op=="play" {
            if currentSong != id || audioPlayer == nil {
                stopAudio()
                guard let path=savedAudio[id],path.hasPrefix("/") else {musicError(id);return}
                let url=URL(fileURLWithPath:path)
                guard localAudio(url),let player=try? AVAudioPlayer(contentsOf:url) else {musicError(id);return}
                audioPlayer=player;player.delegate=self;currentSong=id
            }
            guard let player=audioPlayer else {return}
            if ratio("value")==1 {player.currentTime=0}
            player.volume=Float(ratio("volume"))
            guard player.play() else {musicError(id);return}
            playbackState="playing"
            audioTimer?.invalidate()
            audioTimer=Timer.scheduledTimer(withTimeInterval:0.35,repeats:true){[weak self] _ in self?.musicReport()}
            musicReport()
            return
        }
        guard currentSong==id,let player=audioPlayer else {return}
        switch op {
        case "pause":
            player.pause();audioTimer?.invalidate();audioTimer=nil;playbackState="paused";musicReport()
        case "seek":
            player.currentTime=ratio("value")*player.duration
            if playbackState=="ended" {playbackState="paused"}
            musicReport()
        case "gain":player.volume=Float(ratio("value"))
        default: break
        }
    }
    private final class Output {
        let window:NSWindow
        let web:WKWebView
        let area:CGRect
        var scene:Int
        var icons=[[Double]]()
        init(_ window:NSWindow,_ web:WKWebView,_ area:CGRect,_ scene:Int){
            self.window=window;self.web=web;self.area=area;self.scene=scene
        }
    }
    private var outputs=[Output]()
    private var startView:WKWebView?
    private var displayInfo:Message {
        let sizes=orderedScreens().map{[Int($0.frame.width),Int($0.frame.height)]}
        return ["type":"displays","sizes":sizes]
    }
    private func orderedScreens()->[NSScreen] {
        Array(NSScreen.screens.dropFirst()).sorted {
            if $0.frame.minX==$1.frame.minX {return $0.frame.maxY>$1.frame.maxY}
            return $0.frame.minX<$1.frame.minX
        }
    }
    private func outputConfig(_ display:Output)->Message {
        var cfg=publicSettings
        cfg["widgets"]=[Message]()
        cfg["photo"]=""
        cfg["index"]=display.scene
        return cfg
    }
    private func syncScreens(rebuild:Bool=false){
        guard !testing,let first=NSScreen.screens.first,wall != nil else {return}
        let options=settings["world"] as? Message
        let multi=options?["multi"] as? Bool==true
        let choices=options?["monitors"] as? [Int] ?? []
        var previous=outputs
        outputs=[]
        for (i,s) in orderedScreens().enumerated() where multi {
            let choice=i<choices.count ? choices[i] : -1
            if choice == -2 {continue}
            let idx=(0...10).contains(choice) ? choice : (settings["index"] as? Int ?? 0)
            let area=desktopArea(s.frame,first.frame.maxY)
            if !rebuild,let j=previous.firstIndex(where:{$0.area==area}){
                let found=previous.remove(at:j)
                found.scene=idx
                outputs.append(found)
                send(found.web,outputConfig(found))
                continue
            }
            let window=NSWindow(contentRect:s.frame,styleMask:.borderless,backing:.buffered,defer:false)
            window.level=wall.level
            window.collectionBehavior=wall.collectionBehavior
            window.ignoresMouseEvents=true;window.hasShadow=false;window.isReleasedWhenClosed=false
            let display=Output(window,makeView(window,editing:false,satellite:true),area,idx)
            outputs.append(display)
            window.orderFrontRegardless()
        }
        for old in previous {
            old.web.configuration.userContentController.removeScriptMessageHandler(forName:"desklive")
            old.web.stopLoading();old.window.close()
        }
        start=nil;startView=nil
        send(inspector,displayInfo)
        readIcons()
    }
    private func route(_ points:[[Double]]) {
        guard let first=NSScreen.screens.first else {return}
        layout(screenIcons(points,desktopArea(first.frame,first.frame.maxY)))
        for display in outputs {
            let icons=screenIcons(points,display.area)
            if display.icons != icons {
                display.icons=icons
                send(display.web,["type":"layout","icons":icons])
            }
        }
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
        let value:Message=["type":"state","paused":paused,"fps":eco ? 30 : 60]
        send(canvas,value)
        for display in outputs {send(display.web,value)}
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
        if finder { readIcons() } else { route([]) }
    }
    private func layout(_ icons:[[Double]]) {
        guard icons != last else { return }
        last=icons
        for web in [canvas,inspector] { send(web,["type":"layout","icons":last]) }
    }
    // Ask only for positions. No file names or paths enter the renderer.
    private func readIcons() {
        guard finder, !polling else {return}
        polling=true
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
                    if x.isFinite && y.isFinite {icons.append([x,y])}
                }
            } catch {}
            let answer=icons.sorted{$0[1]==$1[1] ? $0[0]<$1[0] : $0[1]<$1[1]}, success=ok
            DispatchQueue.main.async {
                self.polling=false
                guard self.finder else {return}
                if success { self.route(answer) }
                else {
                    self.finder=false;self.route([]);self.menu()
                    self.notice("Could not read icon positions. Check Automation permission for Finder, then choose Follow Finder icons again. Wallpapers still work without it.")
                }
            }
        }
    }
    private func makeView(_ window:NSWindow, editing:Bool,satellite:Bool=false)->WKWebView {
        let config=WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback=[]
        let scripts=config.userContentController
        scripts.add(self,name:"desklive")
        let size=wall.frame.size
        let options=editing ? "editor=1&aspect=\(size.width/size.height)" : (satellite ? "desktop=1&satellite=1" : "desktop=1")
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
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){
        if webView===canvas {stopAudio()}
        webView.reload()
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame,let web=message.webView, let data=message.body as? Message,
              let kind=data["type"] as? String else { return }
        let editing=web===inspector
        if !editing && web !== canvas {
            guard let display=outputs.first(where:{$0.web===web}) else {return}
            if kind=="ready" {
                send(web,outputConfig(display))
                send(web,["type":"layout","icons":display.icons])
                send(web,["type":"state","paused":paused,"fps":eco ? 30 : 60])
            }else if kind=="error" {display.window.orderOut(nil)}
            return
        }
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
                for(const index of [1,3,6]){
                    window.deskliveReceive({type:'settings',index,layout:1,widgets:[],world:{light:'night'}});
                    window.deskliveReceive({type:'tap',x:.51,y:.44});
                    draw(.04);
                    if(theme!==index || world.light!=="night" || el("lamps").hidden || gl && gl.getError()) return "failed";
                }
                const id='a'.repeat(32);
                window.deskliveReceive({type:'settings',index:6,layout:1,
                    widgets:[{kind:'music',tracks:[{id,name:'باران.wav'}]}]});
                window.deskliveReceive({type:'playback',id,state:'paused',duration:90,position:15});
                if(document.querySelector('.musicFace .trackName')?.textContent!=='باران' ||
                    document.querySelector('.musicFace .timeAt')?.textContent!=='0:15')return 'failed';
                return gl ? "WebGL 2" : "Canvas 2D";
                """
                web.callAsyncJavaScript(script,arguments:[:],in:nil,in:.page){ result in
                    switch result {
                    case .success(let value):
                        guard let mode=value as? String,["WebGL 2","Canvas 2D"].contains(mode) else {print("Mac scene failed");exit(4)}
                        print("Verified WKWebView desktop, koi, night lighting in Meadow, Forest, Desk, music widget and synthetic icon layout via "+mode)
                        exit(0)
                    case .failure(let err):print(err.localizedDescription);exit(5)
                    }
                }
                return
            }
            settings["startup"]=SMAppService.mainApp.status == .enabled
            if editing {send(web,["type":"fonts","names":NSFontManager.shared.availableFontFamilies.sorted()])}
            send(web,publicSettings)
            if editing {send(web,displayInfo)}
            if !last.isEmpty {send(web,["type":"layout","icons":last])}
            if !editing {state()}
        case "pickSongs" where editing: pickSongs(web)
        case "music" where web===canvas: musicCommand(data)
        case "settings" where editing:
            guard let idx=data["index"] as? Int,(0...10).contains(idx),let widgets=data["widgets"] as? [Message],widgets.count<=12 else {return}
            do {
                let on=(data["startup"] as? Bool)==true
                if on != (SMAppService.mainApp.status == .enabled) {
                    if on {try SMAppService.mainApp.register()} else {try SMAppService.mainApp.unregister()}
                }
                var cfg=data
                cfg["audioFiles"]=keepSongs(widgets)
                cfg["day"]=day
                try save(cfg);send(canvas,publicSettings);studio?.close();syncScreens()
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
            stagedAudio.removeAll();inspector=nil;studio=nil
        }
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool { openStudio();return true }
    private func tick(){
        if studio==nil,settings["daily"] as? Bool==true,let d=settings["day"] as? Int,d<day,let idx=settings["index"] as? Int {
            var next=settings;next["index"]=(idx+day-d)%11;next["day"]=day
            try? save(next); send(canvas,publicSettings);syncScreens()
        }
        if !paused { readIcons() }
    }
    func applicationDidChangeScreenParameters(_ notification:Notification) {
        guard !testing else {return}
        if let screen=NSScreen.screens.first {wall?.setFrame(screen.frame,display:true);syncScreens(rebuild:true)}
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
        guard NSWorkspace.shared.frontmostApplication?.bundleIdentifier=="com.apple.finder",
              let p=e.cgEvent?.location else {start=nil;return}
        guard let first=NSScreen.screens.first else {return}
        let output=outputs.first(where:{$0.area.contains(p)})
        let target:WKWebView=output?.web ?? canvas
        let area=output?.area ?? desktopArea(first.frame,first.frame.maxY)
        let x=(p.x-area.minX)/area.width,y=(p.y-area.minY)/area.height
        guard area.contains(p) else {start=nil;return}
        if e.type == .leftMouseDown {
            start=desktopPoint(p) ? p : nil;startView=target;drawing=false;return
        }
        guard let origin=start,startView===target else {start=nil;return}
        let distance=hypot(origin.x-p.x,origin.y-p.y)
        let idx=output?.scene ?? (settings["index"] as? Int ?? -1)
        if e.type == .leftMouseUp {
            if !drawing && distance<5 && desktopPoint(p) {send(target,["type":"tap","x":x,"y":y])}
            start=nil;startView=nil
        } else if !paused,idx==7 && distance>4 && e.timestamp-lastMove>0.012 {
            lastMove=e.timestamp
            send(target,["type":"ink","x":x,"y":y,"begin":!drawing,
                         "sx":(origin.x-area.minX)/area.width,"sy":(origin.y-area.minY)/area.height])
            drawing=true
        }
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        if !testing,let data=try? Data(contentsOf:profile), let cfg=try? JSONSerialization.jsonObject(with:data) as? Message { settings=cfg }
        if (settings["index"] as? Int ?? 0)>10 {settings["index"]=1;settings["day"]=day}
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
        syncScreens()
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
    let above=desktopArea(CGRect(x:-1200,y:1080,width:1200,height:840),1080)
    let icons=screenIcons([[-562,-390],[150,500]],above)
    guard above.minY == -840, icons.count==1, icons[0][0]==0.5, icons[0][1]==0.5 else {exit(3)}
    print("Verified local Studio, gallery, multi-display coordinates and themes")
    exit(0)
}
let app=NSApplication.shared
let controller=Desklive()
app.setActivationPolicy(.accessory)
app.delegate=controller
app.run()
