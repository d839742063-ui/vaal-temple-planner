[CmdletBinding()]
param([Parameter(Mandatory)][string]$ReleaseDir,[switch]$Online)
$ErrorActionPreference='Stop'
$dev=Split-Path -Parent $PSScriptRoot
$fixtures=(Resolve-Path -LiteralPath $ReleaseDir).Path
$source='Launcher','GameHotkey','LocalBridge','Startup','BrowserLocator','UpdateClient','UpdateKey','UpdateWindow','UpdateProbe'
$files=$source | ForEach-Object {Join-Path $PSScriptRoot "$_.cs"}
$dir=Join-Path $dev ('核验\更新测试 '+[Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($dir)
$exe=Join-Path $dir 'UpdateProbe.exe'
$compiler="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
try {
    & $compiler /nologo /optimize+ /codepage:65001 /target:exe /main:UpdateProbe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/out:$exe" @files
    if ($LASTEXITCODE) {throw '编译更新测试失败'}
    if($Online){& $exe $dir $fixtures online}else{& $exe $dir $fixtures}
    if ($LASTEXITCODE) {throw '更新测试失败'}
} finally {
    $data=Join-Path $dir 'Updates'
    if(Test-Path -LiteralPath $data -PathType Container){
        Get-ChildItem -LiteralPath $data -File | Where-Object {$_.Name -match '^(pending\.txt|disabled|checked|setup-\d+\.\d+\.\d+\.exe)$'} | ForEach-Object {Remove-Item -LiteralPath $_.FullName}
        [IO.Directory]::Delete($data,$false)
    }
    if(Test-Path -LiteralPath $exe -PathType Leaf){Remove-Item -LiteralPath $exe}
    [IO.Directory]::Delete($dir,$false)
}
