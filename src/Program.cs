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
    private readonly NotifyIcon tray = new() { Text = "Desklive · Cayo", Icon = SystemIcons.Application };
    private readonly Timer timer = new() { Interval = 48 };
    private readonly ToolStripMenuItem pause = new("Pause") { CheckOnClick = true };
    private readonly ToolStripMenuItem eco = new("Limit to 30 FPS") { CheckOnClick = true };
    private readonly Rectangle screen = Screen.PrimaryScreen!.Bounds;
    private Shell.Desktop desktop;
    private readonly string themeFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Desklive","theme.txt");
    private readonly ToolStripMenuItem themes = new("Theme");
    private readonly ToolStripMenuItem islands = new("Islands around icons only") { Checked=true, CheckOnClick=true };
    private int selected;
    private bool preview, ready, blocked, scanning, pressed, stopping;
    private long nextScan;
    private string? lastLayout;

    internal Wallpaper(bool preview)
    {
        this.preview = preview;
        Text = "Desklive · Cayo";
        BackColor = Color.FromArgb(0,132,161);
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ShowInTaskbar = false;
        Bounds = screen;
        var menu = new ContextMenuStrip();
        string[] names = ["Cayo", "Lotus", "Alpine", "Hana", "Zephyr", "Orbit"];
        try
        {
            if (File.Exists(themeFile) && int.TryParse(File.ReadAllText(themeFile), out int saved) && saved>=0 && saved<names.Length)
                selected = saved;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
        for (int i=0; i<names.Length; i++)
        {
            int index=i;
            var option = new ToolStripMenuItem(names[i]) { Checked=selected==index };
            option.Click += (_,_) =>
            {
                selected=index;
                for (int j=0; j<themes.DropDownItems.Count; j++)
                    ((ToolStripMenuItem)themes.DropDownItems[j]).Checked=j==index;
                ApplyTheme();
                try { File.WriteAllText(themeFile,selected.ToString()); }
                catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
            };
            themes.DropDownItems.Add(option);
        }
        menu.Items.Add(themes);
        menu.Items.Add(islands);
        islands.CheckedChanged += (_,_) => ApplyLayout();
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(pause);
        menu.Items.Add(eco);
        menu.Items.Add("Open interactive preview", null, (_,_) =>
            Process.Start(new ProcessStartInfo(Program.Page) { UseShellExecute = true }));
        menu.Items.Add("Refresh islands", null, (_,_) => { lastLayout = null; nextScan = 0; });
        menu.Items.Add("Exit Desklive", null, (_,_) => Close());
        tray.ContextMenuStrip = menu;
        pause.CheckedChanged += (_,_) => State();
        eco.CheckedChanged += (_,_) => State();
        timer.Tick += TickDesktop;
        FormClosed += (_,_) =>
        {
            stopping = true;
            timer.Dispose();tray.Visible=false;tray.Dispose();menu.Dispose();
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
                        ready=true;lastLayout=null;nextScan=0;ApplyLayout();ApplyTheme();State();timer.Start();break;
                    case "error":
                        Fail(root.GetProperty("message").GetString() ?? "WebGL error");break;
                }
            };
            core.NavigationCompleted += (_,e) => { if (!e.IsSuccess) Fail("Couldn't load Cayo: " + e.WebErrorStatus); };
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
    private void ApplyLayout() => Send(JsonSerializer.Serialize(new { type="islands", enabled=islands.Checked }));

    private void ApplyTheme()
    {
        tray.Text = "Desklive · " + themes.DropDownItems[selected].Text;
        Send(JsonSerializer.Serialize(new { type="theme", index=selected }));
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
            if (scanning || blocked || pause.Checked) return;
            scanning=true;
            try
            {
                string json = await Task.Run(() => JsonSerializer.Serialize(new { type="layout", icons=Shell.ReadPositions(desktop.List,screen) }));
                if (!stopping && json!=lastLayout) { Send(json);lastLayout=json; }
            }
            catch (System.Windows.Automation.ElementNotAvailableException) { /* Explorer is rearranging icons. */ }
            catch (System.Runtime.InteropServices.COMException) { /* Retry on the next scan. */ }
            finally { scanning=false; }
        }
        catch (Exception ex) { Fail(ex.Message); }
    }
}
