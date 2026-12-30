using System;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Windows.Media;
using Windows.Media.Control;
using Windows.Storage.Streams;
using Session = Windows.Media.Control.GlobalSystemMediaTransportControlsSession;
using Manager = Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager;
using Status = Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus;
using Loop = Windows.Media.MediaPlaybackAutoRepeatMode;

namespace Desklive;

// Observe only while a Music widget is on the main desktop. No playlists,
// audio capture, IPC with individual players, account tokens or web API.
internal sealed class SystemMedia : IDisposable
{
    private readonly Action<string> post;
    private readonly System.Windows.Forms.Timer timer=new(){Interval=900};
    private Manager? manager;
    private Session? active;
    private string title="",artist="",source="",last="",cover="";
    private int generation;
    private long refreshAt;
    private bool enabled,reading,command,sendCover;
    private volatile bool changed,sessionChanged;
    public SystemMedia(Action<string> send)
    {
        post=send;
        timer.Tick+=(_,_)=>Refresh();
    }
    private static double Position(double position,double elapsed,double speed,double duration) =>
        Math.Clamp(position+Math.Max(0,elapsed)*speed,0,Math.Max(0,duration));
    private static string Label(string? value,int n=120)
    {
        string s=(value??"").Trim();
        return s.Length<=n?s:s[..n];
    }
    private static string PlayerName(string id)
    {
        var name=id.Split('\\','/')[^1].Split('!','_')[0];
        if(name.Contains("spotify",StringComparison.OrdinalIgnoreCase))return "Spotify";
        if(name.Contains("ZuneMusic",StringComparison.OrdinalIgnoreCase)||name.Equals("wmplayer.exe",StringComparison.OrdinalIgnoreCase))return "Media Player";
        if(name.EndsWith(".exe",StringComparison.OrdinalIgnoreCase))name=name[..^4];
        return Label(name.Replace("Microsoft.",""),40);
    }
    public static bool Check() => Position(50,2,1.5,60)==53 && Position(5,2,0,20)==5 &&
        Position(7,100,1,55)==55 && Position(50,-5,1,100)==50 &&
        PlayerName("SpotifyAB.SpotifyMusic_test!Spotify")=="Spotify" && PlayerName(@"C:\Apps\vlc.exe")=="vlc";
    public void Observe(bool on)
    {
        if(!on){Stop();return;}
        enabled=true;last="";sendCover=true;changed=true;
        timer.Start();Refresh();
    }
    private void SessionChanged(Manager sender,CurrentSessionChangedEventArgs args)=>sessionChanged=true;
    private void SessionsChanged(Manager sender,SessionsChangedEventArgs args)=>sessionChanged=true;
    private void Disconnect()
    {
        if(manager==null)return;
        try{manager.CurrentSessionChanged-=SessionChanged;}catch(Exception){}
        try{manager.SessionsChanged-=SessionsChanged;}catch(Exception){}
        manager=null;
    }
    private void MetadataChanged(Session sender,MediaPropertiesChangedEventArgs args)=>changed=true;
    private void Select(Session? next)
    {
        if(active!=null)try{active.MediaPropertiesChanged-=MetadataChanged;}catch(Exception){}
        active=next;generation++;last=title=source=artist=cover="";sendCover=true;changed=true;
        if(next!=null)try{next.MediaPropertiesChanged+=MetadataChanged;}catch(Exception){}
    }
    public void Stop()
    {
        if(!enabled)return;
        enabled=false;timer.Stop();Select(null);Disconnect();
    }
    public void Dispose(){Stop();timer.Dispose();}
    private static async Task<string> Artwork(IRandomAccessStreamReference? picture)
    {
        if(picture==null)return "";
        try{
            using var stream=await picture.OpenReadAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(2));
            if(stream.Size is <8 or >524288)return "";
            uint length=(uint)stream.Size;
            using var input=new DataReader(stream.GetInputStreamAt(0));
            if(await input.LoadAsync(length).AsTask().WaitAsync(TimeSpan.FromSeconds(2))!=length)return "";
            var bytes=new byte[length];input.ReadBytes(bytes);
            string type=bytes[0]==255&&bytes[1]==216?"jpeg":bytes[0]==137&&bytes[1]==80?"png":"";
            return type==""?"":"data:image/"+type+";base64,"+Convert.ToBase64String(bytes);
        }catch(Exception){return "";}
    }
    private void Send(object packet)
    {
        if(!enabled)return;
        var json=JsonSerializer.Serialize(packet);
        if(json==last)return;
        last=json;post(json);
    }
    private static Session? Current(Manager m)
    {
        var selected=m.GetCurrentSession();
        if(selected?.GetPlaybackInfo()?.PlaybackStatus==Status.Playing)return selected;
        foreach(var s in m.GetSessions())
            if(s.GetPlaybackInfo()?.PlaybackStatus==Status.Playing)return s;
        return selected;
    }
    private async void Refresh()
    {
        if(!enabled||reading||command)return;
        reading=true;
        try{
            if(manager==null){
                int request=generation;
                var m=await Manager.RequestAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(5));
                if(!enabled||request!=generation)return;
                manager=m;
                m.CurrentSessionChanged+=SessionChanged;
                m.SessionsChanged+=SessionsChanged;
            }
            bool switched=sessionChanged;sessionChanged=false;
            var next=Current(manager);
            // WinRT may project the same session into a new managed wrapper on
            // each poll. Keep the metadata subscription until the player changes.
            if(active?.SourceAppUserModelId!=next?.SourceAppUserModelId ||
                (switched&&active!=next) ||
                (active!=next&&active?.GetPlaybackInfo()?.PlaybackStatus!=next?.GetPlaybackInfo()?.PlaybackStatus))
                Select(next);
            var s=active;
            if(s==null){
                Send(new{type="systemPlayback",state="idle",generation});return;
            }
            int key=generation;
            if(changed||Environment.TickCount64>=refreshAt){
                changed=false;refreshAt=Environment.TickCount64+15000;
                source=PlayerName(s.SourceAppUserModelId);
                try{
                    var meta=await s.TryGetMediaPropertiesAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(3));
                    if(!enabled||key!=generation)return;
                    var name=Label(meta.Title);
                    var by=Label(string.IsNullOrEmpty(meta.Artist)?meta.AlbumArtist:meta.Artist);
                    if(title!=name||artist!=by||sendCover){
                        title=name;artist=by;cover="";sendCover=true;
                        _=ReadArt(s,key,name,meta.Thumbnail);
                    }
                }catch(Exception){if(!enabled||key!=generation)return;refreshAt=Environment.TickCount64+3000;}
            }
            var info=s.GetPlaybackInfo();var caps=info.Controls;
            bool playing=info.PlaybackStatus==Status.Playing;
            double duration=0,position=0;
            try{
                var t=s.GetTimelineProperties();
                duration=Math.Max(0,(t.EndTime-t.StartTime).TotalSeconds);
                if(duration>604800)duration=0;
                position=Position((t.Position-t.StartTime).TotalSeconds,
                    (DateTimeOffset.UtcNow-t.LastUpdatedTime).TotalSeconds,playing?info.PlaybackRate??1:0,duration);
            }catch(Exception){duration=0;} // Live streams may have no seekable timeline.
            Send(new{type="systemPlayback",generation,source,title,artist,state=playing?"playing":"paused",
                duration,position=Math.Round(position,1),cover=sendCover?cover:null,
                shuffle=info.IsShuffleActive==true,
                repeat=info.AutoRepeatMode==Loop.Track?"one":info.AutoRepeatMode==Loop.List?"all":"off",
                controls=new{play=caps.IsPlayPauseToggleEnabled||(playing?caps.IsPauseEnabled:caps.IsPlayEnabled),
                    prev=caps.IsPreviousEnabled,next=caps.IsNextEnabled,seek=caps.IsPlaybackPositionEnabled&&duration>0,
                    shuffle=caps.IsShuffleEnabled,repeat=caps.IsRepeatEnabled}});
            sendCover=false;
        }catch(Exception){
            if(!enabled)return;
            if(active!=null)Select(null);
            Disconnect();
            Send(new{type="systemPlayback",state="unavailable",generation});
        }finally{reading=false;}
    }
    private async Task ReadArt(Session s,int key,string track,IRandomAccessStreamReference? image)
    {
        var data=await Artwork(image);
        if(!enabled||key!=generation||s!=active||track!=title)return;
        cover=data;sendCover=true;last="";
    }
    public async void Handle(JsonElement message)
    {
        if(!enabled||command||active==null||manager==null||
            !message.TryGetProperty("generation",out var token)||token.ValueKind!=JsonValueKind.Number||!token.TryGetInt32(out int key)||key!=generation||
            !message.TryGetProperty("op",out var op)||op.ValueKind!=JsonValueKind.String)return;
        command=true;
        try{
            var s=active;
            if(sessionChanged||Current(manager)?.SourceAppUserModelId!=s.SourceAppUserModelId)return;
            var info=s.GetPlaybackInfo();var c=info.Controls;
            bool playing=info.PlaybackStatus==Status.Playing;
            var request=op.GetString() switch {
                "play" when c.IsPlayPauseToggleEnabled =>s.TryTogglePlayPauseAsync(),
                "play" when playing&&c.IsPauseEnabled =>s.TryPauseAsync(),
                "play" when !playing&&c.IsPlayEnabled =>s.TryPlayAsync(),
                "next" when c.IsNextEnabled =>s.TrySkipNextAsync(),
                "prev" when c.IsPreviousEnabled =>s.TrySkipPreviousAsync(),
                "shuffle" when c.IsShuffleEnabled =>s.TryChangeShuffleActiveAsync(info.IsShuffleActive!=true),
                "repeat" when c.IsRepeatEnabled =>s.TryChangeAutoRepeatModeAsync(info.AutoRepeatMode switch
                    {Loop.List=>Loop.Track, Loop.Track=>Loop.None, _=>Loop.List}),
                "seek" when c.IsPlaybackPositionEnabled&&message.TryGetProperty("value",out var value)&&
                    value.ValueKind==JsonValueKind.Number&&value.TryGetDouble(out var ratio)&&double.IsFinite(ratio)
                    =>s.TryChangePlaybackPositionAsync(Seek(s,ratio)),
                _=>null
            };
            if(request!=null)await request.AsTask().WaitAsync(TimeSpan.FromSeconds(3));
        }catch(Exception){/* The session may have closed or revoked a control. */}
        finally{command=false;changed=true;Refresh();}
    }
    private static long Seek(Session s,double ratio)
    {
        var t=s.GetTimelineProperties();
        var target=t.StartTime.Ticks+(long)((t.EndTime.Ticks-t.StartTime.Ticks)*Math.Clamp(ratio,0,1));
        return t.MaxSeekTime>t.MinSeekTime ? Math.Clamp(target,t.MinSeekTime.Ticks,t.MaxSeekTime.Ticks):target;
    }
}
