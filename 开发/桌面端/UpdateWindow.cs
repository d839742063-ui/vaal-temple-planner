using System;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed class UpdateWindow:Form
{
    readonly UpdateClient client;
    readonly Label title=new Label(), description=new Label();
    readonly Button action=new Button();
    readonly CheckBox automatic=new CheckBox();
    readonly Color ink=Color.FromArgb(208,225,223),mint=Color.FromArgb(125,230,199);
    bool ready,busy;
    internal UpdateWindow(UpdateClient updater)
    {
        client=updater;
        Text=StartupWindow.NameOfApp+" · 检查更新";
        StartPosition=FormStartPosition.CenterScreen;
        FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;
        AutoScaleDimensions=new SizeF(96,96);AutoScaleMode=AutoScaleMode.Dpi;
        ClientSize=new Size(496,244);
        BackColor=Color.FromArgb(16,27,32);ForeColor=ink;
        Font=new Font("Microsoft YaHei UI",9.5f);
        try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch(Exception){}
        title.SetBounds(22,18,454,35);title.Font=new Font(Font.FontFamily,15,FontStyle.Bold);title.ForeColor=mint;
        var version=new Label{Text="当前版本  "+StartupWindow.Version+"     /     GitHub 正式版"};
        version.SetBounds(24,58,450,25);
        description.SetBounds(24,87,448,48);
        automatic.SetBounds(23,137,450,28);automatic.Checked=client.Enabled;
        automatic.Text="启动时自动检查并下载，下次打开时安装";
        automatic.Click+=delegate{
            try{client.Enable(automatic.Checked);}
            catch(Exception){automatic.Checked=client.Enabled;description.Text="无法保存设置，请检查本机目录写入权限。";}
        };
        var link=new LinkLabel{Text="查看 GitHub 发布页",LinkColor=ink,ActiveLinkColor=mint,VisitedLinkColor=ink};
        link.SetBounds(24,192,190,26);
        link.LinkClicked+=delegate{
            try{using(var p=Process.Start(new ProcessStartInfo(UpdateClient.Repo+"/releases/latest"){UseShellExecute=true})){}}
            catch(Exception){description.Text=UpdateClient.Repo+"/releases/latest";}
        };
        action.SetBounds(322,182,149,40);
        action.BackColor=mint;action.ForeColor=BackColor;action.FlatStyle=FlatStyle.Flat;
        action.Click+=delegate{if(ready)Install();else Check();};
        Controls.AddRange(new Control[]{title,version,description,automatic,link,action});
        Shown+=delegate{Check();};
    }
    async void Check()
    {
        if(busy)return;
        busy=true;action.Enabled=false;action.Text="正在检查…";
        title.Text="正在检查更新";
        description.Text="发现新版后会下载并校验安装包。网络不可用时仍可离线使用助手。";
        try{
            Version version=await Task.Run(()=>client.Check(true));
            if(IsDisposed)return;
            ready=version!=null&&version>new Version(StartupWindow.Version);
            title.Text=ready?"新版 "+version+" 已就绪":"已是最新版本";
            description.Text=ready?"请先保存盘面并关闭助手窗口，再点「安装并打开」。已开启自动更新时也可以下次启动再装。":
                "已核对正式版更新清单。可以关闭此窗口，继续使用助手。";
        }catch(Exception e){
            if(IsDisposed)return;
            ready=false;title.Text="检查更新未完成";
            description.Text=e is CryptographicException||e is InvalidDataException||e is FormatException?
                "更新校验未通过，已停止安装。请稍后重试。":"请检查能否访问 GitHub，稍后重试。现有版本仍可使用。";
        }
        if(IsDisposed)return;
        busy=false;action.Enabled=true;action.Text=ready?"安装并打开":"重新检查";
    }
    void Install()
    {
        try{
            if(!UpdateClient.Installed){description.Text="请先从发布页下载并安装桌面版。";return;}
            if(client.Apply(true)){Close();return;}
            description.Text="请关掉正在运行的助手，等待几秒后再试，或重新检查更新。";
        }catch(Exception){
            ready=false;action.Text="重新检查";
            description.Text="未能安装更新，请重新检查。原有版本可以继续使用。";
        }
    }
}
