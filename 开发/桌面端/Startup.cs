using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;

// Keep a real taskbar window until the desktop UI is both visible and connected.
// Starting a browser process does not by itself mean that a window was opened.
internal class StartupWindow : Form
{
    internal const string NameOfApp="瓦尔神庙助手";
    internal const string Version="1.7.0";
    internal const string SingleInstance=@"Local\VaalTemplePlanner.Screenshot";
    const string LocalPage=NameOfApp+".html";
    readonly byte[] html;
    readonly string dir, logPath;
    readonly bool diagnostics;
    readonly Label heading=new Label(), hint=new Label();
    readonly TextBox report=new TextBox();
    readonly Button retry=new Button(), web=new Button(), copy=new Button(), choose=new Button();
    readonly System.Windows.Forms.Timer pulse=new System.Windows.Forms.Timer{Interval=180};
    readonly Stopwatch elapsed=new Stopwatch();
    readonly StringBuilder messages=new StringBuilder();
    Mutex gate;
    bool owns, waiting, active, allowLog;
    int attempt;
    long joined=-1;
    bool triedRaise,systemTried,preferChrome;
    string browser,chrome,edge,operation,bootstrap,manual,launchedExe;
    string PreferencePath{get{return Path.Combine(dir,"BrowserPath.txt");}}
    GameHotkey host;

