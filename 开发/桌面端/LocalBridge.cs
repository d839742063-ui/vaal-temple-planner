using System;
using System.Collections.Concurrent;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

// Session-bound loopback only. The one-shot countdown can only target a matching
// foreground game. No client-supplied window, coordinates or image responses.
internal sealed class LocalBridge : IDisposable
{
    readonly TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
    readonly string token;
    readonly string authority;
    readonly Func<string,string> setKey;
    readonly Func<string> delay;
    readonly SemaphoreSlim slots = new SemaphoreSlim(6);
    readonly object gate = new object();
    volatile bool closed;
    BlockingCollection<string> pipe;
    string state,status,last;
    internal string Port { get; private set; }
    internal string Fragment { get { return "#vt=" + Port + "." + token; } }
    internal bool Connected { get { lock(gate) return pipe != null; } }

    internal LocalBridge(string current, Func<string,string> change, Func<string> schedule=null)
    {
        delay=schedule;
        state = "key " + current;
        setKey = change;
        var bytes = new byte[16];
        using (var rng = RandomNumberGenerator.Create()) rng.GetBytes(bytes);
        token = BitConverter.ToString(bytes).Replace("-", "").ToLowerInvariant();
        listener.ExclusiveAddressUse = true;
        listener.Start(6);
        Port = ((IPEndPoint)listener.LocalEndpoint).Port.ToString(CultureInfo.InvariantCulture);
        authority = "127.0.0.1:" + Port;
        new Thread(Listen) { IsBackground = true, Name = "Temple local client" }.Start();
    }

    internal void Send(string text)
    {
        lock(gate)
        {
            if (text.StartsWith("busy ") || text.StartsWith("key ")) state=text;
            if (text.StartsWith("status "))status=text;
            if (text.StartsWith("last "))last=text;
            if (pipe != null && !pipe.IsAddingCompleted) pipe.TryAdd(text);
        }
    }

    void Listen()
    {
        while(!closed)
        {
            TcpClient socket;
            try { socket = listener.AcceptTcpClient(); }
            catch (SocketException) { break; }
            catch (ObjectDisposedException) { break; }
            if (!slots.Wait(0)) { socket.Close(); continue; }
            ThreadPool.QueueUserWorkItem(delegate(object item) {
                using(var client=(TcpClient)item)
                {
                    try { Respond(client); }
                    catch (IOException) {}
                    catch (SocketException) {}
                    catch (InvalidOperationException) {}
                    finally { slots.Release(); }
                }
            }, socket);
        }
    }

    static void Write(NetworkStream stream,string s)
    {
        byte[] data = Encoding.UTF8.GetBytes(s);
        stream.Write(data,0,data.Length);
    }
    const string Common = "Access-Control-Allow-Origin: null\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n";
    static void Reply(NetworkStream stream,string status,string text)
    {
        Write(stream,"HTTP/1.1 "+status+"\r\n"+Common+"Content-Type: text/plain; charset=utf-8\r\nContent-Length: "+
            Encoding.UTF8.GetByteCount(text)+"\r\n\r\n"+text);
    }

    void Respond(TcpClient client)
    {
        client.ReceiveTimeout=3000;
        client.SendTimeout=6000;
        client.NoDelay=true;
        NetworkStream stream=client.GetStream();
        byte[] raw=new byte[8192];
        int size=0;
        string head=null;
        while(size<raw.Length)
        {
            int n=stream.Read(raw,size,raw.Length-size);
            if(n==0)return;
            size+=n;
            if(size>=4 && raw[size-1]==10 && raw[size-2]==13 && raw[size-3]==10 && raw[size-4]==13)
            { head=Encoding.ASCII.GetString(raw,0,size);break; }
        }
        if(head==null)return;
        string[] lines=head.Split(new[]{"\r\n"},StringSplitOptions.RemoveEmptyEntries);
        if(lines.Length<2)return;
        string[] first=lines[0].Split(' ');
        bool host=false,fromFile=false,wantsDelay=false;
        for(int i=1;i<lines.Length;i++)
        {
            int split=lines[i].IndexOf(':');
            if(split<1)return;
            string name=lines[i].Substring(0,split).ToLowerInvariant();
            string value=lines[i].Substring(split+1).Trim();
            if(name=="host"){ if(value!=authority||host)return;host=true; }
            if(name=="origin"){
                if(fromFile||value!="null"){Reply(stream,"403 Forbidden","Denied");return;}
                fromFile=true;
            }
            if(name=="x-temple-action"&&value=="delay")wantsDelay=true;
            if(name=="transfer-encoding"||name=="content-length"&&value!="0")return;
        }
        string prefix="/"+token+"/";
        if(!host||first.Length!=3||!first[1].StartsWith(prefix,StringComparison.Ordinal))
        { Reply(stream,"404 Not Found","Missing");return; }
        string request=first[1].Substring(prefix.Length);
        if(first[0]=="OPTIONS")
        {
            Write(stream,"HTTP/1.1 204 No Content\r\n"+Common+
                "Access-Control-Allow-Methods: GET, POST\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Headers: cache-control, last-event-id, x-temple-action\r\n\r\n");
            return;
        }
        if(first[0]=="POST" && request=="delay" && delay!=null){
            if(!fromFile||!wantsDelay||!Connected){Reply(stream,"403 Forbidden","Denied");return;}
            string error=delay();
            Reply(stream,error==null?"200 OK":"409 Conflict",error??"OK");
            return;
        }
        if(first[0]=="POST" && request.StartsWith("key/",StringComparison.Ordinal))
        {
            string error=setKey(request.Substring(4));
            Reply(stream,error==null?"200 OK":"409 Conflict",error??"OK");
            return;
        }
        if(first[0]!="GET" || request!="events"){Reply(stream,"404 Not Found","Missing");return;}
        using(var current=new BlockingCollection<string>(12))
        {
            lock(gate)
            {
                if(closed)return;
                if(pipe!=null)pipe.CompleteAdding();
                pipe=current;
                current.Add(state);
                if(status!=null)current.Add(status);
                if(last!=null)current.Add(last);
            }
            try
            {
                Write(stream,"HTTP/1.1 200 OK\r\n"+Common+"Content-Type: text/event-stream; charset=utf-8\r\n\r\nretry: 800\n\n");
                while(!closed&&!current.IsCompleted)
                {
                    string text;
                    if(current.TryTake(out text,900))
                    {
                        Write(stream,"data: "+text+"\n\n");
                        text=null;
                    }
                    else
                    {
                        if(client.Client.Poll(0,SelectMode.SelectRead))break;
                        Write(stream,": local\n\n");
                    }
                }
            }
            finally { lock(gate)if(pipe==current)pipe=null; }
        }
    }

    public void Dispose()
    {
        closed=true;
        listener.Stop();
        lock(gate){ if(pipe!=null)pipe.CompleteAdding();pipe=null; }
    }
}
