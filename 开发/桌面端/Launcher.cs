using System;
using System.IO;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

[assembly: AssemblyTitle("瓦尔神庙助手")]
[assembly: AssemblyProduct("瓦尔神庙助手")]
[assembly: AssemblyDescription("本地神庙盘面规划工具")]
[assembly: AssemblyVersion("1.6.0.0")]
[assembly: AssemblyFileVersion("1.6.0.0")]

internal static class Launcher
{
    const string AppName = "瓦尔神庙助手";
    const string Resource = "Planner.html";

    [STAThread]
    static int Main(string[] args)
    {
        // 构建校验不写入用户目录，不打开窗口。
        bool check = args.Length == 1 && args[0] == "--self-test";
        try
        {
            byte[] html = ReadPage();
            if (check)
            {
#if SMOKE_TEST
                CheckUpgrade();
#endif
                string text = new UTF8Encoding(false, true).GetString(html);
#if !SMOKE_TEST
                if(!Encoding.UTF8.GetString(DesktopPage(html,"36829")).Contains("connect-src http://127.0.0.1:36829;"))return 3;
#endif
                return text.IndexOf("<html", StringComparison.OrdinalIgnoreCase) >= 0
                    && text.IndexOf("</html>", StringComparison.OrdinalIgnoreCase) > 0 ? 0 : 2;
            }

            GameHotkey.SetDpi();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            string home = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if(String.IsNullOrEmpty(home)) throw new IOException("未找到本机应用目录。");
            string data=Path.Combine(home,"VaalTemplePlanner");
            var updater=new UpdateClient(data,new Version(StartupWindow.Version));
            if(args.Length==1&&args[0]=="--check-update"){
                using(var update=new UpdateWindow(updater))Application.Run(update);
                return 0;
            }
            bool diagnose=args.Length==1&&args[0]=="--diagnose";
            if(!diagnose&&updater.OnLaunch())return 0;
            using (var startup = new StartupWindow(html,data,diagnose))
            {
                Application.Run(startup);
            }
            return 0;
        }
        catch (Exception err)
        {
            if (!check) MessageBox.Show("打开助手失败。\r\n" + err.Message +
                "\r\n\r\n请从开始菜单打开「备用网页版」，也可直接打开安装目录里的「瓦尔神庙助手.html」。",
                AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    internal static byte[] DesktopPage(byte[] page,string port)
    {
        var utf8=new UTF8Encoding(false,true);
        return utf8.GetBytes(utf8.GetString(page).Replace("default-src 'none';",
            "default-src 'none'; connect-src http://127.0.0.1:"+port+";"));
    }

#if SMOKE_TEST
    // 仅临时测试程序包含此方法，放在编译目录中测试首次启动和页面更新。
    static void CheckUpgrade()
    {
        string temp = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,
                                   "Page-" + Guid.NewGuid().ToString("N") + ".html");
        try
        {
            byte[] first = Encoding.UTF8.GetBytes("<html>旧版</html>");
            byte[] next = Encoding.UTF8.GetBytes("<html>新版</html>");
            UpdatePage(temp, first);
            if (!PageIsCurrent(temp, first)) throw new IOException("首次释放测试失败。");
            File.SetLastWriteTimeUtc(temp, DateTime.UtcNow.AddDays(-1));
            DateTime oldTime = File.GetLastWriteTimeUtc(temp);
            UpdatePage(temp, first);
            if (oldTime != File.GetLastWriteTimeUtc(temp)) throw new IOException("跳过相同页面测试失败。");
            UpdatePage(temp, next);
            if (!PageIsCurrent(temp, next)) throw new IOException("同长度更新测试失败。");
        }
        finally
        {
            if (File.Exists(temp)) File.Delete(temp);
        }
    }
#endif

    static byte[] ReadPage()
    {
        using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(Resource))
        using (MemoryStream buffer = new MemoryStream())
        {
            if (stream == null || stream.Length == 0) throw new InvalidDataException("内嵌页面缺失。");
            stream.CopyTo(buffer);
            return buffer.ToArray();
        }
    }

    static bool PageIsCurrent(string path, byte[] content)
    {
        if (!File.Exists(path) || new FileInfo(path).Length != content.Length) return false;
        byte[] prior = File.ReadAllBytes(path);
        if (prior.Length != content.Length) return false;
        for (int i = 0; i < content.Length; ++i)
            if (prior[i] != content[i]) return false;
        return true;
    }

    internal static void UpdatePage(string file, byte[] content)
    {
        if (PageIsCurrent(file, content)) return;
        string pending = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllBytes(pending, content);
            if (File.Exists(file)) File.Replace(pending, file, null);
            else File.Move(pending, file);
        }
        finally
        {
            if (File.Exists(pending)) File.Delete(pending);
        }
    }


}
