using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Windows.Forms;
using MediaPlayer = System.Windows.Media.MediaPlayer;

namespace Desklive;

// The renderer may choose an opaque key from the applied playlist. It never
// supplies a URI to the media backend, even when importing a shared look.
internal sealed class LocalMusic : IDisposable
{
    private readonly Action<string> post;
    private readonly Timer timer = new() { Interval = 350 };
    private readonly Dictionary<string,string> staged = new();
    private MediaPlayer? player;
    private string current = "", state = "idle";
    private bool opened;

    public LocalMusic(Action<string> send)
    {
        post=send;
        timer.Tick+=(_,_)=>Report();
    }

    private static bool Local(string? path)
    {
        if (string.IsNullOrEmpty(path) || path.Length>1024 || !Path.IsPathFullyQualified(path)
            || path.Length<4 || !char.IsAsciiLetter(path[0]) || path[1]!=':' || path[2]!='\\'
            || path.IndexOf(':',2)>=0 || path.IndexOf('\0')>=0) return false;
        return Path.GetExtension(path).ToLowerInvariant() is ".mp3" or ".wav" or ".m4a" or ".aac" or ".flac";
    }

    public static bool Check()
    {
        if(!Local(@"C:\Music\Track 01.mp3") || Local("https://example.invalid/a.mp3")
            || Local(@"\\example.invalid\share\track.mp3") || Local(@"C:\Music\list.m3u")
            || Local(@"C:\Music\track:stream.wav"))return false;
        using var sample=JsonDocument.Parse("""[{"kind":"music","tracks":[{"id":"ok","path":"other"}]}]""");
        var kept=Keep(sample.RootElement.Deserialize<JsonElement[]>()!,new(){{"ok",@"C:\Music\A.mp3"},{"old",@"C:\Music\B.wav"}},new());
        return kept.Count==1 && kept["ok"]==@"C:\Music\A.mp3";
    }

    public string Pick(IWin32Window owner, Dictionary<string,string>? saved)
    {
        var list=new List<object>();
        using var picker=new OpenFileDialog {
            Multiselect=true, CheckFileExists=true, RestoreDirectory=true,
            Title="Choose local audio", Filter="Audio files|*.mp3;*.wav;*.m4a;*.aac;*.flac"
        };
        if(picker.ShowDialog(owner)==DialogResult.OK)
        {
            foreach(var path in picker.FileNames)
            {
                if(list.Count>=100)break;
                if(!Local(path))continue;
                string? id=null;
                foreach(var pair in saved??new())
                    if(StringComparer.OrdinalIgnoreCase.Equals(pair.Value,path)){id=pair.Key;break;}
                foreach(var pair in staged)
                    if(StringComparer.OrdinalIgnoreCase.Equals(pair.Value,path)){id=pair.Key;break;}
                if(id==null){
                    if(staged.Count>=200)continue;
                    id=Guid.NewGuid().ToString("N");staged[id]=path;
                }
                list.Add(new {id,name=Path.GetFileName(path)});
            }
        }
        return JsonSerializer.Serialize(new {type="songs",tracks=list.ToArray(),cancelled=picker.FileNames.Length==0});
    }
    public void Cancel() => staged.Clear();
    public Dictionary<string,string> Selection(JsonElement[] items,Dictionary<string,string>? saved) =>
        Keep(items,saved??new(),staged);

    private static Dictionary<string,string> Keep(JsonElement[] items,Dictionary<string,string> saved, Dictionary<string,string> added)
    {
        var confirmed=new Dictionary<string,string>();
        foreach(var o in items)
        {
            if(!o.TryGetProperty("kind",out var kind)||kind.ValueKind!=JsonValueKind.String||!kind.ValueEquals("music")||
               !o.TryGetProperty("tracks",out var tracks)||tracks.ValueKind!=JsonValueKind.Array)continue;
            foreach(var entry in tracks.EnumerateArray())
            {
                if(confirmed.Count==100)break;
                if(entry.ValueKind!=JsonValueKind.Object||!entry.TryGetProperty("id",out var key)||
                    key.ValueKind!=JsonValueKind.String||key.GetString() is not string id)continue;
                if((saved.TryGetValue(id,out var path)||added.TryGetValue(id,out path))&&Local(path))
                    confirmed[id]=path;
            }
            break;
        }
        return confirmed;
    }

    public void Handle(JsonElement message, Dictionary<string,string>? active)
    {
        if(!message.TryGetProperty("op",out var op)||op.ValueKind!=JsonValueKind.String)return;
        var cmd=op.GetString();
        if(cmd=="stop"){Stop();return;}
        if(!message.TryGetProperty("id",out var key)||key.ValueKind!=JsonValueKind.String||
            key.GetString() is not string id||id.Length!=32)return;
        double Ratio(string name) => message.TryGetProperty(name,out var v)&&v.ValueKind==JsonValueKind.Number&&
            v.TryGetDouble(out var n)&&double.IsFinite(n)?Math.Clamp(n,0,1):0;
        var value=Ratio("value");
        try
        {
            if(cmd=="play")
            {
                if(active==null||!active.TryGetValue(id,out var path)||!Local(path)||
                    new DriveInfo(path[..3]).DriveType==DriveType.Network||!File.Exists(path))
                {
                    Stop();Error(id);return;
                }
                if(current!=id||player==null)
                {
                    Stop();
                    var next=new MediaPlayer();
                    player=next;current=id;state="loading";
                    next.MediaFailed+=(_,_)=>{if(player==next){Stop();Error(id);}};
                    next.MediaOpened+=(_,_)=>{
                        if(player!=next)return;
                        opened=true;
                        if(state!="paused"){next.Play();state="playing";timer.Start();}
                        Report();
                    };
                    next.MediaEnded+=(_,_)=>{
                        if(player!=next)return;
                        timer.Stop();state="ended";Report();
                    };
                    next.Volume=Ratio("volume");
                    next.Open(new Uri(path,UriKind.Absolute));
                }
                else{
                    player.Volume=Ratio("volume");
                    if(value==1)player.Position=TimeSpan.Zero;
                    if(opened){state="playing";player.Play();timer.Start();Report();}
                    else state="loading";
                }
                return;
            }
            if(current!=id||player==null)return;
            switch(cmd)
            {
                case "pause": state="paused";timer.Stop();player.Pause();Report();break;
                case "gain": player.Volume=value;break;
                case "seek" when opened && player.NaturalDuration.HasTimeSpan:
                    player.Position=TimeSpan.FromSeconds(player.NaturalDuration.TimeSpan.TotalSeconds*value);
                    if(state=="ended")state="paused";
                    Report();break;
            }
        }
        catch(Exception ex) when(ex is IOException or ArgumentException or InvalidOperationException or UnauthorizedAccessException or NotSupportedException or System.Runtime.InteropServices.COMException)
        { Stop();Error(id); }
    }

    private void Error(string id)=>post(JsonSerializer.Serialize(new {type="playback",id,state="error"}));
    private void Report()
    {
        if(player==null)return;
        var duration=opened&&player.NaturalDuration.HasTimeSpan?player.NaturalDuration.TimeSpan.TotalSeconds:0;
        var position=opened?player.Position.TotalSeconds:0;
        post(JsonSerializer.Serialize(new {type="playback",id=current,state,duration,position}));
    }
    public void Stop()
    {
        timer.Stop();
        var previous=player;
        player=null;opened=false;current="";state="idle";previous?.Close();
    }
    public void Dispose(){Stop();timer.Dispose();}
}
