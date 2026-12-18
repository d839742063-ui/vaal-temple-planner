[CmdletBinding()]
param([switch]$SmokeTest)

# 在 Windows 上用系统 .NET Framework 编译并验证。正式构建只取当前的单页成品。
$ErrorActionPreference = 'Stop'
$compiler = @(
    "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    "$env:WINDIR\Microsoft.NET\Framework\v4.0.30319\csc.exe"
) | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (-not $compiler) { throw '找不到 .NET Framework 4 编译器。' }

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$html = Join-Path $root '瓦尔神庙助手.html'
$output = Join-Path $root '瓦尔神庙助手.exe'
if (-not $SmokeTest -and -not (Test-Path -LiteralPath $html -PathType Leaf)) {
    throw "请先生成单页文件 $html"
}
$icon = Join-Path $PSScriptRoot 'Temple.ico'
$image = Join-Path $PSScriptRoot 'Temple.png'
$id = [Guid]::NewGuid().ToString('N')
$drawer = Join-Path $PSScriptRoot "Icon-$id.exe"
$stage = Join-Path $PSScriptRoot "Planner-$id.exe"
$testPage = Join-Path $PSScriptRoot "Test-$id.html"
try {
    $extraFlags = @()
    if ($SmokeTest) {
        [IO.File]::WriteAllText($testPage, '<!doctype html><html lang="zh-CN"><body>桌面端测试</body></html>')
        $html = $testPage
        $extraFlags += '/define:SMOKE_TEST'
    }

    & $compiler /nologo /optimize+ /codepage:65001 /target:exe /reference:System.Drawing.dll "/out:$drawer" (Join-Path $PSScriptRoot 'DrawIcon.cs')
    if ($LASTEXITCODE -ne 0) { throw '图标工具编译失败。' }
    & $drawer $icon $image
    if ($LASTEXITCODE -ne 0) { throw '生成图标失败。' }

    $sources = @('Launcher.cs','Startup.cs','BrowserLocator.cs','GameHotkey.cs','LocalBridge.cs','UpdateClient.cs','UpdateKey.cs','UpdateWindow.cs') | ForEach-Object { Join-Path $PSScriptRoot $_ }
    & $compiler /nologo /optimize+ /codepage:65001 /platform:anycpu /target:winexe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll @extraFlags "/resource:$html,Planner.html" "/win32icon:$icon" "/out:$stage" @sources
    if ($LASTEXITCODE -ne 0) { throw '桌面端编译失败。' }

    # 校验嵌入的 HTML 逐字节匹配，并执行无窗口的地址和编码自检。
    $assembly = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($stage))
    $page = $assembly.GetManifestResourceStream('Planner.html')
    if (-not $page) { throw '找不到内嵌页面。' }
    try { $internalHash = (Get-FileHash -InputStream $page -Algorithm SHA256).Hash }
    finally { $page.Dispose() }
    if ($internalHash -ne (Get-FileHash -LiteralPath $html -Algorithm SHA256).Hash) {
        throw '嵌入页面和源文件不一致，请重新打包。'
    }
    $test = Start-Process -FilePath $stage -ArgumentList '--self-test' -WindowStyle Hidden -PassThru -Wait
    if ($test.ExitCode -ne 0) { throw "启动器自检失败，返回值 $($test.ExitCode)。" }
    if ($SmokeTest) {
        Write-Output '编译、资源校验、首次释放、重复启动和等长更新均通过，未创建或覆盖正式版。'
    }
    else {
        $stageHash = (Get-FileHash -LiteralPath $stage).Hash
        # 运行中的旧版可能锁住 exe。保留旧进程及其配置，不强制退出用户窗口。
        if (Test-Path -LiteralPath $output -PathType Leaf) {
            $prior = (Get-Item -LiteralPath $output).VersionInfo.FileVersion
            $backup = Join-Path $PSScriptRoot "备份-$prior-$id.exe"
            try {
                [IO.File]::Replace($stage, $output, $backup)
            }
            catch {
                if (-not (Test-Path -LiteralPath $stage -PathType Leaf)) { throw }
                if (-not (Test-Path -LiteralPath $output -PathType Leaf)) {
                    [IO.File]::Copy($stage, $output, $false)
                }
                else {
                    $next = (Get-Item -LiteralPath $stage).VersionInfo
                    $output = Join-Path $root ("瓦尔神庙助手 {0}.{1}.exe" -f $next.FileMajorPart,$next.FileMinorPart)
                    [IO.File]::Copy($stage, $output, $true)
                    Write-Output '旧版被占用，新版已单独保存。'
                }
            }
        } else { [IO.File]::Copy($stage, $output, $false) }
        if ((Get-FileHash -LiteralPath $output).Hash -ne $stageHash) { throw '发布程序和已验证文件不一致。' }
        Write-Output "已打包并校验 $output"
        Write-Output "HTML SHA256 $internalHash"
    }
}
finally {
    foreach ($generated in @($drawer, $stage, $testPage)) {
        if (Test-Path -LiteralPath $generated -PathType Leaf) { Remove-Item -LiteralPath $generated -Force }
    }
}
