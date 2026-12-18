[CmdletBinding()]
param([switch]$TestOnly)
$ErrorActionPreference = 'Stop'
$tool = Join-Path $PSScriptRoot '工具'
$official = 'https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/nsis-3.13.zip/download'
$sha = 'BA63DFFC4410EE89193E1CB5A41989991BD77C61068DA17E3156D136B7B0B3D8'
$zip = Join-Path $tool 'nsis-3.13.zip'
$compiler = Join-Path $tool 'nsis-3.13\makensis.exe'
if (!(Test-Path -LiteralPath $zip)) {
    [void][IO.Directory]::CreateDirectory($tool)
    & curl.exe --fail --location --silent --show-error --max-time 90 $official --output $zip
    if ($LASTEXITCODE) { throw '安装包编译器下载失败' }
}
if ((Get-FileHash -LiteralPath $zip).Hash -ne $sha) { throw 'NSIS 校验失败' }
if (!(Test-Path -LiteralPath $compiler)) { Expand-Archive -LiteralPath $zip -DestinationPath $tool }
$root = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '..\..')).FullName
$exe = Join-Path $root '瓦尔神庙助手.exe'
$web = Join-Path $root '瓦尔神庙助手.html'
$hash = (Get-FileHash -LiteralPath $exe).Hash
$webHash = (Get-FileHash -LiteralPath $web).Hash
$version = (Get-Item -LiteralPath $exe).VersionInfo
$ver = '{0}.{1}.{2}' -f $version.FileMajorPart,$version.FileMinorPart,$version.FileBuildPart
if ([version]$version.FileVersion -lt [version]'1.3.1.0') {throw '请先生成支持启动诊断的 1.3.1 或更高版本桌面程序'}
$output = Join-Path $root "瓦尔神庙助手-$ver-安装包.exe"
$guide = Join-Path $PSScriptRoot '快速上手.txt'
$guideText = [IO.File]::ReadAllText($guide)
if (!$guideText.StartsWith("瓦尔神庙助手 $ver　") -or $guideText.Contains('\r\n')) {throw '快速上手的版本或换行格式错误'}
& (Join-Path $PSScriptRoot '向导图.ps1')
function New-TempleInstaller([string]$outFile,[string[]]$flags) {
    $arguments=@('/V2','/INPUTCHARSET','UTF8',"/DVER=$ver","/DFULLVER=$($version.FileVersion)","/DOUTPUT=$outFile")+$flags+@((Join-Path $PSScriptRoot '安装.nsi'))
    & $compiler @arguments
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $outFile)) {throw 'NSIS 编译失败'}
    if ((Get-Item -LiteralPath $outFile).VersionInfo.ProductVersion -ne $ver) {throw '安装包版本与主程序不符'}
}
function Test-TempleExit([string]$file,[string]$switches,[int]$expected=0) {
    $proc=Start-Process -FilePath $file -ArgumentList $switches -PassThru -WindowStyle Hidden
    if (!$proc.WaitForExit(30000)) {throw "进程超时 $file"}
    if ($proc.ExitCode -ne $expected) {throw "进程退出码 $($proc.ExitCode)，期望 $expected，$file $switches"}
}
$uid=[guid]::NewGuid().ToString('N')
$test=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\核验\安装测试 $uid"))
[void][IO.Directory]::CreateDirectory($test)
$setup=Join-Path $test '测试安装包.exe'
$base=Join-Path $test '当前用户'
$app=Join-Path $base '程序'
$installed=Join-Path $app '瓦尔神庙助手.exe'
$installedWeb=Join-Path $app '瓦尔神庙助手.html'
$installedGuide=Join-Path $app '快速上手.txt'
$uninstaller=Join-Path $app '卸载助手.exe'
$desktop=Join-Path $base '桌面\瓦尔神庙助手.lnk'
$menuDir=Join-Path $base '开始菜单\瓦尔神庙助手'
$links=@(
    @{Path=$desktop; Target=$installed; Args=''}
    @{Path=(Join-Path $menuDir '瓦尔神庙助手.lnk'); Target=$installed; Args=''}
    @{Path=(Join-Path $menuDir '快速上手.lnk'); Target=$installedGuide; Args=''}
    @{Path=(Join-Path $menuDir '备用网页版.lnk'); Target=$installedWeb; Args=''}
    @{Path=(Join-Path $menuDir '启动诊断.lnk'); Target=$installed; Args='--diagnose'}
    @{Path=(Join-Path $menuDir '检查更新.lnk'); Target=$installed; Args='--check-update'}
)
function Test-TempleFilesAndLinks {
    if((Get-FileHash -LiteralPath $installed).Hash -ne $hash){throw '安装程序内容错误'}
    if((Get-FileHash -LiteralPath $installedWeb).Hash -ne $webHash){throw '备用网页版与根目录 HTML 不一致'}
    if((Get-FileHash -LiteralPath $installedGuide).Hash -ne (Get-FileHash -LiteralPath $guide).Hash){throw '快速上手内容不符'}
    $ws=New-Object -ComObject WScript.Shell
    foreach($link in $links){
        if(!(Test-Path -LiteralPath $link.Path -PathType Leaf)){throw "缺少快捷方式 $($link.Path)"}
        $shortcut=$ws.CreateShortcut($link.Path)
        if($shortcut.TargetPath -ne $link.Target -or [string]$shortcut.Arguments -cne $link.Args){throw "快捷方式目标或参数错误 $($link.Path)"}
    }
}
$reg="HKCU:\Software\VaalPlannerTest-$uid"
if(Test-Path -LiteralPath $reg){throw '测试位置被占用'}
New-TempleInstaller $setup @("/DTESTROOT=$test","/DTESTID=$uid")
Write-Output "已编译隔离测试版 $setup"
Test-TempleExit $setup '/S /VERIFY'
if((Test-Path -LiteralPath $base) -or (Test-Path -LiteralPath $reg)){throw '安装包自检写入了安装目录或注册表'}
Test-TempleExit $setup '/S /UPDATE' 2
if((Test-Path -LiteralPath $base) -or (Test-Path -LiteralPath $reg)){throw '更新模式意外创建了新安装'}
Test-TempleExit $setup '/S'
Test-TempleFilesAndLinks
Test-TempleExit $installed '--self-test'
$registration=Get-ItemProperty -LiteralPath $reg
if($registration.DisplayVersion -ne $ver -or $registration.InstallLocation -ne $app -or $registration.UninstallString -ne ('"'+$uninstaller+'"')){throw '卸载注册错误'}
Write-Output '安装、中文路径、备用网页版比对、快捷方式目标与参数、卸载注册、主程序自检均通过'
$locked=[IO.File]::Open($installed,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try {Test-TempleExit $setup '/S' 32} finally {$locked.Dispose()}
$keep=Join-Path $app '非安装包文件.txt'
$keepMenu=Join-Path $menuDir '非安装包文件.txt'
[IO.File]::WriteAllText($keep,'keep')
[IO.File]::WriteAllText($keepMenu,'keep')
[IO.File]::WriteAllText($installedWeb,'old')
$heldGuide=[IO.File]::Open($installedGuide,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try {Test-TempleExit $setup '/S /UPDATE' 5} finally {$heldGuide.Dispose()}
if([IO.File]::ReadAllText($installedWeb) -ne 'old' -or (Get-FileHash -LiteralPath $installed).Hash -ne $hash){throw '更新失败时未保留旧文件'}
if((Get-ItemProperty -LiteralPath $reg).TestRestartTarget){throw '更新失败时触发了重启'}
$heldExe=[IO.File]::Open($installed,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try {
    $updater=Start-Process -FilePath $setup -ArgumentList '/S /UPDATE' -PassThru -WindowStyle Hidden
    Start-Sleep -Milliseconds 1000
    if($updater.HasExited -or [IO.File]::ReadAllText($installedWeb) -ne 'old'){throw '更新没有等待助手退出'}
} finally {$heldExe.Dispose()}
if(!$updater.WaitForExit(30000) -or $updater.ExitCode -ne 0){throw '更新安装失败或超时'}
if((Get-ItemProperty -LiteralPath $reg).TestRestartTarget -ne $installed){throw '更新未请求启动新版程序'}
Test-TempleFilesAndLinks
Write-Output '更新入口、等待退出、替换失败回滚、更新安装和重启目标检查均通过'
[IO.File]::WriteAllText($installedWeb,'old')
Test-TempleExit $setup '/S'
Test-TempleFilesAndLinks
Test-TempleExit $uninstaller '/S'
for($n=0;$n -lt 80 -and (Test-Path -LiteralPath $uninstaller);$n++){Start-Sleep -Milliseconds 100}
foreach($item in (@($reg,$installed,$installedWeb,$installedGuide,$uninstaller)+$links.Path)){
    if(Test-Path -LiteralPath $item){throw "未卸载 $item"}
}
if ([IO.File]::ReadAllText($keep) -ne 'keep' -or [IO.File]::ReadAllText($keepMenu) -ne 'keep'){throw '卸载误删其他内容'}
Write-Output '占用保护、覆盖安装、卸载和额外文件保留检查均通过'
Remove-Item -LiteralPath $setup,$keep,$keepMenu
foreach($folder in @($app,(Join-Path $base '桌面'),$menuDir,(Join-Path $base '开始菜单'),$base,$test)){
    if(Test-Path -LiteralPath $folder){[IO.Directory]::Delete($folder,$false)}
}
if ($TestOnly){return}
$stage=Join-Path $PSScriptRoot "Setup-$uid.exe"
New-TempleInstaller $stage @()
Test-TempleExit $stage '/S /VERIFY'
$finalHash=(Get-FileHash -LiteralPath $stage).Hash
[IO.File]::Copy($stage,$output,$true)
if((Get-FileHash -LiteralPath $output).Hash -ne $finalHash){throw '安装包复制后校验失败'}
Remove-Item -LiteralPath $stage
Write-Output "已生成并自检 $output"
Write-Output "SHA256 $finalHash"
