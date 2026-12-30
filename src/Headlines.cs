using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Xml;
using System.Xml.Linq;

namespace Desklive;

internal static class Headlines
{
    internal sealed record Article(string title,string? link);
    internal sealed record Packet(string url,string source,Article[] items,string? error=null)
    {
        public string type => "headlines";
    }
    private static readonly HttpClient Client = new(new HttpClientHandler {
        AllowAutoRedirect=false, UseCookies=false, UseDefaultCredentials=false, MaxConnectionsPerServer=3
    }) { Timeout=TimeSpan.FromSeconds(10), MaxResponseContentBufferSize=1048576 };

    internal static string? WebLink(Uri feed,string? value)
    {
        if(string.IsNullOrWhiteSpace(value) || value.Length>2048 ||
            !Uri.TryCreate(feed,value.Trim(),out var target) || target.Scheme is not ("https" or "http") ||
            target.UserInfo.Length!=0 || target.IsLoopback || target.Host.Length==0)return null;
        return target.AbsoluteUri;
    }
    internal static Packet Parse(string url,Stream stream)
    {
        var feed=new Uri(url);
        using var reader=XmlReader.Create(stream,new XmlReaderSettings {
            DtdProcessing=DtdProcessing.Prohibit, XmlResolver=null, MaxCharactersInDocument=1048576
        });
        var doc=XDocument.Load(reader);
        static string Title(XElement? node,int max)
        {
            var s=node?.Elements().FirstOrDefault(n=>n.Name.LocalName=="title")?.Value.Trim() ?? "";
            return s[..Math.Min(max,s.Length)];
        }
        var channel=doc.Descendants().FirstOrDefault(e=>e.Name.LocalName is "channel" or "feed");
        string source=Title(channel,80);
        var items=doc.Descendants().Where(e=>e.Name.LocalName is "item" or "entry").Select(item=>{
            var link=item.Elements().FirstOrDefault(e=>e.Name.LocalName=="link" &&
                ((string?)e.Attribute("rel") is null or "alternate"));
            var value=(string?)link?.Attribute("href") ?? link?.Value;
            if(string.IsNullOrWhiteSpace(value))value=item.Elements().FirstOrDefault(e=>e.Name.LocalName=="guid" &&
                (string?)e.Attribute("isPermaLink")!="false" && Uri.IsWellFormedUriString(e.Value,UriKind.Absolute))?.Value;
            return new Article(Title(item,200),WebLink(feed,value));
        }).Where(a=>a.title.Length>0).Take(15).ToArray();
        return new Packet(url,source==""?feed.Host:source,items);
    }
    internal static bool Check()
    {
        using var rss=new MemoryStream(Encoding.UTF8.GetBytes("<rss><channel><title>Press</title><item><title>A &amp; B</title><link>/story</link></item></channel></rss>"));
        using var atom=new MemoryStream(Encoding.UTF8.GetBytes("<feed xmlns='http://www.w3.org/2005/Atom'><entry><title>خبر</title><link rel='self' href='/rss'/><link href='https://example.org/a'/></entry></feed>"));
        const string url="https://example.org/news";
        return Parse(url,rss) is { source:"Press", items:[{title:"A & B",link:"https://example.org/story"}] } &&
            Parse(url,atom).items is [{title:"خبر",link:"https://example.org/a"}] && WebLink(new Uri(url),"file:///bad")==null;
    }

    internal static async Task<Packet> Request(string url)
    {
        try
        {
            if (url.Length>640 || !Uri.TryCreate(url,UriKind.Absolute,out var uri) ||
                uri.Scheme!=Uri.UriSchemeHttps || uri.UserInfo.Length!=0 || uri.IsLoopback)
                throw new UriFormatException();
            using var request=new HttpRequestMessage(HttpMethod.Get,uri);
            request.Headers.UserAgent.ParseAdd("Desklive/0.13.0");
            using var response=await Client.SendAsync(request);
            response.EnsureSuccessStatusCode();
            using var data=await response.Content.ReadAsStreamAsync();
            return Parse(url,data);
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or XmlException
            or IOException or FormatException or InvalidOperationException or ArgumentException or NotSupportedException)
        {
            return new Packet(url,"",[],"Check the direct HTTPS feed URL and network");
        }
    }
}
