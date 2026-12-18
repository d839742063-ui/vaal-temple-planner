// Isolated launcher tests. No production profile, active mutex or real hotkey.
using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Text;
using System.Windows.Forms;
using System.Diagnostics;
using System.Threading;

internal sealed class StartupProbe : StartupWindow
{
    readonly string scenario,folder,guard;
    public int launched;
    public string fallback,redirect;
    string Custom{get{return Path.Combine(folder,"chrome.exe");}}
    bool connected;
    Uri endpoint;
    HttpWebResponse session;
    internal StartupProbe(byte[] html,string dir,string kind) : base(html,dir,kind=="diagnose"||kind=="manual")
    {
        scenario=kind;folder=dir;guard=@"Local\VaalTest-"+Guid.NewGuid().ToString("N");
        // The invisible test window still goes through the real form/message lifecycle.
        ShowInTaskbar=false;Opacity=0;ShowIcon=false;
    }
    protected override bool ShowWithoutActivation {get{return true;}}
    internal override string InstanceName{get{return guard;}}
    internal override int WaitMillis{get{return 490;}}
    internal override bool BringViewer(){return connected&&scenario!="unmatched-viewer";}
    internal override bool HasViewer(){return scenario=="visible-no-bridge"||connected;}
    internal override string FindBrowser(bool isEdge)
    {
        if(scenario=="missing"||scenario=="system"||scenario=="system-blocked"||scenario=="chrome"&&isEdge||scenario=="edge"&&!isEdge)return null;
        return isEdge?"msedge.exe":"chrome.exe";
    }
    internal override string BackupPath(){return Path.Combine(folder,"standalone","瓦尔神庙助手.html");}
    internal override void OpenFile(string path)
    {
        if(!Path.GetFileName(path).StartsWith("open-")){fallback=path;return;}
        redirect=path;
        if(scenario=="system-blocked")throw new System.ComponentModel.Win32Exception(1155);
        string page=File.ReadAllText(path);
        string marker="location.replace('";
        int pos=page.IndexOf(marker,StringComparison.Ordinal)+marker.Length;
        string link=page.Substring(pos,page.IndexOf("')",pos,StringComparison.Ordinal)-pos);
        // Resolve against a file: URL as a browser would, not an implicit Windows path
        // where .NET treats the fragment delimiter as another filename character.
        var uri=new Uri(new Uri(new Uri(path).AbsoluteUri),link);
        Assert(uri.LocalPath==Path.Combine(folder,"瓦尔神庙助手.html"),"not stable desktop page");
        CheckPage(uri);
    }
    sealed class Host : GameHotkey {
        internal Host(string dir):base(dir){}
        protected override uint KeyModifiers{get{return base.KeyModifiers|0x0007;}}
        protected override IntPtr Foreground(){return IntPtr.Zero;}
        protected override IntPtr GameWindow(){return IntPtr.Zero;}
        protected override void CaptureGame(IntPtr h){throw new Exception("no screen access during test");}
    }
    internal override GameHotkey NewHost(){
        if(scenario=="blocked")throw new UnauthorizedAccessException("SECRET MUST NOT LEAK");
        return new Host(folder);
    }
    internal override void StartBrowser(ProcessStartInfo launch)
    {
        ++launched;
        if(scenario=="denied")throw new System.ComponentModel.Win32Exception(5);
        if(launched==2&&scenario=="edge"&&launch.FileName!="msedge.exe")throw new Exception("wrong Edge");
        if(launched==2&&scenario=="timeout"&&launch.FileName!="chrome.exe")throw new Exception("wrong Chrome");
        if(launched==1&&scenario=="chrome"&&launch.FileName!="chrome.exe")throw new Exception("no Chrome");
        if(scenario=="manual"||scenario=="remembered"){
            Assert(launch.FileName==Custom&&launch.Arguments.Contains("ChromeProfile"),"wrong manual browser");
        }
        if(launch.Arguments.Contains("--new-window")!=(launched==2))throw new Exception("mode");
        int start=launch.Arguments.IndexOf("file://",StringComparison.Ordinal);
        CheckPage(new Uri(launch.Arguments.Substring(start).TrimEnd('"')));
    }
    void CheckPage(Uri uri)
    {
        if(!File.Exists(uri.LocalPath)||!uri.Fragment.StartsWith("#vt="))throw new Exception("URI error");
        var ch=uri.Fragment.Substring(4).Split('.');
        if(!File.ReadAllText(uri.LocalPath).Contains("connect-src http://127.0.0.1:"+ch[0]+";"))throw new Exception("missing CSP");
        if(scenario=="success"||scenario=="chrome"||scenario=="unmatched-viewer"||scenario=="retry"&&launched==2||
            scenario=="system"||scenario=="late-system"&&redirect!=null||scenario=="manual"||scenario=="remembered"){
            endpoint=new Uri("http://127.0.0.1:"+ch[0]+"/"+ch[1]+"/events");
            var request=(HttpWebRequest)WebRequest.Create(endpoint);
            request.Proxy=null;request.Timeout=2000;
            session=(HttpWebResponse)request.GetResponse();
            connected=session.StatusCode==HttpStatusCode.OK;
        }
    }
    static void Assert(bool value,string message){if(!value)throw new Exception(message);}
    void WaitFor(Func<bool> test)
    {
        var sw=Stopwatch.StartNew();
        while(!test()&&sw.ElapsedMilliseconds<4800){Application.DoEvents();Thread.Sleep(25);}
        Application.DoEvents();
        Assert(test(),scenario+" timed out. "+ReportText);
    }
    void Check()
    {
        Show();
        if(scenario=="manual"){
            WaitFor(()=>CanRetry);
            StartSelected(Path.Combine(folder,"启动验证.exe"));
            Assert(CurrentStatus.Contains("请选择")&&launched==0,"invalid selection");
            File.WriteAllText(Custom,"dummy executable for isolated path checks");
            Assert(BrowserLocator.Validate("\""+Custom+"\"",BrowserLocator.Chrome)==Custom,"quoted path");
            Assert(BrowserLocator.Validate(Custom,BrowserLocator.Edge)==null,"wrong browser");
            Assert(BrowserLocator.Validate("\""+Custom+"\" --anything")==null,"command not path");
            Assert(BrowserLocator.Validate(@"\\host\share\chrome.exe")==null,"UNC executable");
            StartSelected(Custom);
        }
        if(scenario=="success"||scenario=="chrome"||scenario=="retry"||scenario=="system"||scenario=="late-system"||
           scenario=="manual"||scenario=="remembered"){
            WaitFor(()=>DesktopStarted);
            int count=scenario=="system"?0:scenario=="retry"||scenario=="late-system"?2:1;
            Assert(!Visible&&connected&&HotkeyStarted&&launched==count,"successful handoff");
            Assert((redirect!=null)==(scenario=="system"||scenario=="late-system"),"redirect path");
            if(scenario=="manual")Assert(File.ReadAllText(Path.Combine(folder,"BrowserPath.txt"))==Custom,"save browser");
            session.Close();
        }else{
            WaitFor(()=>CanRetry);
            Assert(Visible,"startup did not stay visible");
            Assert(!ReportText.Contains("SECRET")&&!ReportText.Contains("#vt=")&&!ReportText.Contains(folder),"log privacy");
            if(scenario=="unmatched-viewer"){
                Assert(connected&&HotkeyStarted&&CurrentStatus.Contains("已连接"),"hotkey blocked by missing title");
                session.Close();
            }else if(scenario=="diagnose"){
                Assert(launched==0&&ReportText.Contains("上次启动记录")&&ReportText.Contains("可写"),"diagnose");
            }else if(scenario=="blocked"){
                Assert(launched==0&&ReportText.Contains("UnauthorizedAccessException"),"denied profile");
            }else if(scenario=="missing"||scenario=="system-blocked"){
                Assert(launched==0&&redirect!=null&&CurrentStatus.Contains("未能打开")&&!HotkeyStarted,"missing browser");
                Assert(!ReportText.Contains("Exception 0x"),"unexpected error: "+ReportText);
                OpenBackup();
                Assert(File.Exists(fallback)&&fallback==(File.Exists(BackupPath())?BackupPath():Path.Combine(folder,"备用网页版.html")),"backup path");
            }else if(scenario=="visible-no-bridge"){
                Assert(launched==1&&CurrentStatus.Contains("暂不可用"),"manual import");
            }else{
                Assert(launched==2&&redirect!=null&&CurrentStatus.Contains("未能打开")&&!ReportText.Contains("Exception 0x"),"no window: "+ReportText);
                if(scenario=="timeout"){
                    using(var bitmap=new Bitmap(Width,Height)){
                        DrawToBitmap(bitmap,new Rectangle(0,0,Width,Height));
                        bitmap.Save(Path.Combine(Path.GetDirectoryName(folder),"启动失败示例.png"),System.Drawing.Imaging.ImageFormat.Png);
                    }
                    Directory.CreateDirectory(Path.GetDirectoryName(BackupPath()));
                    File.Copy(fallback??Path.Combine(folder,"备用网页版.html"),BackupPath(),true);
                    OpenBackup();Assert(fallback==BackupPath(),"installed fallback");
                }
            }
        }
        Assert(!File.Exists(redirect)&&Directory.GetFiles(folder,"open-*.html").Length==0,"redirect cleanup");
        Assert(!ReportText.Contains("#vt=")&&!ReportText.Contains(folder),"private data in logs");
        Console.WriteLine("PASS "+scenario);
        Close();
    }
    [STAThread] static int Main(string[] args)
    {
        Console.OutputEncoding=new UTF8Encoding(false);
        GameHotkey.SetDpi();
        Application.EnableVisualStyles();
        var screen=new[]{new Rectangle(0,0,1920,1040)};
        Assert(!GameHotkey.VisibleOnScreen(new Rectangle(-1300,0,1280,720),screen),"missing monitor");
        Assert(GameHotkey.VisibleOnScreen(new Rectangle(120,10,1280,720),screen),"primary screen");
        byte[] data=File.ReadAllBytes(args[0]);
        foreach(string kind in new[]{"missing","timeout","diagnose","edge","denied","blocked","visible-no-bridge","success","chrome","retry","unmatched-viewer","system-blocked","system","late-system","manual","remembered"}){
            try{using(var probe=new StartupProbe(data,args[1],kind))probe.Check();}
            catch(Exception e){Console.Error.WriteLine("FAIL "+kind+" "+e.Message);return 1;}
            Application.DoEvents();
        }
        return 0;
    }
}
