using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Text.Json;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Desklive;

// One owner for settings, audio, input and Explorer. Secondary surfaces are
// wallpaper-only. Slots follow the left-to-right order, then top-to-bottom.
internal sealed partial class Wallpaper
{
    private readonly Dictionary<Rectangle,DisplaySurface> outputs=new();
    private Rectangle[] secondary=[];
    private string displayInfo="";
    private static int DisplayScene(JsonElement? world,int slot,int fallback)
    {
        if(world is not JsonElement w || w.ValueKind!=JsonValueKind.Object ||
           !w.TryGetProperty("multi",out var on) || on.ValueKind!=JsonValueKind.True)return -2;
        if(w.TryGetProperty("monitors",out var map)&&map.ValueKind==JsonValueKind.Array&&slot<map.GetArrayLength()&&
           map[slot].ValueKind==JsonValueKind.Number&&map[slot].TryGetInt32(out int n)&&(n==-2||n>=0&&n<=13))return n;
        return fallback;
    }
    internal static bool CheckDisplays()
    {
        using var sample=JsonDocument.Parse("""{"multi":true,"monitors":[-1,13,-2,99]}""");
        var w=sample.RootElement;
        var left=new Rectangle(-1600,-80,1600,900);
        var icons=Shell.Normalize([new System.Windows.Rect(-800,370,80,90),new System.Windows.Rect(30,40,50,50)],left);
        return icons.Length==1 && icons[0].SequenceEqual(new double[]{.5,.5,.05,.1}) &&
            DisplayScene(null,0,9)==-2 && DisplayScene(w,0,9)==9 && DisplayScene(w,1,9)==13 &&
            DisplayScene(w,2,9)==-2 && DisplayScene(w,3,9)==9 && DisplayScene(w,4,9)==9;
    }
    private void CloseOutputs()
    {
        foreach(var output in outputs.Values)output.Dispose();
        outputs.Clear();
    }
    private void SyncDisplays(bool apply)
    {
        if(!ready||preview||stopping)return;
        var ordered=Screen.AllScreens.Select(s=>s.Bounds).Where(b=>b!=screen)
            .Distinct().OrderBy(b=>b.Left).ThenBy(b=>b.Top).ToArray();
        if(!secondary.SequenceEqual(ordered)||displayInfo.Length==0){
            secondary=ordered;
            displayInfo=JsonSerializer.Serialize(new{type="displays",sizes=ordered.Select(r=>new[]{r.Width,r.Height})});
            editorCore?.PostWebMessageAsJson(displayInfo);
            apply=true;
        }
        foreach(var rect in outputs.Keys.ToArray())
        {
            int i=Array.IndexOf(ordered,rect);
            if(i<0||DisplayScene(settings.world,i,settings.index)==-2||outputs[rect].IsDisposed)
            {
                outputs[rect].Dispose();outputs.Remove(rect);
            }
        }
        for(int i=0;i<ordered.Length;i++)
        {
            var rect=ordered[i];
            int choice=DisplayScene(settings.world,i,settings.index);
            if(choice==-2)continue;
            bool adding=!outputs.TryGetValue(rect,out var surface);
            if(adding){
                surface=new DisplaySurface(rect,desktop,web.CoreWebView2.Environment,
                    ()=>tray.ShowBalloonTip(3000,"Desklive","Could not render a secondary display. Check Settings → Displays.",ToolTipIcon.Warning));
                outputs.Add(rect,surface);
            }
            if(surface==null)continue;
            if(adding||apply)
                surface.Configure(choice,JsonSerializer.Serialize(settings with {index=choice,widgets=[],photo="",audioFiles=null}));
            if(adding){
                surface.SetState(pause.Checked,eco.Checked);
                surface.Show();
            }
        }
    }

    private sealed class DisplaySurface : Form
    {
        internal Rectangle Area { get; }
        private readonly Shell.Desktop desktop;
        private readonly CoreWebView2Environment environment;
        private readonly Action report;
        private readonly WebView2 view=new(){Dock=DockStyle.Fill};
        private bool loaded,failed;
        [System.ComponentModel.DesignerSerializationVisibility(System.ComponentModel.DesignerSerializationVisibility.Hidden)]
        internal bool Covered { get; set; }
        internal int SceneIndex { get; private set; }
        private string config="",layout="",state="";
        internal DisplaySurface(Rectangle area,Shell.Desktop host,CoreWebView2Environment env,Action error)
        {
            Area=area;desktop=host;environment=env;report=error;
            AutoScaleMode=AutoScaleMode.None;StartPosition=FormStartPosition.Manual;
            FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;Bounds=area;
        }
        protected override bool ShowWithoutActivation=>true;
        internal void Post(string json){
            if(loaded&&!failed&&!IsDisposed&&json.Length>0)view.CoreWebView2.PostWebMessageAsJson(json);
        }
        internal void Configure(int index,string json){
            SceneIndex=index;config=json;Post(json);
        }
        internal void Icons(string json){if(layout==json)return;layout=json;Post(json);}
        internal void SetState(bool pause,bool eco)
        {
            var json=JsonSerializer.Serialize(new{type="state",paused=pause||Covered,fps=eco?30:60});
            if(state!=json){state=json;Post(json);}
        }
        private void Unavailable()
        {
            if(failed||IsDisposed)return;
            failed=true;
            BeginInvoke((Action)(()=>{if(!IsDisposed){Hide();view.Dispose();report();}}));
        }
        protected override async void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            try{
                if(!Shell.Attach(Handle,desktop,Area)){Unavailable();return;}
                Controls.Add(view);
                await view.EnsureCoreWebView2Async(environment);
                if(IsDisposed)return;
                var core=view.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled=false;
                core.Settings.AreDevToolsEnabled=false;
                core.Settings.AreBrowserAcceleratorKeysEnabled=false;
                core.Settings.IsZoomControlEnabled=false;
                core.Settings.IsStatusBarEnabled=false;
                var page=new Uri(Program.Page).AbsoluteUri+"?desktop=1&satellite=1";
                core.NavigationStarting+=(_,a)=>a.Cancel=a.Uri!=page;
                core.NewWindowRequested+=(_,a)=>a.Handled=true;
                core.WebMessageReceived+=(_,a)=>{
                    if(IsDisposed||a.Source!=page)return;
                    using var data=JsonDocument.Parse(a.WebMessageAsJson);
                    switch(data.RootElement.GetProperty("type").GetString()){
                        case "ready": loaded=true;Post(config);Post(layout);Post(state);break;
                        case "error": Unavailable();break;
                    }
                };
                core.NavigationCompleted+=(_,a)=>{if(!a.IsSuccess)Unavailable();};
                core.Navigate(page);
            }catch(Exception){Unavailable();}
        }
    }
}
