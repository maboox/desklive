using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Timer = System.Windows.Forms.Timer;

namespace Desklive;

internal static class Program
{
    internal static readonly string Page = Path.Combine(AppContext.BaseDirectory, "Beach", "index.html");
    [STAThread]
    private static int Main(string[] args)
    {
        if (!File.Exists(Page)) return 2;
        if (Array.Exists(args, x => x == "--check")) return Headlines.Check() && Updates.Check() && Wallpaper.CheckStartup() && LocalMusic.Check() && Wallpaper.CheckDisplays() ? 0 : 3;
        if (Array.Exists(args, x => x == "--verify-latest")) return Updates.VerifyLatest().GetAwaiter().GetResult();
        ApplicationConfiguration.Initialize();
        string? installer;
        using (var mutex = new Mutex(true, @"Local\Desklive.Cayo", out bool first))
        {
            if (!first) return 0;
            bool preview=Array.Exists(args,x=>x=="--preview");
            // Explorer may not yet own the icon list when the login item runs.
            // Wait before constructing the full-screen form so it never flashes
            // over the user's applications during sign-in.
            bool login=Array.Exists(args,x=>x=="--startup");
            var desktop=preview ? default : Shell.WaitForDesktop(login ? 75_000 : 9_000,login);
            using var wall = new Wallpaper(preview,desktop);
            Application.Run(wall);
            installer=wall.PendingUpdate;
            mutex.ReleaseMutex();
        }
        // Inno Setup checks the app mutex. Start it only after the wallpaper has shut down.
        if (installer!=null)
        {
            try
            {
                var info=new ProcessStartInfo(installer) { UseShellExecute=false, WorkingDirectory=Path.GetDirectoryName(installer)! };
                info.ArgumentList.Add("/DIR="+Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory));
                Process.Start(info);
            }
            catch(Exception)
            {
                MessageBox.Show("Setup could not start. Reopen Desklive and try the update again.","Desklive");
                return 4;
            }
        }
        return 0;
    }
}

