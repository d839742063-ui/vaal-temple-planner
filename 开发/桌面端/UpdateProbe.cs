// Test only. Use a local signed fixture or GitHub and intercept installation.
using System;
using System.IO;
using System.Security.Cryptography;
using System.Threading;

internal class UpdateProbe:UpdateClient
{
    string fixture,home;
    bool online,corrupt;
    int calls,launched;
    readonly string id=Guid.NewGuid().ToString("N");
    protected override string InstanceLock{get{return @"Local\Planner-UpdateProbe-"+id;}}
    protected override string DownloadLock{get{return InstanceLock+"-dl";}}
    UpdateProbe(string dir,string src,Version installed):base(dir,installed){fixture=src;home=dir;}
    protected override byte[] Fetch(string url,int limit)
    {
        ++calls;
        if(online)return base.Fetch(url,limit);
        var data=File.ReadAllBytes(Path.Combine(fixture,url==Manifest?"update.txt":Asset));
        if(corrupt&&url!=Manifest)data[128]^=1;
        return data;
    }
    protected override void StartInstaller(string file)
    {
        Assert(File.Exists(file)&&Path.GetDirectoryName(file)==Path.Combine(home,"Updates"),"outside test area");
        ++launched;
    }
    static void Assert(bool condition,string what){if(!condition)throw new Exception(what);}
    static void Reject(Action test)
    {
        try{test();}
        catch(InvalidDataException){return;}
        catch(CryptographicException){return;}
        catch(FormatException){return;}
        throw new Exception("invalid data accepted");
    }
    void Verify(Release r)
    {
        Assert(Allowed(new Uri(Manifest))&&!Allowed(new Uri("https://github.com.invalid/update.txt"))&&
            !Allowed(new Uri("http://github.com"))&&!Allowed(new Uri("https://github.com:444/x")),"redirect guard");
        var list=File.ReadAllBytes(Path.Combine(fixture,"update.txt"));
        list[5]=list[5]==49?(byte)50:(byte)49;
        Reject(()=>ReadRelease(list));
        Reject(()=>ReadRelease(new byte[4097]));
        Reject(()=>ReadRelease(new byte[]{0}));
        Enable(false);Assert(Check(false)==null&&calls==0,"disabled network");
        Enable(true);corrupt=true;
        Reject(()=>Check(true));Assert(!Apply(false),"failed download queued");
        corrupt=false;Assert(Check(false)==r.Number,"new version");
        int n=calls;
        Assert(Check(false)==null&&calls==n,"throttle ignored");
        var pending=Path.Combine(home,"Updates","pending.txt");
        var setup=Path.Combine(home,"Updates","setup-"+r.Number+".exe");
        var bytes=File.ReadAllBytes(setup);bytes[192]^=1;File.WriteAllBytes(setup,bytes);
        Reject(()=>Apply(false));
        Check(true);File.WriteAllBytes(pending,list);Reject(()=>Apply(true));
        Check(true);Enable(false);Assert(!Apply(false)&&launched==0,"disabled update applied");
        var started=new ManualResetEvent(false);
        var quit=new ManualResetEvent(false);
        var helper=new Thread(delegate(){
            using(var gate=new Mutex(true,InstanceLock)){started.Set();quit.WaitOne();gate.ReleaseMutex();}
        });
        helper.Start();started.WaitOne();
        try{Assert(!Apply(true)&&launched==0,"updated a running program");}finally{quit.Set();helper.Join();}
        Assert(Apply(true)&&launched==1&&!Apply(true),"exactly once");
        Enable(true);Check(true);
        var same=new UpdateProbe(home,fixture,r.Number);
        Assert(!same.Apply(true)&&same.Check(true)==r.Number&&same.calls==1,"same version applied");
        var newer=new UpdateProbe(home,fixture,new Version(99999,0,0));
        Assert(newer.Check(true)==r.Number&&newer.calls==1&&!newer.Apply(true),"downgrade");
        Console.WriteLine("PASS signatures, damage before/after staging, opt-out, throttle, active instance, install once, same and older versions");
    }
    static int Main(string[] args)
    {
        try{
            var release=ReadRelease(File.ReadAllBytes(Path.Combine(args[1],"update.txt")));
            var probe=new UpdateProbe(args[0],args[1],new Version(0,0,0));
            probe.Verify(release);
            if(args.Length>2&&args[2]=="online"){
                probe.online=true;
                Assert(probe.Check(true)==release.Number,"online version mismatch");
                Assert(probe.Apply(true)&&probe.launched==2,"online apply");
                Console.WriteLine("PASS public GitHub manifest, signed setup download, verification and intercepted launch "+release.Number);
            }
            return 0;
        }catch(Exception ex){
            Console.Error.WriteLine(ex.GetType().Name+" "+ex.Message);
            return 1;
        }
    }
}
