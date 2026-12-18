// Integration test only. The test host never reads the desktop or sends keys to Windows.
using System;
using System.IO;
using System.Drawing;
using System.Text;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

internal sealed class BridgeProbe : GameHotkey
{
    readonly string image;
    bool simulated,suspended;
    string expectedKey;
    protected override bool ViewerOpen(){return suspended;}
    // Isolate the test from a real game and any running release that owns F9.
    protected override uint KeyModifiers{get{return base.KeyModifiers|0x0007;}}
    const int Test = 0x611;
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint mods,uint vk);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    BridgeProbe(string folder,string fixture) : base(folder){image=fixture;}
    protected override IntPtr Foreground(){return simulated?Handle:IntPtr.Zero;}
    protected override IntPtr GameWindow(){return Foreground();}
    protected override void CaptureGame(IntPtr hwnd)
    {
        // Confirm the actual Windows registration prevents a duplicate only during this test.
        if(expectedKey!=null&&RegisterHotKey(Handle, Test, KeyModifiers, Code(expectedKey))){
            UnregisterHotKey(Handle, Test);
            throw new Exception("Game shortcut was not registered");
        }
        simulated=false;
        using(var bm=new Bitmap(image))Deliver(bm);
    }
    void Press(string key)
    {
        Message m=Message.Create(Handle,0x0312,new IntPtr(KeyId),new IntPtr(((int)Code(key)<<16)|7));
        WndProc(ref m);
    }
    void Command(string s)
    {
        try {
            if(s=="suspend")suspended=true;
            if(s=="resume")suspended=false;
            if(s=="game"){simulated=true;expectedKey=null;}
            if(s=="away")simulated=false;
            if(s=="image"||s=="image9"){
                expectedKey=s=="image"?"F7":"F9";
                simulated=true;
                var timer=new System.Windows.Forms.Timer {Interval=300};
                timer.Tick+=delegate {timer.Stop();timer.Dispose();Press(expectedKey);simulated=false;};
                timer.Start();
            }
            if(s=="free"){
                bool free=RegisterHotKey(Handle,Test,KeyModifiers,Code("F7"));
                if(free)UnregisterHotKey(Handle,Test);
                Console.WriteLine(free?"free":"held");
            }
            if(s=="hold")Console.WriteLine(RegisterHotKey(Handle,Test,KeyModifiers,Code("F6"))?"held":"unavailable");
            if(s=="release")UnregisterHotKey(Handle,Test);
            if(s=="black"){using(var bm=new Bitmap(672,460))Deliver(bm);}
            if(s=="close")Application.ExitThread();
        } catch(Exception e) {Console.Error.WriteLine(e.Message);Application.ExitThread();}
    }
    void Input()
    {
        try {
            string line;
            while((line=Console.ReadLine())!=null)BeginInvoke(new Action<string>(Command),line);
        } catch(InvalidOperationException){}
    }
    [STAThread] static int Main(string[] args)
    {
        if(!MatchGame("PathOfExileSteam","Path of Exile 2","")||
            !MatchGame("PathOfExile_x64","流放之路：降临","POEWindowClass")||
            !MatchGame("Client_x64","《流放之路：降临》","GameWindow")||
            !MatchGame("","流放之路：降临","POEWindowClass")||
            !MatchGame("PathOfExile_x64","流放之路　·　降临","ClientClass")||
            !MatchGame("PathOfExile","Path of Exile Ⅱ","POEWindowClass")||
            MatchGame("msedge","流放之路：降临","Chrome_WidgetWin_1")||
            MatchGame("notepad","流放之路：降临","Notepad")||
            MatchGame("msedge","Path of Exile 2","Chrome_WidgetWin_1")||
            MatchGame("PathOfExile","Path of Exile","POEWindowClass")||
            Code("F9")!=0x78||Code("F12")!=0||Code("Off")!=0)return 1;
        SetDpi();
        Console.OutputEncoding=new UTF8Encoding(false);
        using(var host=new BridgeProbe(args[2],args[1])){
            var target=Path.Combine(args[2],StartupWindow.NameOfApp+".html");
            File.WriteAllBytes(target,Launcher.DesktopPage(File.ReadAllBytes(args[0]),host.Channel.Port));
            if(args.Length>3&&args[3]=="system")
                Console.WriteLine(new Uri(StartupWindow.WriteBootstrap(args[2],host.Channel)).AbsoluteUri);
            else Console.WriteLine(new Uri(target).AbsoluteUri+host.Channel.Fragment);
            host.Start();
            new Thread(host.Input){IsBackground=true}.Start();
            Application.Run();
        }
        return 0;
    }
}
