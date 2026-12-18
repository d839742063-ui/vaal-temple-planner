using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

// Short-lived Win32 registration. No keyboard hook. No game-memory access.
internal class GameHotkey : Control
{
    internal const int KeyId=0x534;
    const int TestId=0x535, WM_HOTKEY=0x312;
    const uint NoRepeat=0x4000;
    protected virtual uint KeyModifiers{get{return NoRepeat;}}
    const string DefaultKey="F9";
    readonly string settings;
    readonly Timer clock = new Timer { Interval = 60 };
    readonly Stopwatch elapsed=Stopwatch.StartNew();
    long lastConnected, lastAttempt=-5000, lastCapture=-2000;
    string selected;
    bool registered, everConnected, keyBusy;
    IntPtr active, lastChecked;
    long nextCheck,checkViewerAt,delayedUntil;
    int countdown;
    string status="",lastReason="",trigger="";
    internal bool Running{get{return clock.Enabled;}}
    protected virtual int DelayMillis{get{return 5000;}}
    protected virtual bool ViewerOpen(){return FindAssistant(Channel.Port)!=IntPtr.Zero;}
    internal readonly LocalBridge Channel;

    [DllImport("user32.dll", SetLastError=true)] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint mods,uint vk);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr hwnd,int how);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd,StringBuilder title,int length);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,StringBuilder name,int length);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd,out BoundsRect rect);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd,out BoundsRect rect);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int w,int h,uint flags);
    [DllImport("user32.dll")] static extern bool FlashWindow(IntPtr hwnd,bool invert);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hwnd,ref Point point);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr mode);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [StructLayout(LayoutKind.Sequential)] struct BoundsRect { public int Left,Top,Right,Bottom; }
    delegate bool FindWindow(IntPtr hwnd,IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumWindows(FindWindow callback,IntPtr param);

    internal static void SetDpi()
    {
        try { if(SetProcessDpiAwarenessContext(new IntPtr(-4)))return; }
        catch(EntryPointNotFoundException){}
        SetProcessDPIAware();
    }

    static string Title(IntPtr hwnd)
    {
        var t=new StringBuilder(512);
        GetWindowText(hwnd,t,t.Capacity);
        return t.ToString();
    }

    internal static IntPtr FindAssistant(string port=null)
    {
        IntPtr found=IntPtr.Zero;
        string title="瓦尔神庙助手 "+StartupWindow.Version+" · 流放之路 2 ["+(port==null?"":port+"]");
        EnumWindows(delegate(IntPtr hwnd, IntPtr arg) {
            if(!IsWindowVisible(hwnd)||!Title(hwnd).Contains(title))return true;
            var cls=new StringBuilder(128);
            GetClassName(hwnd,cls,cls.Capacity);
            if(!cls.ToString().StartsWith("Chrome_WidgetWin_",StringComparison.Ordinal)&&cls.ToString()!="MozillaWindowClass")return true;
            found=hwnd;return false;
        },IntPtr.Zero);
        return found;
    }
    internal static bool VisibleOnScreen(Rectangle rect,Rectangle[] screens)
    {
        foreach(var screen in screens){
            var part=Rectangle.Intersect(rect,screen);
            if(part.Width>=100&&part.Height>=60)return true;
        }
        return false;
    }
    internal static bool RaiseAssistant(string port=null)
    {
        IntPtr found=FindAssistant(port);
        if(found==IntPtr.Zero)return false;
        if(IsIconic(found)){
            ShowWindowAsync(found,9);
            for(int i=0;i<5&&IsIconic(found);i++)System.Threading.Thread.Sleep(20);
            if(IsIconic(found))return false;
        }
        BoundsRect r;
        if(!GetWindowRect(found,out r))return false;
        var screens=Array.ConvertAll(Screen.AllScreens,s=>s.WorkingArea);
        if(!VisibleOnScreen(Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom),screens)){
            Rectangle work=Screen.PrimaryScreen.WorkingArea;
            int w=Math.Min(1340,work.Width),h=Math.Min(850,work.Height);
            ShowWindowAsync(found,9);
            if(!SetWindowPos(found,IntPtr.Zero,work.Left+(work.Width-w)/2,work.Top+(work.Height-h)/2,w,h,0x4004))return false;
            System.Threading.Thread.Sleep(50);
            if(!GetWindowRect(found,out r)||!VisibleOnScreen(Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom),screens))return false;
        }
        if(!SetForegroundWindow(found))
        {
            // Windows can delay focus while the app is being restored.
            for(int i=0;i<4&&GetForegroundWindow()!=found;i++)
            {
                System.Threading.Thread.Sleep(35);
                if(SetForegroundWindow(found))break;
            }
        }
        if(GetForegroundWindow()!=found)FlashWindow(found,true);
        return IsWindowVisible(found)&&!IsIconic(found);
    }

    static string GameTitle(string title)
    {
        return title.ToLowerInvariant().Replace(" ","").Replace("　","").Replace("：","")
            .Replace(":","").Replace("·","").Replace("-","").Replace("—","").Replace("２","2")
            .Replace("《","").Replace("》","").Replace("ⅱ","2").Replace("ii","2");
    }
    internal static bool MatchGame(string process,string title,string cls)
    {
        string p=process.ToLowerInvariant();
        string t=GameTitle(title);
        bool named=p.StartsWith("pathofexile",StringComparison.Ordinal)||p=="poe2"||p=="poe2_x64"||p=="poe2client";
        bool gameClass=cls.StartsWith("POEWindowClass",StringComparison.OrdinalIgnoreCase);
        if(cls.StartsWith("Chrome_WidgetWin",StringComparison.OrdinalIgnoreCase)||p=="msedge"||p=="chrome"||p=="firefox")return false;
        // Exact national-client title for generic launchers or an unavailable process name.
        // Never infer a game from a loose title match on another application.
        if(!named&&!gameClass)return (p==""||p=="client"||p=="client_x64"||p=="poe"||p=="poe_x64")&&
            (t=="流放之路降临"||t=="流放之路降臨");
        return t.Contains("pathofexile2")||t.Contains("流放之路2")||t.Contains("流放之路降临")||
            t.Contains("流放之路降臨")||t.Contains("流亡黯道2")||t.Contains("패스오브엑자일2")||
            (gameClass && p.StartsWith("pathofexile2",StringComparison.Ordinal));
    }

    protected virtual IntPtr Foreground(){return GetForegroundWindow();}
    protected virtual IntPtr GameWindow()
    {
        IntPtr hwnd=Foreground();
        if(hwnd==IntPtr.Zero||IsIconic(hwnd))return IntPtr.Zero;
        string name="";
        var cls=new StringBuilder(128);
        GetClassName(hwnd,cls,cls.Capacity);
        uint pid;
        if(GetWindowThreadProcessId(hwnd,out pid)==0)return IntPtr.Zero;
        try { using(Process p=Process.GetProcessById((int)pid))name=p.ProcessName; }
        catch(ArgumentException) { return IntPtr.Zero; }
        catch(InvalidOperationException) {}
        catch(System.ComponentModel.Win32Exception) {}
        string title=Title(hwnd),kind=cls.ToString();
        if(MatchGame(name,title,kind))return hwnd;
        if(name.StartsWith("PathOfExile",StringComparison.OrdinalIgnoreCase)||kind.StartsWith("POEWindowClass",StringComparison.OrdinalIgnoreCase))
            Remember("检测到游戏进程，但窗口标题不匹配。请切回《流放之路：降临》游戏画面。");
        else if(GameTitle(title)=="流放之路降临")
            Remember("看到国服标题，但无法确认游戏进程。请确认打开的是游戏客户端，或改用粘贴截图。");
        return IntPtr.Zero;
    }

    internal static uint Code(string name)
    {
        switch(name){
            case "Insert": return 0x2D;
            case "Home": return 0x24;
            case "End": return 0x23;
            case "Pause": return 0x13;
            case "ScrollLock": return 0x91;
        }
        for(int i=2;i<=11;i++)if(name=="F"+i)return (uint)(0x6F+i);
        return 0;
    }

    internal GameHotkey(string folder)
    {
        settings=Path.Combine(folder,"ScreenshotKey.txt");
        selected=DefaultKey;
        if(File.Exists(settings))
        {
            try {
                string key=File.ReadAllText(settings).Trim();
                if(key=="Off"||Code(key)!=0)selected=key;
            }catch(IOException){}catch(UnauthorizedAccessException){}
        }
        IntPtr unused=Handle;
        Channel=new LocalBridge(selected,delegate(string name){
            if(IsDisposed||Disposing)return "助手已关闭";
            return (string)Invoke(new Func<string,string>(ChangeKey),name);
        },delegate{
            if(IsDisposed||Disposing)return "助手已关闭";
            return (string)Invoke(new Func<string>(Schedule));
        });
        clock.Tick+=OnTick;
    }
    internal void Start(){clock.Start();OnTick(null,EventArgs.Empty);}
    void Status(string text)
    {
        if(status==text)return;
        status=text;Channel.Send("status "+text);
    }
    void Remember(string text)
    {
        if(lastReason==text)return;
        lastReason=text;
        Channel.Send("last "+DateTime.Now.ToString("HH:mm:ss")+"　"+text);
    }
    string Schedule()
    {
        if(!Running||!Channel.Connected)return "截图服务未连接，请重新打开桌面版。";
        if(delayedUntil!=0)return "倒计时正在进行，请切回游戏。";
        delayedUntil=elapsed.ElapsedMilliseconds+DelayMillis;countdown=0;
        Remember("已启动延时截图。请立即切到游戏的神庙面板。");
        return null;
    }
    void CaptureError(string message)
    {
        Remember(trigger+message);
        Channel.Send("error "+message);
    }
    void Take(IntPtr hwnd,string from)
    {
        lastCapture=elapsed.ElapsedMilliseconds;
        delayedUntil=0;countdown=0;
        trigger=from+" · ";
        Remember(trigger+"收到截图请求");
        CaptureGame(hwnd);
    }
    void DropKey()
    {
        if(registered){UnregisterHotKey(Handle,KeyId);registered=false;}
        active=IntPtr.Zero;
    }
    bool Probe(string key)
    {
        if(key=="Off"||key==selected&&registered)return true;
        if(!RegisterHotKey(Handle,TestId,KeyModifiers,Code(key)))return false;
        UnregisterHotKey(Handle,TestId);
        return true;
    }
    void Busy(bool busy)
    {
        if(busy!=keyBusy){
            keyBusy=busy;
            Channel.Send((busy?"busy ":"key ")+selected);
        }
    }
    string ChangeKey(string key)
    {
        if(Code(key)==0&&key!="Off")return "不支持这个按键。";
        if(!Probe(key))return "这个键已被其他软件占用，请换一个。";
        try { File.WriteAllText(settings,key,Encoding.ASCII); }
        catch(IOException){return "无法保存，请检查本机存储空间。";}
        catch(UnauthorizedAccessException){return "没有写入助手配置目录的权限。";}
        DropKey();
        selected=key;
        keyBusy=false;
        lastAttempt=-5000;nextCheck=0;
        delayedUntil=0;countdown=0;
        Remember(key=="Off"?"已关闭按键截图。":"截图键已设为 "+key+"，请切到游戏测试。");
        Channel.Send("key "+selected);
        return null;
    }

    void OnTick(object sender,EventArgs args)
    {
        long now=elapsed.ElapsedMilliseconds;
        if(!Channel.Connected)
        {
            DropKey();
            if(delayedUntil!=0)Remember("连接断开，本次延时截图已取消。");
            delayedUntil=0;countdown=0;nextCheck=0;
            // Release the shortcut immediately, but allow suspended browser pages to reconnect.
            if(everConnected&&now-lastConnected>4000&&now>=checkViewerAt){
                checkViewerAt=now+1600;
                if(!ViewerOpen())Application.ExitThread();
            }
            return;
        }
        if(!everConnected){everConnected=true;Busy(!Probe(selected));}
        lastConnected=now;checkViewerAt=0;
        if(delayedUntil!=0){
            long left=delayedUntil-now;
            if(left<=0){
                delayedUntil=0;countdown=0;
                IntPtr target=GameWindow();
                if(target==IntPtr.Zero||target!=Foreground()){
                    trigger="延时截图 · ";
                    CaptureError("没有识别到前台游戏窗口，未截图。请切回神庙面板后再试。");
                }else Take(target,"延时截图");
                status="";return;
            }
            int seconds=(int)((left+999)/1000);
            if(countdown!=seconds){
                countdown=seconds;
                Status("还剩 "+seconds+" 秒，请切回游戏并移开鼠标。");
            }
        }
        if(selected=="Off"){
            if(delayedUntil==0)Status("截图键已关闭，仍可使用延时截图。");
            return;
        }
        IntPtr hwnd=Foreground();
        if(registered&&hwnd==active){
            if(delayedUntil==0)Status("已识别前台游戏，"+selected+" 已就绪。");
            return;
        }
        if(registered)DropKey();
        if(delayedUntil==0)Status(keyBusy?selected+" 已被占用，请改键或试用延时截图。":"已连接，等待游戏窗口切到前台。");
        if(hwnd==IntPtr.Zero||hwnd==lastChecked&&now<nextCheck)return;
        if(now-lastAttempt<1100&&keyBusy)return;
        lastChecked=hwnd;
        nextCheck=now+1100;
        hwnd=GameWindow();
        if(hwnd==IntPtr.Zero||hwnd!=Foreground())return;
        lastAttempt=now;
        registered=RegisterHotKey(Handle,KeyId,KeyModifiers,Code(selected));
        int error=registered?0:Marshal.GetLastWin32Error();
        if(registered){
            active=hwnd;nextCheck=0;
            if(delayedUntil==0){
                Status("已识别前台游戏，"+selected+" 已就绪。");
                Remember("已识别游戏并注册 "+selected+"，还没收到按键。若已按过，请改键或试延时截图。");
            }
        }else{
            Remember("已识别游戏，但 "+selected+" 注册失败，Windows 错误码 "+error+"。请换键。");
        }
        Busy(!registered);
    }

    protected override void WndProc(ref Message m)
    {
        if(m.Msg==WM_HOTKEY && m.WParam.ToInt32()==KeyId)
        {
            uint vk=(uint)((m.LParam.ToInt64()>>16)&0xffff);
            if(registered && vk==Code(selected) && Channel.Connected && elapsed.ElapsedMilliseconds-lastCapture>=700)
            {
                IntPtr hwnd=GameWindow();
                if(hwnd!=IntPtr.Zero && hwnd==active)
                {
                    Take(hwnd,selected);
                }
            }
            return;
        }
        base.WndProc(ref m);
    }

    protected virtual void CaptureGame(IntPtr target)
    {
        try
        {
            BoundsRect r;
            var origin=new Point();
            if(!GetClientRect(target,out r)||!ClientToScreen(target,ref origin))throw new InvalidOperationException();
            int w=r.Right-r.Left,h=r.Bottom-r.Top;
            if(w<440||h<360||w*(long)h>40000000||
                !SystemInformation.VirtualScreen.Contains(new Rectangle(origin.X,origin.Y,w,h)))
            {
                CaptureError("请把整个游戏窗口移到屏幕内，再按截图键。");
                RaiseAssistant(Channel.Port);
                return;
            }
            using(var bitmap=new Bitmap(w,h,PixelFormat.Format24bppRgb))
            {
                if(GetForegroundWindow()!=target){Remember(trigger+"已切离游戏，本次截图取消。");return;}
                using(var g=Graphics.FromImage(bitmap))g.CopyFromScreen(origin,Point.Empty,new Size(w,h),CopyPixelOperation.SourceCopy);
                if(GetForegroundWindow()!=target){Remember(trigger+"截图期间切离游戏，已丢弃图像。");return;}
                Deliver(bitmap);
                RaiseAssistant(Channel.Port);
            }
        }
        catch(Exception)
        {
            CaptureError("没能截到游戏画面，请试试无边框窗口模式，或粘贴截图。");
            RaiseAssistant(Channel.Port);
        }
    }

    internal void Deliver(Bitmap bitmap)
    {
        int lit=0;
        for(int j=1;j<16;j++)for(int i=1;i<24;i++)
        {
            Color color=bitmap.GetPixel(i*bitmap.Width/24,j*bitmap.Height/16);
            if(color.R+color.G+color.B>36)lit++;
        }
        if(lit<5){CaptureError("截图接近全黑，请把游戏切到无边框窗口再试。");return;}
        double factor=Math.Min(1,Math.Min(3600.0/bitmap.Width,1080.0/bitmap.Height));
        using(var data=new MemoryStream())
        {
            if(factor<1)
            {
                using(var small=new Bitmap((int)Math.Round(bitmap.Width*factor),(int)Math.Round(bitmap.Height*factor),PixelFormat.Format24bppRgb))
                {
                    using(var g=Graphics.FromImage(small)){
                        g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                        g.DrawImage(bitmap,0,0,small.Width,small.Height);
                    }
                    small.Save(data,ImageFormat.Png);
                }
            }
            else bitmap.Save(data,ImageFormat.Png);
            Channel.Send("image "+Convert.ToBase64String(data.GetBuffer(),0,(int)data.Length));
            Remember(trigger+"已发送 "+bitmap.Width+" × "+bitmap.Height+" 游戏画面。如未弹窗，切回助手查看推荐。");
        }
    }

    protected override void Dispose(bool disposing)
    {
        if(disposing){
            clock.Stop();clock.Dispose();
            DropKey();
            if(Channel!=null)Channel.Dispose();
        }
        base.Dispose(disposing);
    }
}
