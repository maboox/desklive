using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Desklive;

// The page can ask for a check. It cannot provide a URL, executable, version or hash.
internal static class Updates
{
    internal sealed record Release(Version Version, Uri Installer, long Size, string Digest);
    const string Api = "https://api.github.com/repos/maboox/desklive/releases/latest";
    const string Root = "https://github.com/maboox/desklive/releases/download/";
    const string FileName = "Desklive-Setup.exe";
    static readonly Version Current = new(typeof(Program).Assembly.GetName().Version!.ToString(3));
    static readonly HttpClient Client = new(new HttpClientHandler {
        AllowAutoRedirect=false, UseCookies=false, UseDefaultCredentials=false
    }) { MaxResponseContentBufferSize=1024*1024, Timeout=TimeSpan.FromSeconds(25) };

    static Updates() => Client.DefaultRequestHeaders.UserAgent.ParseAdd("Desklive/"+Current);

    static Release? Parse(JsonElement root, Version current)
    {
        if(root.GetProperty("draft").GetBoolean() || root.GetProperty("prerelease").GetBoolean())return null;
        string tag=root.GetProperty("tag_name").GetString() ?? "";
        if(!tag.StartsWith('v') || !Version.TryParse(tag[1..],out var ver) ||
            ver.Build<0 || ver.Revision!=-1 || tag!="v"+ver)throw new InvalidDataException();
        if(ver<=current)return null;
        var item=root.GetProperty("assets").EnumerateArray().Single(a=>a.GetProperty("name").GetString()==FileName);
        string url=Root+tag+"/"+FileName;
        long size=item.GetProperty("size").GetInt64();
        var digest=item.GetProperty("digest").GetString();
        if(item.GetProperty("browser_download_url").GetString()!=url || size is <1 or >167772160 ||
            digest is not { Length:71 } || !digest.StartsWith("sha256:",StringComparison.Ordinal) ||
            !digest.Skip(7).All(Uri.IsHexDigit))throw new InvalidDataException();
        return new(ver,new Uri(url),size,digest[7..]);
    }

    internal static async Task<Release?> Latest(CancellationToken token, Version? baseline=null)
    {
        using var doc=JsonDocument.Parse(await Client.GetByteArrayAsync(Api,token));
        return Parse(doc.RootElement,baseline??Current);
    }

    static bool AllowedAsset(Uri uri) => uri.IsAbsoluteUri && uri.Scheme==Uri.UriSchemeHttps &&
        uri.IsDefaultPort && uri.UserInfo.Length==0 &&
        uri.Host is "release-assets.githubusercontent.com" or "objects.githubusercontent.com";

    static async Task<bool> Matches(Stream data, Release release, CancellationToken token)
    {
        if(data.Length!=release.Size)return false;
        data.Position=0;
        var digest=await SHA256.HashDataAsync(data,token);
        return Convert.ToHexString(digest).Equals(release.Digest,StringComparison.OrdinalIgnoreCase);
    }

    internal static async Task<string> Download(Release release,IProgress<int> progress,CancellationToken cancel)
    {
        using var timer=CancellationTokenSource.CreateLinkedTokenSource(cancel);
        timer.CancelAfter(TimeSpan.FromMinutes(8));
        var token=timer.Token;
        var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Desklive","Updates");
        Directory.CreateDirectory(folder);
        string file=Path.Combine(folder,FileName);
        if(File.Exists(file))
        {
            await using var saved=File.OpenRead(file);
            if(await Matches(saved,release,token))return file;
        }
        Uri url=release.Installer;
        for(int hops=0;hops<=3;hops++)
        {
            using var response=await Client.GetAsync(url,HttpCompletionOption.ResponseHeadersRead,token);
            if((int)response.StatusCode is 301 or 302 or 303 or 307 or 308)
            {
                if(response.Headers.Location is not Uri next || !AllowedAsset(next))throw new InvalidDataException();
                url=next;
                continue;
            }
            if(response.StatusCode!=HttpStatusCode.OK ||
               (response.Content.Headers.ContentLength is long length && length!=release.Size))
                throw new InvalidDataException();
            await using var source=await response.Content.ReadAsStreamAsync(token);
            string temp=Path.Combine(folder,Path.GetRandomFileName());
            try
            {
                await using(var target=new FileStream(temp,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,65536,true))
                {
                    var bytes=new byte[65536];
                    int last=-1,read;
                    while((read=await source.ReadAsync(bytes.AsMemory(),token))!=0)
                    {
                        if(target.Position+read>release.Size)throw new InvalidDataException();
                        await target.WriteAsync(bytes.AsMemory(0,read),token);
                        int percent=(int)(target.Position*100/release.Size);
                        if(percent!=last)progress.Report(last=percent);
                    }
                    if(!await Matches(target,release,token))throw new InvalidDataException();
                }
                File.Move(temp,file,true);
                return file;
            }
            finally { if(File.Exists(temp))File.Delete(temp); }
        }
        throw new InvalidDataException();
    }

    // Check the real public download on a fresh CI runner without executing it.
    internal static async Task<int> VerifyLatest()
    {
        try
        {
            var release=await Latest(default,new Version(0,0,0));
            if(release==null)return 5;
            await Download(release,new Progress<int>(),default);
            return 0;
        }
        catch(HttpRequestException e) when ((int?)e.StatusCode is 403 or 429) { return 6; }
        catch(Exception) { return 7; }
    }

    // Exercised on both the portable package and an upgraded installation.
    internal static bool Check()
    {
        var bytes=Encoding.UTF8.GetBytes("sample installer");
        var tag="v1.2.3";
        string json=JsonSerializer.Serialize(new{draft=false,prerelease=false,tag_name=tag,
            assets=new[]{new{name=FileName,browser_download_url=Root+tag+"/"+FileName,
                size=bytes.Length,digest="sha256:"+Convert.ToHexString(SHA256.HashData(bytes))}}});
        Release? Read(string str,int minor=1)
        {
            using var doc=JsonDocument.Parse(str);
            return Parse(doc.RootElement,new Version(1,minor,3));
        }
        if(Read(json) is not Release release || Read(json,2)!=null || Read(json,3)!=null ||
           Read(json.Replace("false","true"))!=null || AllowedAsset(new Uri("https://example.org/a")) ||
           !AllowedAsset(new Uri("https://release-assets.githubusercontent.com/a")))return false;
        foreach(string value in new[]{json.Replace(Root,"https://example.org/"),json.Replace("sha256:","md5:"),json.Replace(tag,"v1.2.3-beta")})
        {
            try { Read(value);return false; } catch(InvalidDataException) { }
        }
        using var stream=new MemoryStream(bytes);
        if(!Matches(stream,release,default).GetAwaiter().GetResult())return false;
        bytes[0]^=1;
        return !Matches(stream,release,default).GetAwaiter().GetResult();
    }
}
