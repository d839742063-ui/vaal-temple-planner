using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

// Only accept a newer, signed stable release. Neither URLs nor command-line
// options are controlled by the manifest. Keep all update state out of saves.
internal class UpdateClient
{
    internal const string Repo="https://github.com/d839742063-ui/vaal-temple-planner";
    internal const string Asset="VaalTemplePlanner-Setup.exe";
    internal const string Manifest=Repo+"/releases/latest/download/update.txt";
    const int MaxBytes=16*1024*1024;
    readonly string folder,disabled,marker,checkedFile;
    readonly Version current;
    protected virtual string InstanceLock{get{return StartupWindow.SingleInstance;}}
    protected virtual string DownloadLock{get{return @"Local\VaalTemplePlanner.Download";}}
    internal bool Enabled{get{return !File.Exists(disabled);}}
    internal static bool Installed{
        get{
            string home=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string app=Path.Combine(home,"Programs","VaalTemplePlanner","瓦尔神庙助手.exe");
            return String.Equals(app,Application.ExecutablePath,StringComparison.OrdinalIgnoreCase);
        }
    }
    internal UpdateClient(string home,Version installed)
    {
        folder=Path.Combine(home,"Updates");
        marker=Path.Combine(folder,"pending.txt");
        disabled=Path.Combine(folder,"disabled");
        checkedFile=Path.Combine(folder,"checked");
        current=installed;
    }
    internal void Enable(bool enabled)
    {
        Directory.CreateDirectory(folder);
        if(enabled) File.Delete(disabled);
        else File.WriteAllText(disabled,"off");
    }
    internal sealed class Release
    {
        internal Version Number;
        internal int Size;
        internal string Hash;
    }
    internal static Release ReadRelease(byte[] source)
    {
        if(source.Length>4096||source.Length==0)throw new InvalidDataException();
        foreach(byte b in source)if(b>127)throw new InvalidDataException();
        var rows=Encoding.ASCII.GetString(source).Split('\n');
        int length;
        Version v;
        if(rows.Length!=6||rows[0]!="VTP1"||rows[5]!=""||!Version.TryParse(rows[1],out v)||
           v.Build<0||v.Revision!=-1||v.ToString()!=rows[1]||
           !Int32.TryParse(rows[2],NumberStyles.None,CultureInfo.InvariantCulture,out length)||
           length<=0||length>MaxBytes||rows[3].Length!=64||rows[4].Length!=512)
            throw new InvalidDataException();
        foreach(char c in rows[3])if("0123456789abcdef".IndexOf(c)<0)throw new InvalidDataException();
        byte[] message=Encoding.ASCII.GetBytes(String.Join("\n",rows,0,4)+"\n");
        byte[] sig=Convert.FromBase64String(rows[4]);
        using(var rsa=new RSACryptoServiceProvider(new CspParameters(24))){
            rsa.PersistKeyInCsp=false;
            rsa.FromXmlString(UpdateKey.Xml);
            if(sig.Length!=384||!rsa.VerifyData(message,"SHA256",sig))throw new CryptographicException();
        }
        return new Release{Number=v,Size=length,Hash=rows[3]};
    }
    static void VerifyStream(Stream stream,Release release)
    {
        if(stream.Length!=release.Size)throw new InvalidDataException();
        using(var sha=SHA256.Create()){
            string hash=BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
            if(hash!=release.Hash)throw new CryptographicException();
        }
    }
    string SetupPath(Release r){return Path.Combine(folder,"setup-"+r.Number+".exe");}
    internal static bool Allowed(Uri url)
    {
        if(url==null||!url.IsAbsoluteUri||url.Scheme!=Uri.UriSchemeHttps||!url.IsDefaultPort||url.UserInfo!="")return false;
        switch(url.Host.ToLowerInvariant()){
            case "github.com":case "release-assets.githubusercontent.com":
            case "objects.githubusercontent.com":case "github-releases.githubusercontent.com":return true;
            default:return false;
        }
    }
    protected virtual byte[] Fetch(string address,int limit)
    {
        ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
        var url=new Uri(address);
        for(int i=0;i<6;i++){
            if(!Allowed(url))throw new InvalidDataException();
            var req=(HttpWebRequest)WebRequest.Create(url);
            req.UserAgent="VaalTemplePlanner-Update";
            req.AllowAutoRedirect=false;
            req.Timeout=12000;req.ReadWriteTimeout=12000;
            req.KeepAlive=false;
            using(var resp=(HttpWebResponse)req.GetResponse()){
                int code=(int)resp.StatusCode;
                if(code==301||code==302||code==303||code==307||code==308){
                    string target=resp.Headers["Location"];
                    if(String.IsNullOrEmpty(target))throw new InvalidDataException();
                    url=new Uri(url,target);continue;
                }
                if(code!=200||resp.ContentLength>limit)throw new InvalidDataException();
                using(var input=resp.GetResponseStream())
                using(var output=new MemoryStream()){
                    var buf=new byte[16384];
                    int read;
                    while((read=input.Read(buf,0,buf.Length))>0){
                        if(output.Length+read>limit)throw new InvalidDataException();
                        output.Write(buf,0,read);
                    }
                    return output.ToArray();
                }
            }
        }
        throw new InvalidDataException();
    }
    static void AtomicWrite(string file,byte[] bytes)
    {
        string tmp=file+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            File.WriteAllBytes(tmp,bytes);
            if(File.Exists(file))File.Replace(tmp,file,null);else File.Move(tmp,file);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    internal Version Check(bool manual)
    {
        if(!manual&&!Enabled)return null;
        Directory.CreateDirectory(folder);
        if(!manual&&File.Exists(checkedFile)){
            TimeSpan age=DateTime.UtcNow-File.GetLastWriteTimeUtc(checkedFile);
            if(age>=TimeSpan.Zero&&age<TimeSpan.FromHours(6))return null;
        }
        using(var gate=new Mutex(false,DownloadLock)){
            try{if(!gate.WaitOne(manual?15000:0))throw new TimeoutException();}catch(AbandonedMutexException){}
            try{
                var bytes=Fetch(Manifest,4096);
                var release=ReadRelease(bytes);
                if(release.Number>current){
                    if(!manual&&!Enabled)return null;
                    var exe=Fetch(Repo+"/releases/download/v"+release.Number+"/"+Asset,release.Size);
                    using(var stream=new MemoryStream(exe))VerifyStream(stream,release);
                    AtomicWrite(SetupPath(release),exe);
                    AtomicWrite(marker,bytes);
                }
                File.WriteAllText(checkedFile,current.ToString());
                return release.Number;
            }finally{gate.ReleaseMutex();}
        }
    }
    internal void Background()
    {
        if(!Enabled)return;
        ThreadPool.QueueUserWorkItem(delegate{
            try{Check(false);}
            catch(Exception){/* Network failures never prevent offline planning. Manual check reports errors. */}
        });
    }
    protected virtual void StartInstaller(string file)
    {
        var cmd=new ProcessStartInfo(file,"/S /UPDATE"){UseShellExecute=false,WorkingDirectory=folder};
        using(var process=Process.Start(cmd)){
            if(process==null)throw new IOException();
        }
    }
    internal bool Apply(bool manual)
    {
        if(!File.Exists(marker)||(!manual&&!Enabled))return false;
        using(var gate=new Mutex(false,InstanceLock)){
            try{if(!gate.WaitOne(0))return false;}catch(AbandonedMutexException){}
            try{
                if(!File.Exists(marker))return false;
                if(new FileInfo(marker).Length>4096)throw new InvalidDataException();
                var release=ReadRelease(File.ReadAllBytes(marker));
                string file=SetupPath(release);
                if(release.Number<=current){File.Delete(marker);return false;}
                // Repeat verification immediately before execution. Hold the file
                // read-only until Windows has created the installer process.
                using(var input=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read)){
                    VerifyStream(input,release);
                    var info=FileVersionInfo.GetVersionInfo(file);
                    if(info.ProductName!=StartupWindow.NameOfApp||info.ProductVersion!=release.Number.ToString())
                        throw new InvalidDataException();
                    File.Delete(marker);
                    StartInstaller(file);
                }
                return true;
            }finally{gate.ReleaseMutex();}
        }
    }
    internal bool OnLaunch()
    {
        try{
            if(!Installed)return false;
            string used=Path.Combine(folder,"setup-"+current+".exe");
            if(File.Exists(used))try{File.Delete(used);}catch(IOException){}
            if(Apply(false))return true;
        }catch(Exception){/* Apply failed: keep the existing program usable. */}
        try{if(Installed)Background();}catch(Exception){}
        return false;
    }
}
