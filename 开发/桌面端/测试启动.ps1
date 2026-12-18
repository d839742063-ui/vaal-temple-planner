$ErrorActionPreference='Stop'
$dev=Split-Path -Parent $PSScriptRoot
$dir=Join-Path $dev ('核验\启动验证 '+[Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($dir)
$exe=Join-Path $dir '启动验证.exe'
$page=Join-Path (Split-Path -Parent $dev) '瓦尔神庙助手.html'
$compiler="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$sources=@('Launcher.cs','GameHotkey.cs','LocalBridge.cs','Startup.cs','BrowserLocator.cs','UpdateClient.cs','UpdateKey.cs','UpdateWindow.cs','StartupProbe.cs')|ForEach-Object {Join-Path $PSScriptRoot $_}
& $compiler /nologo /optimize+ /codepage:65001 /target:exe /main:StartupProbe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/out:$exe" @sources
if ($LASTEXITCODE) {throw '启动测试编译失败'}
& $exe $page $dir
if ($LASTEXITCODE) {throw '启动测试失败'}
foreach($file in @('启动验证.exe','瓦尔神庙助手.html','备用网页版.html','启动诊断.txt','standalone\瓦尔神庙助手.html','chrome.exe','BrowserPath.txt')){
    $target=Join-Path $dir $file
    if(Test-Path -LiteralPath $target -PathType Leaf){Remove-Item -LiteralPath $target}
}
[IO.Directory]::Delete((Join-Path $dir 'standalone'),$false)
[IO.Directory]::Delete($dir,$false)
