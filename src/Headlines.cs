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
    private static readonly HttpClient Client = new(new HttpClientHandler {
        AllowAutoRedirect=false, UseCookies=false, UseDefaultCredentials=false, MaxConnectionsPerServer=3
    }) { Timeout=TimeSpan.FromSeconds(10), MaxResponseContentBufferSize=1048576 };

    internal static string[] Parse(Stream stream)
    {
        using var reader=XmlReader.Create(stream,new XmlReaderSettings {
            DtdProcessing=DtdProcessing.Prohibit, XmlResolver=null, MaxCharactersInDocument=1048576
        });
        return XDocument.Load(reader).Descendants()
            .Where(item=>item.Name.LocalName is "item" or "entry")
            .Select(item=>item.Elements().FirstOrDefault(n=>n.Name.LocalName=="title")?.Value.Trim() ?? "")
            .Where(s=>s.Length>0).Take(15).Select(s=>s[..Math.Min(s.Length,200)]).ToArray();
    }

    internal static bool Check()
    {
        using var rss=new MemoryStream(Encoding.UTF8.GetBytes("<rss><channel><item><title>A &amp; B</title></item></channel></rss>"));
        using var atom=new MemoryStream(Encoding.UTF8.GetBytes("<feed xmlns='http://www.w3.org/2005/Atom'><entry><title>خبر</title></entry></feed>"));
        return Parse(rss) is ["A & B"] && Parse(atom) is ["خبر"];
    }

    internal static async Task<string> Request(string url)
    {
        string[] titles=[];
        string? error=null;
        try
        {
            if (url.Length>640 || !Uri.TryCreate(url,UriKind.Absolute,out var uri) ||
                uri.Scheme!=Uri.UriSchemeHttps || uri.UserInfo.Length!=0 || uri.IsLoopback)
                throw new UriFormatException();
            using var request=new HttpRequestMessage(HttpMethod.Get,uri);
            request.Headers.UserAgent.ParseAdd("Desklive/0.5");
            using var response=await Client.SendAsync(request);
            response.EnsureSuccessStatusCode();
            using var data=await response.Content.ReadAsStreamAsync();
            titles=Parse(data);
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or XmlException
            or IOException or FormatException or InvalidOperationException or ArgumentException or NotSupportedException)
        {
            error="Check the direct HTTPS feed URL and network";
        }
        return JsonSerializer.Serialize(new { type="headlines",url,titles,error });
    }
}
