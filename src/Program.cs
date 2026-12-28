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
        if (Array.Exists(args, x => x == "--check")) return 0;
        ApplicationConfiguration.Initialize();
        using var mutex = new Mutex(true, @"Local\Desklive.Cayo", out bool first);
        if (!first) return 0;
        Application.Run(new Wallpaper(Array.Exists(args, x => x == "--preview")));
        return 0;
    }
}

internal sealed class Wallpaper : Form
{
    private readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0,132,161) };
    private readonly NotifyIcon tray = new() { Text = "Desklive · Beach", Icon = SystemIcons.Application };
    private readonly Timer timer = new() { Interval = 16 };
    private readonly ToolStripMenuItem pause = new("Pause") { CheckOnClick = true };
    private readonly ToolStripMenuItem eco = new("Limit to 30 FPS") { CheckOnClick = true };
    private readonly Rectangle screen = Screen.PrimaryScreen!.Bounds;
    private Shell.Desktop desktop;
    private readonly string settingsFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Desklive","scene-v3.json");
    private sealed record Settings(int index, int style, int layout, JsonElement[] widgets, int view=0)
    {
        public string type => "settings";
        public bool Valid() => view is 0 or 1 && index is >= 0 and <= 2 && style is 0 or 1 && layout is >= 0 and <= 2 &&
            widgets is { Length: <= 12 } && Array.TrueForAll(widgets,w => w.ValueKind == JsonValueKind.Object);
    }
    private Settings settings = new(0,0,2,[]);
    private readonly string[] themes = ["Beach","Meadow","Ocean"];
    private readonly ToolStripMenuItem themeMenu = new("Theme");
    private readonly ToolStripMenuItem viewMenu = new("Beach view");
    private readonly ToolStripMenuItem styleMenu = new("Beach water");
    private readonly ToolStripMenuItem coastMenu = new("Beach layout");
    private Form? editor;
    private CoreWebView2? editorCore;
    private bool preview, ready, blocked, scanning, pressed, stopping;
    private long nextScan;
    private string? lastLayout;

    internal Wallpaper(bool preview)
    {
        this.preview = preview;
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
            if (File.Exists(settingsFile) && new FileInfo(settingsFile).Length <= 65536 &&
                JsonSerializer.Deserialize<Settings>(File.ReadAllText(settingsFile)) is { } saved && saved.Valid())
                settings=saved;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException) { }
        menu.Items.Add("Widgets && appearance…", null, (_,_) => OpenEditor());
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
        menu.Items.Add("Exit Desklive", null, (_,_) => Close());
        tray.ContextMenuStrip = menu;
        pause.CheckedChanged += (_,_) => State();
        eco.CheckedChanged += (_,_) => State();
        timer.Tick += TickDesktop;
        FormClosed += (_,_) =>
        {
            stopping = true;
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
                desktop = Shell.Locate();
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
            var env = await CoreWebView2Environment.CreateAsync(null,folder);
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
                    case "ready":
                        ready=true;lastLayout=null;nextScan=0;ApplySettings();State();timer.Start();break;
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
        tray.Text="Desklive · "+themes[settings.index];
        Send(JsonSerializer.Serialize(settings));
    }

    private bool Save(Settings value)
    {
        if (!value.Valid()) return false;
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(settingsFile)!);
            File.WriteAllText(settingsFile+".tmp",JsonSerializer.Serialize(value));
            File.Move(settingsFile+".tmp",settingsFile,true);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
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
            Text="Desklive · Widgets & appearance", StartPosition=FormStartPosition.CenterScreen,
            MinimumSize=new Size(650,440),BackColor=Color.FromArgb(13,25,33),
            Size=new Size(Math.Min(1390,bounds.Width*9/10),Math.Min(860,bounds.Height*9/10))
        };
        var view=new WebView2 { Dock=DockStyle.Fill,DefaultBackgroundColor=dialog.BackColor };
        dialog.Controls.Add(view);editor=dialog;
        dialog.FormClosed+=(_,_)=>{editor=null;editorCore=null;};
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
                if (stopping || dialog.IsDisposed || e.Source!=uri || e.WebMessageAsJson.Length>65536) return;
                using var msg=JsonDocument.Parse(e.WebMessageAsJson);
                var root=msg.RootElement;
                switch(root.GetProperty("type").GetString())
                {
                    case "ready":
                        editorCore=core;
                        core.PostWebMessageAsJson(JsonSerializer.Serialize(settings));
                        if (lastLayout!=null) core.PostWebMessageAsJson(lastLayout);
                        break;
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

    private void State() => Send(JsonSerializer.Serialize(new { type="state", paused=pause.Checked||blocked, fps=eco.Checked?30:60 }));

    private async void TickDesktop(object? sender, EventArgs args)
    {
        if (stopping) return;
        try
        {
            if (!blocked && !pause.Checked)
            {
                var point = Cursor.Position;
                bool hit = Shell.LeftOnDesktop(point, desktop.List, out bool down);
                if (hit && !pressed && screen.Contains(point))
                    Send(JsonSerializer.Serialize(new { type="ripple", x=(point.X-screen.Left)/(double)screen.Width,
                        y=(point.Y-screen.Top)/(double)screen.Height }));
                pressed=down;
            }
            long now=Environment.TickCount64;
            if (now < nextScan) return;
            nextScan=now+620;
            if (!Shell.IsWindow(desktop.Background) || !Shell.IsWindow(desktop.List) || Screen.PrimaryScreen?.Bounds != screen)
            {
                Close();return;
            }
            bool covered=Shell.Covered(screen,Handle);
            if (blocked != covered) { blocked=covered;State(); }
            if (scanning || (blocked || pause.Checked) && editorCore==null) return;
            scanning=true;
            try
            {
                string json = await Task.Run(() => JsonSerializer.Serialize(new { type="layout", icons=Shell.ReadPositions(desktop.List,screen) }));
                if (!stopping && json!=lastLayout) { Send(json);editorCore?.PostWebMessageAsJson(json);lastLayout=json; }
            }
            catch (System.Windows.Automation.ElementNotAvailableException) { /* Explorer is rearranging icons. */ }
            catch (System.Runtime.InteropServices.COMException) { /* Retry on the next scan. */ }
            finally { scanning=false; }
        }
        catch (Exception ex) { Fail(ex.Message); }
    }
}
