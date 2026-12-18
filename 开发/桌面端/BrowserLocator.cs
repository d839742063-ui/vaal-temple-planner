using Microsoft.Win32;
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

// Only resolve a single, local browser executable. Never run shell commands,
// command-line flags or other program names obtained from the registry.
internal static class BrowserLocator
{
    internal const string Edge="msedge.exe", Chrome="chrome.exe";
    const uint AssocStrExecutable=2;
    [DllImport("shlwapi.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int AssocQueryStringW(uint flags,uint str,string assoc,string extra,
        [Out] StringBuilder result,ref uint length);

    internal static string Validate(string raw,string expected=null)
    {
        if(String.IsNullOrWhiteSpace(raw))return null;
        string s=raw.Trim();
        if(s.Length>=2&&s[0]=='"'&&s[s.Length-1]=='"')s=s.Substring(1,s.Length-2);
        if(s.Length<4||s[1]!=':'||s[2]!='\\'||!Char.IsLetter(s[0])||
            s.IndexOf('"')>=0||s.IndexOf(':',2)>=0||s.IndexOfAny(Path.GetInvalidPathChars())>=0)return null;
        try{
            string path=Path.GetFullPath(s);
            string name=Path.GetFileName(path);
            if(!String.Equals(name,Edge,StringComparison.OrdinalIgnoreCase)&&
               !String.Equals(name,Chrome,StringComparison.OrdinalIgnoreCase))return null;
            if(expected!=null&&!String.Equals(name,expected,StringComparison.OrdinalIgnoreCase))return null;
            return File.Exists(path)?path:null;
        }catch(Exception){return null;}
    }

    static string FromRegistry(string name)
    {
        foreach(var hive in new[]{RegistryHive.CurrentUser,RegistryHive.LocalMachine})
        foreach(var view in new[]{RegistryView.Registry64,RegistryView.Registry32}){
            if(view==RegistryView.Registry64&&!Environment.Is64BitOperatingSystem)continue;
            try{
                using(var root=RegistryKey.OpenBaseKey(hive,view))
                using(var key=root.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\App Paths\"+name,false)){
                    if(key==null)continue;
                    string s=key.GetValue(null,null,RegistryValueOptions.DoNotExpandEnvironmentNames) as string;
                    if(String.IsNullOrWhiteSpace(s))continue;
                    string exe=Validate(Environment.ExpandEnvironmentVariables(s),name);
                    if(exe!=null)return exe;
                }
            }catch(Exception){/* A disabled registry view must not block other launch paths. */}
        }
        return null;
    }

    static string AssociatedBrowser(string name)
    {
        foreach(string type in new[]{".html","https","http"}){
            try{
                var result=new StringBuilder(4096);
                uint size=(uint)result.Capacity;
                if(AssocQueryStringW(0,AssocStrExecutable,type,"open",result,ref size)!=0)continue;
                string exe=Validate(result.ToString(),name);
                if(exe!=null)return exe;
            }catch(Exception){/* File associations are optional. */}
        }
        return null;
    }

    internal static string Find(bool edge,out string source)
    {
        string name=edge?Edge:Chrome;
        string suffix=edge?@"Microsoft\Edge\Application\msedge.exe":@"Google\Chrome\Application\chrome.exe";
        source="常用目录";
        foreach(var folder in new[]{Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.ProgramFiles,
            Environment.SpecialFolder.LocalApplicationData}){
            string root=Environment.GetFolderPath(folder);
            if(String.IsNullOrEmpty(root))continue;
            string exe=Validate(Path.Combine(root,suffix),name);
            if(exe!=null)return exe;
        }
        source="注册表";
        string found=FromRegistry(name);
        if(found!=null)return found;
        source="系统关联";
        found=AssociatedBrowser(name);
        if(found==null)source=null;
        return found;
    }
}