    internal StartupWindow(byte[] page,string folder,bool diagnose)
    {
        html=page;dir=folder;logPath=Path.Combine(folder,"启动诊断.txt");diagnostics=diagnose;
        Text=NameOfApp+" "+Version+(diagnose?" · 启动诊断":" · 正在打开");
        StartPosition=FormStartPosition.CenterScreen;
        AutoScaleDimensions=new SizeF(96f,96f);
        AutoScaleMode=AutoScaleMode.Dpi;
        ClientSize=new Size(578,337);
        BackColor=Color.FromArgb(16,27,32);ForeColor=Color.FromArgb(234,242,240);
        Font=new Font("Microsoft YaHei UI",9.5f);
        FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;
        try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch(Exception){}
        heading.SetBounds(22,18,534,36);heading.Font=new Font(Font.FontFamily,15,FontStyle.Bold);
        heading.ForeColor=Color.FromArgb(125,230,199);
        hint.SetBounds(23,61,532,49);hint.ForeColor=Color.FromArgb(211,223,222);
        report.SetBounds(24,114,530,141);report.ReadOnly=true;report.Multiline=true;
        report.ScrollBars=ScrollBars.Vertical;report.BorderStyle=BorderStyle.FixedSingle;
        report.BackColor=Color.FromArgb(10,19,22);report.ForeColor=Color.FromArgb(187,211,209);
        report.Font=new Font(Font.FontFamily,9);
        Controls.AddRange(new Control[]{heading,hint,report});
        SetupButton(copy,"复制诊断",24,103,false);
        SetupButton(web,"备用网页版（无 F9）",135,150,false);
        SetupButton(choose,"选择浏览器",293,124,false);
        SetupButton(retry,"重新尝试",425,129,true);
        copy.Click+=delegate{
            try{Clipboard.SetText(messages.ToString());copy.Text="已复制诊断";}
            catch(Exception){report.SelectAll();report.Focus();hint.Text="请按 Ctrl + C 复制选中的诊断信息。";}
        };
        web.Click+=delegate { OpenBackup(); };
        choose.Click+=delegate { RunSafe(SelectBrowser); };
        retry.Click+=delegate { RunSafe(BeginStart); };
        retry.Enabled=choose.Enabled=false;
        Status("正在启动"+NameOfApp,"正在检查本机浏览器和截图服务，请稍候。");
        pulse.Tick+=delegate { RunSafe(TickStartup); };
    }
    void SetupButton(Button button,string caption,int left,int width,bool filled)
    {
        button.SetBounds(left,277,width,38);button.Text=caption;button.FlatStyle=FlatStyle.Flat;
        button.FlatAppearance.BorderColor=Color.FromArgb(73,117,109);
        button.BackColor=filled?Color.FromArgb(119,220,194):Color.FromArgb(26,48,49);
        button.ForeColor=filled?Color.FromArgb(12,40,37):Color.FromArgb(202,233,225);
        Controls.Add(button);
    }
    protected override void OnShown(EventArgs args)
    {
        base.OnShown(args);
        BeginInvoke(new Action(delegate{
            if(!IsDisposed)RunSafe(delegate{if(diagnostics)Diagnose();else BeginStart();});
        }));
    }
    internal string ReportText{get{return messages.ToString();}}
    internal string CurrentStatus{get{return heading.Text;}}
    internal bool DesktopStarted{get{return active;}}
    internal bool HotkeyStarted{get{return host!=null&&host.Running;}}
    internal bool CanRetry{get{return retry.Enabled;}}
    internal virtual string InstanceName{get{return SingleInstance;}}
    internal virtual int WaitMillis{get{return 9000;}}
    internal virtual bool HasViewer(){return GameHotkey.FindAssistant(host==null?null:host.Channel.Port)!=IntPtr.Zero;}
    internal virtual bool BringViewer(){return GameHotkey.RaiseAssistant(host==null?null:host.Channel.Port);}
    internal virtual GameHotkey NewHost(){return new GameHotkey(dir);}
    void Status(string title,string detail){heading.Text=title;hint.Text=detail;}
    internal static string ErrorCode(Exception e)
    {
        var native=e as Win32Exception;
        return e.GetType().Name+" "+(native==null?"0x"+e.HResult.ToString("X8"):native.NativeErrorCode.ToString());
    }
    void Log(string s)
    {
        messages.Append(DateTime.Now.ToString("HH:mm:ss  ")).AppendLine(s);
        report.Text=messages.ToString();report.SelectionStart=report.TextLength;report.ScrollToCaret();
        copy.Text="复制诊断";
        if(allowLog)try{File.WriteAllText(logPath,report.Text,new UTF8Encoding(true));}catch(Exception){}
    }
    void RunSafe(Action action)
    {
        try{action();}
        catch(Exception ex){
            Log((operation??"初始化")+"失败 · "+ErrorCode(ex));
            Failed("启动遇到问题","可重新尝试，或用备用网页版粘贴截图。请保留下方诊断信息以便排查。");
        }
    }
    internal virtual string FindBrowser(bool isEdge)
    {
        string source;
        string found=BrowserLocator.Find(isEdge,out source);
        if(found!=null&&source!="常用目录")Log("已通过"+source+"找到 "+(isEdge?"Edge":"Chrome"));
        return found;
    }
    void SelectBrowser()
    {
        using(var dialog=new OpenFileDialog()){
            dialog.Title="选择 Edge 的 msedge.exe 或 Chrome 的 chrome.exe，连接成功后记住选择";
            dialog.Filter="Edge 或 Chrome|msedge.exe;chrome.exe";
            dialog.CheckFileExists=true;dialog.Multiselect=false;dialog.RestoreDirectory=true;
            if(dialog.ShowDialog(this)==DialogResult.OK)StartSelected(dialog.FileName);
        }
    }
    internal void StartSelected(string file)
    {
        string selected=BrowserLocator.Validate(file);
        if(selected==null){
            Status("请选择浏览器主程序","请在本机安装目录里选择 msedge.exe 或 chrome.exe。");
            return;
        }
        BeginStartWith(selected);
    }
    string RememberedBrowser()
    {
        try{
            if(File.Exists(PreferencePath)&&new FileInfo(PreferencePath).Length<8192)
                return BrowserLocator.Validate(File.ReadAllText(PreferencePath));
        }catch(Exception){Log("无法读取上次选择，将自动查找浏览器");}
        return null;
    }
    void SaveChoice()
    {
        if(manual==null||!String.Equals(manual,launchedExe,StringComparison.OrdinalIgnoreCase))return;
        try{
            Launcher.UpdatePage(PreferencePath,Encoding.UTF8.GetBytes(manual));
            Log("已记住选择的 "+browser);
        }catch(Exception){Log("无法保存浏览器选择，本次连接仍然可用");}
        manual=null;
    }
    static string BrowserInfo(string exe)
    {
        if(String.IsNullOrEmpty(exe))return "未找到程序路径";
        try{return FileVersionInfo.GetVersionInfo(exe).FileVersion??"已找到";}
        catch(Exception){return "已找到";}
    }
    void EnvironmentInfo()
    {
        operation="检查浏览器";
        Log("助手 "+Version+"　"+DateTime.Now.ToString("yyyy-MM-dd")+"　"+(Environment.Is64BitOperatingSystem?"64":"32")+" 位 Windows　CLR "+Environment.Version);
        edge=FindBrowser(true);chrome=FindBrowser(false);
        string preferred=manual??RememberedBrowser();
        preferChrome=preferred!=null&&String.Equals(Path.GetFileName(preferred),BrowserLocator.Chrome,StringComparison.OrdinalIgnoreCase);
        if(preferred!=null){
            if(preferChrome)chrome=preferred;else edge=preferred;
            Log((manual==null?"沿用上次选择的 ":"本次选择了 ")+(preferChrome?"Chrome":"Edge"));
        }
        Log("Edge  "+BrowserInfo(edge)+"　|　Chrome  "+BrowserInfo(chrome));
        Log("安装目录备用网页"+(File.Exists(BackupPath())?"可用":"未找到，可从程序导出"));
    }
    void Diagnose()
    {
        retry.Enabled=choose.Enabled=true;retry.Text="启动桌面版";
        Status("启动诊断","可点「启动桌面版」自动连接。若无法启动，点「选择浏览器」指定 Edge 或 Chrome。");
        EnvironmentInfo();
        operation="检查数据目录";
        try{
            Directory.CreateDirectory(dir);
            string temp=Path.Combine(dir,Guid.NewGuid().ToString("N")+".tmp");
            using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None,1,FileOptions.DeleteOnClose))file.WriteByte(1);
            Log("助手数据目录可写");
        }catch(Exception e){Log("助手数据目录无法写入 · "+ErrorCode(e));}
        try{
            using(var test=new LocalBridge("Off",delegate(string key){return "disabled";}))
                Log("本机截图服务可以监听回环地址");
        }catch(Exception e){Log("本机截图服务初始化失败 · "+ErrorCode(e));}
        if(File.Exists(logPath)){
            try{
                if(new FileInfo(logPath).Length<=16384)
                    Log("上次启动记录\r\n"+File.ReadAllText(logPath).TrimEnd());
            }catch(IOException){Log("暂时无法读取启动记录");}
        }else Log("未找到新版的启动记录");
        report.SelectionStart=0;report.ScrollToCaret();
    }
    internal virtual string BackupPath(){return Path.Combine(AppDomain.CurrentDomain.BaseDirectory,LocalPage);}
    internal virtual void OpenFile(string path)
    {
        using(var p=Process.Start(new ProcessStartInfo(path){UseShellExecute=true})){}
    }
    internal void OpenBackup()
    {
        try{
            string path=BackupPath();
            if(!File.Exists(path)){
                Directory.CreateDirectory(dir);
                path=Path.Combine(dir,"备用网页版.html");Launcher.UpdatePage(path,html);
            }
            OpenFile(path);
            Log("已请求打开备用网页版");
            StopPending();
            Status("已请求打开备用网页版","可在浏览器里粘贴或拖入截图。网页版使用独立存档，不支持 F9。若无窗口，请从开始菜单打开「备用网页版」。");
            retry.Enabled=choose.Enabled=true;retry.Text="启动桌面版";
        }catch(Exception e){
            Log("备用网页版打开失败 · "+ErrorCode(e));
            Status("请用浏览器打开网页","从安装目录中找到「瓦尔神庙助手.html」，选择用现代浏览器打开。");
        }
    }

    void BeginStart(){BeginStartWith(null);}
    void BeginStartWith(string selected)
    {
        StopPending();
        manual=selected;systemTried=false;
        messages.Clear();retry.Enabled=choose.Enabled=false;retry.Text="重新尝试";active=false;
        Text=NameOfApp+" "+Version+" · 正在打开";
        Status("正在打开助手","正在检查浏览器和本机截图服务。");
        operation="检查已有窗口";
        gate=new Mutex(false,InstanceName);
        waiting=true;elapsed.Restart();pulse.Start();TickStartup();
    }
    void Acquire()
    {
        try{owns=gate.WaitOne(0);}catch(AbandonedMutexException){owns=true;}
        if(!owns){
            if(BringViewer()){Close();return;}
            if(elapsed.ElapsedMilliseconds>=5800){
                Log("正在运行的实例未能恢复窗口");
                Failed("已有助手正在运行","请关掉另一个助手窗口，再点「重新尝试」。也可以直接使用备用网页版。");
            }else Status("正在查找已有窗口","助手可能刚刚关闭，正在等待上一份程序退出。");
            return;
        }
        waiting=false;operation="创建数据目录";
        Directory.CreateDirectory(dir);allowLog=true;
        EnvironmentInfo();
        attempt=0;LaunchNext();
    }
    internal static ProcessStartInfo BrowserCommand(string exe,string profile,string url,bool normalWindow)
    {
        string args="--no-first-run --no-default-browser-check --disable-sync --disable-background-networking "+
            "--user-data-dir=\""+profile+"\" "+(normalWindow?"--disable-gpu --new-window \"":"--app=\"")+url+"\"";
        return new ProcessStartInfo(exe,args){UseShellExecute=false,WindowStyle=ProcessWindowStyle.Normal};
    }
    internal virtual void StartBrowser(ProcessStartInfo command)
    {
        using(var process=Process.Start(command)){
            if(process==null)throw new InvalidOperationException("未启动浏览器");
        }
    }
    // Shell file associations may drop a URL fragment. Open an actual HTML file,
    // then replace it with the stable desktop URL in the same directory. Keep the
    // session credential out of the saved planner page, file name and diagnostics.
    internal static string WriteBootstrap(string folder,LocalBridge channel)
    {
        string path=Path.Combine(folder,"open-"+Guid.NewGuid().ToString("N")+".html");
        string page="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\">"+
            "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">"+
            "<meta name=\"referrer\" content=\"no-referrer\"><title>正在连接瓦尔神庙助手</title>"+
            "<script>location.replace('"+Uri.EscapeDataString(LocalPage)+channel.Fragment+"')</script>"+
            "<p>正在连接桌面截图服务。若没有跳转，请在助手启动窗口点「选择浏览器」，指定 Edge 或 Chrome。</p></html>";
        var data=new UTF8Encoding(false).GetBytes(page);
        bool created=false;
        try{
            using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                created=true;output.Write(data,0,data.Length);
            }
            return path;
        }catch{
            if(created)try{File.Delete(path);}catch(Exception){}
            throw;
        }
    }
    void ClearBootstrap()
    {
        if(bootstrap==null)return;
        try{File.Delete(bootstrap);bootstrap=null;}
        catch(IOException){}
        catch(UnauthorizedAccessException){}
    }
    void LaunchNext()
    {
        if(host!=null){host.Dispose();host=null;}
        ClearBootstrap();
        if(systemTried){
            Failed("未能打开桌面窗口","点「选择浏览器」，指定 Edge 的 msedge.exe 或 Chrome 的 chrome.exe。也可打开备用网页版粘贴截图。");
            return;
        }
        systemTried=(edge==null&&chrome==null)||attempt>=2;
        bool second=attempt++>0;
        bool useEdge=edge!=null&&(chrome==null||(second?preferChrome:!preferChrome));
        launchedExe=systemTried?null:(useEdge?edge:chrome);
        browser=systemTried?"系统关联浏览器":(useEdge?"Edge":"Chrome");
        string file=Path.Combine(dir,LocalPage);
        operation="初始化截图服务";
        host=NewHost();
        // No capture or persistent key registration before an authenticated page connects.
        host.Start();
        operation="更新本地页面";
        Launcher.UpdatePage(file,Launcher.DesktopPage(html,host.Channel.Port));
        operation="启动 "+browser;
        try{
            if(systemTried){
                Status("正在用系统浏览器连接桌面版","请稍候。连接成功后即可使用截图键。浏览器配置不同，存档可能不同。");
                Log("正在通过系统 HTML 关联打开桌面版，等待截图服务连接");
                bootstrap=WriteBootstrap(dir,host.Channel);
                OpenFile(bootstrap);
            }else{
                string profile=Path.Combine(dir,useEdge?"EdgeProfile":"ChromeProfile");
                string url=new Uri(Path.GetFullPath(file)).AbsoluteUri+host.Channel.Fragment;
                Status(second?"正在切换到兼容模式":"正在打开 "+browser+" 窗口",
                    second?"首次启动未成功，正在尝试普通浏览器窗口。不同浏览器的存档相互独立。":
                    "请稍候。窗口出现后，助手会自动连接本机截图服务。");
                StartBrowser(BrowserCommand(launchedExe,profile,url,second));
                Log("已请求 "+browser+(second?" 普通窗口":" 独立窗口")+"，等待页面响应");
            }
            joined=-1;triedRaise=false;elapsed.Restart();
        }catch(Exception e){
            Log(browser+" 启动失败 · "+ErrorCode(e));LaunchNext();
        }
    }
    void TickStartup()
    {
        if(waiting){Acquire();return;}
        if(host==null||active)return;
        long now=elapsed.ElapsedMilliseconds;
        if(host.Channel.Connected){
            ClearBootstrap();
            if(joined<0){joined=now;SaveChoice();Log("页面已连接，截图键服务正在运行");}
            if(now-joined<300)return;
            if(!triedRaise||now-joined>3500&&HasViewer()){
                triedRaise=true;
                if(BringViewer()){
                    pulse.Stop();
                    active=true;Log("已确认助手窗口可见");
                    Hide();return;
                }
            }
            if(now-joined>3500){
                pulse.Stop();
                Log("桌面服务已启用，未能自动定位浏览器窗口");
                Status("已连接，请切回助手页面","若已看到助手页面，可最小化此窗口后继续用截图键。找不到页面时再点「重新尝试」。");
                retry.Enabled=choose.Enabled=true;
            }
            return;
        }
        joined=-1;
        if(now<WaitMillis)return;
        ClearBootstrap();
        if(HasViewer()){
            if(!retry.Enabled){
                Log(browser+" 窗口已出现，但截图服务尚未连接");
                Status("窗口已打开，截图键暂不可用","可先粘贴截图。若仍未连上，请关掉助手页面，再点「选择浏览器」或「重新尝试」。");
                retry.Enabled=choose.Enabled=true;BringViewer();
            }
            return;
        }
        Log(browser+" 未检测到窗口和页面连接");
        LaunchNext();
    }
    void StopPending()
    {
        pulse.Stop();waiting=false;allowLog=false;
        ClearBootstrap();
        if(host!=null){host.Dispose();host=null;}
        if(gate!=null){
            if(owns){gate.ReleaseMutex();owns=false;}
            gate.Dispose();gate=null;
        }
    }
    void Failed(string title,string description)
    {
        Log(title);
        StopPending();Status(title,description);
        Text=NameOfApp+" "+Version+" · 启动诊断";retry.Enabled=choose.Enabled=true;
    }
    protected override void Dispose(bool disposing)
    {
        if(disposing){StopPending();pulse.Dispose();}
        base.Dispose(disposing);
    }
}