internal sealed partial class Wallpaper : Form
{
    private readonly LocalMusic music;
    private readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0,132,161) };
    private readonly NotifyIcon tray = new() { Text = "Desklive · Beach", Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application };
    private readonly Timer timer = new() { Interval = 16 };
    private readonly ToolStripMenuItem pause = new("Pause") { CheckOnClick = true };
    private readonly ToolStripMenuItem eco = new("Limit to 30 FPS") { CheckOnClick = true };
    private Rectangle screen = Screen.PrimaryScreen!.Bounds;
    private Shell.Desktop desktop;
    private readonly string settingsFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Desklive","scene-v3.json");
    private sealed record Settings(int index, int style, int layout, JsonElement[] widgets, int view=0,
        JsonElement[]? counts=null, bool daily=false, bool startup=false, int day=0, string season="plumeria", string drift="match", string photo="", string penColor="#207da0", int penSize=5, bool rainbow=false, bool drawInk=true, JsonElement? world=null, System.Collections.Generic.Dictionary<string,string>? audioFiles=null)
    {
        public string type => "settings";
        public bool Valid() => view is 0 or 1 && index is >= 0 and <= 13 && (counts==null || counts.Length<=15) && (string.IsNullOrEmpty(photo) || (photo.Length<350000 && photo.StartsWith("data:image/jpeg;base64,", StringComparison.Ordinal))) && style is 0 or 1 && layout is >= 0 and <= 2 &&
            widgets is { Length: <= 12 } && Array.TrueForAll(widgets,w => w.ValueKind == JsonValueKind.Object);
    }
    private Settings settings = new(0,0,2,[]);
    private readonly string[] themes = ["Beach","Meadow","Ocean","Forest","Old Map","City","Desk","Ink Parade","Ball Pit","Lantern Run","Koi Garden","Miniature Railway","Rainy Window","Zen Garden"];
    private readonly ToolStripMenuItem themeMenu = new("Theme");
    private readonly ToolStripMenuItem viewMenu = new("Beach view");
    private readonly ToolStripMenuItem styleMenu = new("Beach water");
    private readonly ToolStripMenuItem coastMenu = new("Beach layout");
    internal string? PendingUpdate { get; private set; }
    private readonly ToolStripMenuItem updateMenu = new("Check for updates…");
    private readonly CancellationTokenSource lifetime = new();
    private Form? editor;
    private CoreWebView2? editorCore;
    private bool preview, ready, blocked, scanning, pressed, stopping;
    private long nextScan, nextAttach;
    private Point? inkStart;
    private Point lastInk;
    private bool inStroke;
    private string? lastLayout;

    internal Wallpaper(bool preview, Shell.Desktop initial)
    {
        music=new LocalMusic(Send);
        this.preview = preview;desktop=initial;
        Text = "Desklive · Beach";
        BackColor = Color.FromArgb(0,132,161);
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ShowInTaskbar = false;
        Bounds = screen;
        var menu = new ContextMenuStrip();
        try
        {
            if (File.Exists(settingsFile) && new FileInfo(settingsFile).Length <= 1048576 &&
                JsonSerializer.Deserialize<Settings>(File.ReadAllText(settingsFile)) is { } saved && saved.Valid())
                settings=saved;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException) { }
        settings=Advance(settings with { startup=AtSignIn() });
        Icon=tray.Icon;
        menu.Items.Add("Open Desklive Studio…", null, (_,_) => OpenEditor());
        tray.DoubleClick += (_,_) => OpenEditor();
        void AddChoices(ToolStripMenuItem group, string[] labels, Func<int,Settings> change)
        {
            for (int i=0; i<labels.Length; i++)
            {
                int choice=i;
                group.DropDownItems.Add(labels[i],null,(_,_) =>
                {
                    if (editor != null) { OpenEditor();return; }
                    Save(change(choice));
                });
            }
            menu.Items.Add(group);
        }
        AddChoices(themeMenu,themes,i=>settings with { index=i });
        AddChoices(viewMenu,["Tide pool","Archipelago"],i=>settings with { view=i });
        AddChoices(styleMenu,["Plumeria","Jade ink"],i=>settings with { style=i });
        AddChoices(coastMenu,["Left coast","Islands only","Right coast"],i=>settings with { layout=i });
        ApplySettings();
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(pause);
        menu.Items.Add(eco);
        menu.Items.Add("Open interactive preview", null, (_,_) =>
            Process.Start(new ProcessStartInfo(Program.Page) { UseShellExecute = true }));
        menu.Items.Add("Refresh icon positions", null, (_,_) => { lastLayout = null; nextScan = 0; });
        updateMenu.Click+=(_,_)=>_=CheckForUpdates();
        menu.Items.Add(updateMenu);
        menu.Items.Add("Exit Desklive", null, (_,_) => Close());
        tray.ContextMenuStrip = menu;
        pause.CheckedChanged += (_,_) => State();
        eco.CheckedChanged += (_,_) => State();
        timer.Tick += TickDesktop;
        FormClosed += (_,_) =>
        {
            stopping = true;
            CloseOutputs();music.Dispose();lifetime.Cancel();
            editor?.Close();timer.Dispose();tray.Visible=false;tray.Dispose();menu.Dispose();
        };
    }

    protected override bool ShowWithoutActivation => !preview;

    protected override async void OnLoad(EventArgs args)
    {
        base.OnLoad(args);
        try
        {
            if (!preview)
            {
                if (!Shell.Attach(Handle, desktop, screen))
                {
                    preview = true;
                    Text += "  ·  Preview only (Explorer desktop layer unavailable)";
                }
            }
            if (preview)
            {
                ShowInTaskbar = true;
                FormBorderStyle = FormBorderStyle.Sizable;
                Bounds = new Rectangle(screen.X+screen.Width/10,screen.Y+screen.Height/10,
                    screen.Width*4/5,screen.Height*4/5);
            }
            else tray.Visible = true;
            Controls.Add(web);
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Desklive","WebView2");
            var env = await CoreWebView2Environment.CreateAsync(null,folder, new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
            if (stopping) return;
            await web.EnsureCoreWebView2Async(env);
            if (stopping) return;
            var core = web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.NewWindowRequested += (_,e) => e.Handled = true;
            var page = new Uri(Program.Page).AbsoluteUri + (preview ? "" : "?desktop=1");
            core.NavigationStarting += (_,e) => e.Cancel = e.Uri != page;
            core.WebMessageReceived += (_,e) =>
            {
                if (preview || stopping || e.Source != page) return;
                using var msg = JsonDocument.Parse(e.WebMessageAsJson);
                var root = msg.RootElement;
                switch (root.GetProperty("type").GetString())
                {
                    case "music":
                        music.Handle(root,settings.audioFiles);break;
                    case "openArticle":
                        OpenArticle(root);break;
                    case "feed":
                        _=ReplyToFeed(core,root,false);break;
                    case "ready":
                        music.Stop();ready=true;lastLayout=null;nextScan=0;ApplySettings();State();timer.Start();break;
                    case "error":
                        Fail(root.GetProperty("message").GetString() ?? "WebGL error");break;
                }
            };
            core.NavigationCompleted += (_,e) => { if (!e.IsSuccess) Fail("Couldn't load the wallpaper: " + e.WebErrorStatus); };
            core.Navigate(page);
        }
        catch (WebView2RuntimeNotFoundException) { Fail("Install Microsoft Edge WebView2 Runtime, then restart Desklive."); }
        catch (Exception ex) { Fail(ex.Message); }
    }

    private void Fail(string message)
    {
        if (stopping || IsDisposed) return;
        stopping = true; timer.Stop();
        BeginInvoke((Action)(() => { MessageBox.Show(message,"Desklive",MessageBoxButtons.OK,MessageBoxIcon.Warning);Close(); }));
    }

    private void Send(string json)
    {
        if (!stopping && ready && !IsDisposed) web.CoreWebView2.PostWebMessageAsJson(json);
    }
    private void ApplySettings()
    {
        static void Check(ToolStripMenuItem menu,int selected)
        {
            for (int j=0; j<menu.DropDownItems.Count; j++)
                ((ToolStripMenuItem)menu.DropDownItems[j]).Checked=j==selected;
        }
        Check(themeMenu,settings.index); Check(viewMenu,settings.view); Check(styleMenu,settings.style); Check(coastMenu,settings.layout);
        viewMenu.Enabled=coastMenu.Enabled=styleMenu.Enabled=settings.index==0;
        foreach(var key in new System.Collections.Generic.List<string>(articles.Keys))
            if (!Array.Exists(settings.widgets,w=>OwnsFeed(w,key)))articles.Remove(key);
        tray.Text="Desklive · "+themes[settings.index];
        Send(JsonSerializer.Serialize(settings with {audioFiles=null}));
        SyncDisplays(true);
    }

    private const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
    private static string LaunchCommand => "\""+Application.ExecutablePath+"\" --startup";
    private static bool Matches(string? raw)
    {
        if (raw is null) return false;
        string cmd=raw.Trim();
        if (cmd.EndsWith(" --startup",StringComparison.OrdinalIgnoreCase))
            cmd=cmd[..^10].TrimEnd();
        return string.Equals(cmd.Trim('"'),Application.ExecutablePath,StringComparison.OrdinalIgnoreCase);
    }
    internal static bool CheckStartup() => Matches(LaunchCommand) && Matches("\""+Application.ExecutablePath+"\"")
        && !Matches(LaunchCommand+" --preview") && !Matches("wrong.exe");
    private static string? AtLoginCommand()
    {
        using var key=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(RunKey);
        return key?.GetValue("Desklive") as string;
    }
    private static bool AtSignIn()
    {
        try { return Matches(AtLoginCommand()); }
        catch (Exception ex) when (ex is System.Security.SecurityException or IOException or UnauthorizedAccessException) { return false; }
    }
    private static void SetSignIn(string? cmd)
    {
        using var key=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(RunKey,true);
        if (cmd!=null) key.SetValue("Desklive",cmd);
        else key.DeleteValue("Desklive",false);
        if (!string.Equals(key.GetValue("Desklive") as string,cmd,StringComparison.Ordinal))
            throw new IOException("Windows did not save the sign-in entry.");
    }

    private static int Today => DateOnly.FromDateTime(DateTime.Now).DayNumber;
    private static Settings Advance(Settings value)
    {
        int now=Today;
        int n=value.daily && value.day>0 && now>value.day ? (now-value.day)%14 : 0;
        return value with { day=now, index=(value.index+n)%14 };
    }

    private readonly System.Collections.Generic.Dictionary<string,Headlines.Packet> articles=new();
    private Point? dragOrigin;
    private long clickStamp, lastOpen, pointerDownAt;
    private int clickNumber;

    private static bool OwnsFeed(JsonElement w,string url)
    {
        if(!w.TryGetProperty("kind",out var kind)||kind.ValueKind!=JsonValueKind.String||kind.GetString()!="feed")return false;
        if(!w.TryGetProperty("url",out var field)||field.ValueKind!=JsonValueKind.String)return false;
        return Array.Exists(field.GetString()!.Split('\n',StringSplitOptions.TrimEntries|StringSplitOptions.RemoveEmptyEntries),line=>line==url);
    }

    // Only the most recent, short, un-dragged desktop click can open a fetched article.
    private void OpenArticle(JsonElement root)
    {
        long now=Environment.TickCount64;
        if (clickStamp==0 || now-clickStamp>1800 || now-lastOpen<750 || root.GetProperty("click").GetInt32()!=clickNumber)return;
        clickStamp=0;
        var url=root.GetProperty("url").GetString();
        var link=root.GetProperty("link").GetString();
        if(url==null||link==null||!articles.TryGetValue(url,out var packet)||
           !Array.Exists(settings.widgets,w=>OwnsFeed(w,url))||!Array.Exists(packet.items,item=>item.link==link))return;
        try
        {
            lastOpen=now;
            Process.Start(new ProcessStartInfo(link){UseShellExecute=true});
        }
        catch(Exception ex) when (ex is System.ComponentModel.Win32Exception or InvalidOperationException)
        {
            tray.ShowBalloonTip(3000,"Desklive","Could not open this link in your browser.",ToolTipIcon.Warning);
        }
    }

    private async Task ReplyToFeed(CoreWebView2 core,JsonElement root,bool editing)
    {
        if (!root.TryGetProperty("url",out var field) || field.ValueKind!=JsonValueKind.String ||
            field.GetString() is not {Length: > 0 and <=640} url) return;
        if (!editing && !Array.Exists(settings.widgets,w=>OwnsFeed(w,url)))return;
        var reply=await Headlines.Request(url);
        if (stopping || (editing && editorCore!=core))return;
        if(!editing && Array.Exists(settings.widgets,w=>OwnsFeed(w,url)))articles[url]=reply;
        try { core.PostWebMessageAsJson(JsonSerializer.Serialize(reply)); }
        catch (Exception ex) when (ex is InvalidOperationException or System.Runtime.InteropServices.COMException) { }
    }

    private bool Save(Settings value, bool automatic=false)
    {
        if (!value.Valid()) return false;
        value=value with {day=Today,audioFiles=music.Selection(value.widgets,settings.audioFiles)};
        bool changed=false;string? oldCommand=null;
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(settingsFile)!);
            var data=JsonSerializer.SerializeToUtf8Bytes(value);
            if(data.Length>1048576)throw new IOException("Settings exceed 1 MB. Try fewer tracks or widgets.");
            File.WriteAllBytes(settingsFile+".tmp",data);
            if (!automatic && (value.startup || value.startup!=settings.startup))
            {
                oldCommand=AtLoginCommand();
                if (value.startup && LaunchCommand.Length>260) throw new IOException("The path is too long for Windows sign-in. Install Desklive in a shorter path.");
                changed=true;
                SetSignIn(value.startup ? LaunchCommand : null);
            }
            File.Move(settingsFile+".tmp",settingsFile,true);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or System.Security.SecurityException)
        {
            if(changed)
            {
                try { SetSignIn(oldCommand); }
                catch (Exception rollback) when (rollback is IOException or UnauthorizedAccessException or System.Security.SecurityException) { }
            }
            if (automatic) { settings=value;ApplySettings();return false; }
            MessageBox.Show("Could not save your layout. "+ex.Message,"Desklive");
            return false;
        }
        settings=value;ApplySettings();return true;
    }

    // The wallpaper stays below Explorer. A separate interactive window renders
    // the same normalized positions without ever moving or intercepting a file.
    private async void OpenEditor()
    {
        if (stopping || !ready) return;
        if (editor != null)
        {
            if (editor.WindowState==FormWindowState.Minimized) editor.WindowState=FormWindowState.Normal;
            editor.Activate();return;
        }
        var bounds=Screen.PrimaryScreen!.WorkingArea;
        var dialog=new Form {
            Icon=tray.Icon, Text="Desklive Studio", StartPosition=FormStartPosition.CenterScreen,
            MinimumSize=new Size(650,440),BackColor=Color.FromArgb(13,25,33),
            Size=new Size(Math.Min(1390,bounds.Width*9/10),Math.Min(860,bounds.Height*9/10))
        };
        var view=new WebView2 { Dock=DockStyle.Fill,DefaultBackgroundColor=dialog.BackColor };
        dialog.Controls.Add(view);editor=dialog;
        dialog.FormClosed+=(_,_)=>{music.Cancel();editor=null;editorCore=null;};
        dialog.Show();
        try
        {
            await view.EnsureCoreWebView2Async(web.CoreWebView2.Environment);
            if (stopping || dialog.IsDisposed) return;
            var core=view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.NewWindowRequested+=(_,e)=>e.Handled=true;
            var uri=new Uri(Program.Page).AbsoluteUri + "?editor=1&aspect="+
                (screen.Width/(double)screen.Height).ToString(System.Globalization.CultureInfo.InvariantCulture);
            core.NavigationStarting+=(_,e)=>e.Cancel=e.Uri!=uri;
            core.WebMessageReceived+=(_,e)=>
            {
                if (stopping || dialog.IsDisposed || e.Source!=uri || e.WebMessageAsJson.Length>1048576) return;
                using var msg=JsonDocument.Parse(e.WebMessageAsJson);
                var root=msg.RootElement;
                switch(root.GetProperty("type").GetString())
                {
                    case "ready":
                        editorCore=core;
                        using(var installed=new System.Drawing.Text.InstalledFontCollection())
                        {
                            var names=Array.ConvertAll(installed.Families,f=>f.Name);
                            Array.Sort(names,StringComparer.CurrentCultureIgnoreCase);
                            core.PostWebMessageAsJson(JsonSerializer.Serialize(new {type="fonts",names}));
                        }
                        core.PostWebMessageAsJson(JsonSerializer.Serialize(settings with {audioFiles=null}));
                        if (lastLayout!=null) core.PostWebMessageAsJson(lastLayout);
                        if(displayInfo.Length>0)core.PostWebMessageAsJson(displayInfo);
                        break;
                    case "feed":
                        _=ReplyToFeed(core,root,true);break;
                    case "pickSongs":
                        // Return from WebView2's callback before opening a modal file dialog.
                        dialog.BeginInvoke((Action)(()=>{
                            if(stopping || dialog.IsDisposed || editorCore!=core)return;
                            try
                            {
                                var selection=music.Pick(dialog,settings.audioFiles);
                                if(!stopping&&!dialog.IsDisposed)core.PostWebMessageAsJson(selection);
                            }
                            catch(Exception ex) when(ex is IOException or ArgumentException or InvalidOperationException or UnauthorizedAccessException or System.Runtime.InteropServices.COMException)
                            {
                                if(!stopping&&!dialog.IsDisposed)
                                    MessageBox.Show(dialog,"Could not open the selected audio. Choose a local file and try again.","Desklive");
                            }
                        }));
                        break;
                    case "workshop":
                        var path=root.TryGetProperty("share",out var share) && share.ValueKind==JsonValueKind.True
                            ? "/new?template=workshop.yml" : "?q=is%3Aissue%20in%3Atitle%20Workshop";
                        try { Process.Start(new ProcessStartInfo("https://github.com/maboox/desklive/issues"+path){UseShellExecute=true}); }
                        catch (System.ComponentModel.Win32Exception) { MessageBox.Show(dialog,"Could not open GitHub in your browser."); }
                        break;
                    case "startupOptions":
                        try { Process.Start(new ProcessStartInfo("ms-settings:startupapps"){UseShellExecute=true}); }
                        catch (System.ComponentModel.Win32Exception) { MessageBox.Show(dialog,"Open Windows Settings → Apps → Startup."); }
                        break;
                    case "update":
                        _=CheckForUpdates();break;
                    case "settings":
                        if (root.Deserialize<Settings>() is { } changes && Save(changes)) dialog.Close();
                        break;
                    case "cancel":
                        dialog.Close();break;
                    case "error":
                        MessageBox.Show(dialog,root.GetProperty("message").GetString(),"Desklive");break;
                }
            };
            core.Navigate(uri);
        }
        catch (Exception ex)
        {
            if (!stopping && !dialog.IsDisposed)
            {
                MessageBox.Show(dialog,ex.Message,"Desklive");dialog.Close();
            }
        }
    }

    private async Task CheckForUpdates()
    {
        if(stopping || !updateMenu.Enabled)return;
        void Status(string label,bool done=false)
        {
            if(stopping)return;
            updateMenu.Enabled=done;
            updateMenu.Text=label;
            try { editorCore?.PostWebMessageAsJson(JsonSerializer.Serialize(new{type="updateStatus",label,done})); }
            catch(InvalidOperationException) { }
        }
        try
        {
            Status("Checking GitHub…");
            var release=await Updates.Latest(lifetime.Token);
            if(stopping)return;
            if(release==null)
            {
                MessageBox.Show(editor,"You have the latest stable version.","Desklive updates");
                return;
            }
            var fileSize=release.Size>0?$" ({release.Size/1048576d:F1} MiB)":"";
            var choice=MessageBox.Show(editor,
                $"Download and install Desklive {release.Version}{fileSize}?\n\n"+
                "Desklive will check the GitHub SHA-256 digest and close before opening the unsigned Windows installer. "+
                "Only applied settings will be kept. Choose No to return and save changes first.",
                "Desklive updates",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2);
            if(choice!=DialogResult.Yes || stopping)return;
            Status("Downloading…");
            var progress=new Progress<int>(p=>{
                if(!stopping && !updateMenu.Enabled)Status(p<100?$"Downloading {p}%":"Verifying installer…");
            });
            var installer=await Updates.Download(release,progress,lifetime.Token);
            if(stopping)return;
            PendingUpdate=installer;
            Close();
        }
        catch(Exception)
        {
            if(!stopping)MessageBox.Show(editor,
                "Could not retrieve or verify the update. No installer was started. Check your connection and try again later.",
                "Desklive updates",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
        finally { Status("Check for updates…",true); }
    }

    private void State()
    {
        Send(JsonSerializer.Serialize(new { type="state", paused=pause.Checked||blocked, fps=eco.Checked?30:60 }));
        foreach(var display in outputs.Values)display.SetState(pause.Checked,eco.Checked);
    }
    private Rectangle pointerScreen;

    private async void TickDesktop(object? sender, EventArgs args)
    {
        if (stopping) return;
        try
        {
            var point = Cursor.Position;
            bool hit=Shell.LeftOnDesktop(point,desktop.List,out bool down);
            long now=Environment.TickCount64;
            DisplaySurface? extra=null;
            if(hit&&!screen.Contains(point))
                foreach(var display in outputs.Values)if(display.Area.Contains(point)){extra=display;break;}
            var area=extra?.Area??screen;
            var index=extra?.SceneIndex??settings.index;
            bool available=hit&&area.Contains(point)&&!(extra?.Covered??blocked);
            void Deliver(string json){if(extra==null)Send(json);else extra.Post(json);}
            if(available&&(!pressed||pointerScreen==area))
            {
                if(down&&!pressed){
                    pointerScreen=area;dragOrigin=point;pointerDownAt=now;
                    inkStart=(index is 12 or 13 || index==7 && settings.drawInk) && !pause.Checked ? point : null;
                    inStroke=false;lastInk=point;
                }
                if(inkStart is Point origin && point!=lastInk && (index is 12 or 13 || index==7 && settings.drawInk) &&
                    (inStroke || Math.Abs(origin.X-point.X)>4 || Math.Abs(origin.Y-point.Y)>4))
                {
                    Deliver(JsonSerializer.Serialize(new {type="ink",begin=!inStroke,
                        sx=(origin.X-area.Left)/(double)area.Width,sy=(origin.Y-area.Top)/(double)area.Height,
                        x=(point.X-area.Left)/(double)area.Width,y=(point.Y-area.Top)/(double)area.Height}));
                    lastInk=point;inStroke=true;
                }
                if(dragOrigin is Point start)
                {
                    if(Math.Abs(point.X-start.X)>4 || Math.Abs(point.Y-start.Y)>4)dragOrigin=null;
                    else if(!down && pressed && now-pointerDownAt<=700)
                    {
                        clickStamp=now;
                        Deliver(JsonSerializer.Serialize(new { type="tap",click=++clickNumber,
                            x=(point.X-area.Left)/(double)area.Width,y=(point.Y-area.Top)/(double)area.Height }));
                    }
                }
            }
            else dragOrigin=null;
            if(!down)dragOrigin=null;
            if(!available||!down||pointerScreen!=area)inkStart=null;
            pressed=down;
            if (now < nextScan) return;
            nextScan=now+620;
            if (editor==null && settings.daily && settings.day!=Today) Save(Advance(settings),true);
            if (!Shell.IsWindow(desktop.Background) || !Shell.IsWindow(desktop.List) || Screen.PrimaryScreen?.Bounds != screen)
            {
                if (now<nextAttach || scanning) return;
                nextAttach=now+2000;
                var newer=Shell.Locate();
                if (Screen.PrimaryScreen is not { } primary || !Shell.Attach(Handle,newer,primary.Bounds))return;
                CloseOutputs();screen=primary.Bounds;desktop=newer;lastLayout=null;displayInfo="";
            }
            bool covered=Shell.Covered(screen,Handle);
            if (blocked != covered) { blocked=covered;State(); }
            SyncDisplays(false);
            bool visible=!blocked||editorCore!=null;
            foreach(var display in outputs.Values){
                bool hidden=Shell.Covered(display.Area,display.Handle);
                if(hidden!=display.Covered){
                    display.Covered=hidden;display.SetState(pause.Checked,eco.Checked);
                }
                visible|=!display.Covered;
            }
            if(scanning||!visible)return;
            scanning=true;
            try
            {
                var list=desktop.List;
                var positions=await Task.Run(()=>Shell.ReadPositions(list));
                if(stopping||list!=desktop.List)return;
                string ForScreen(Rectangle bounds)=>JsonSerializer.Serialize(new { type="layout", icons=Shell.Normalize(positions,bounds) });
                string json=ForScreen(screen);
                if (json!=lastLayout) { Send(json);editorCore?.PostWebMessageAsJson(json);lastLayout=json; }
                foreach(var display in outputs.Values)if(!display.Covered)display.Icons(ForScreen(display.Area));
            }
            catch (System.Windows.Automation.ElementNotAvailableException) { /* Explorer is rearranging icons. */ }
            catch (System.Runtime.InteropServices.COMException) { /* Retry on the next scan. */ }
            finally { scanning=false; }
        }
        catch (Exception ex) { Fail(ex.Message); }
    }
}
