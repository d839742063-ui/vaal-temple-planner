#requires -Version 7.0
using namespace System.IO
using namespace System.Security.Cryptography
using namespace System.Text

[CmdletBinding(DefaultParameterSetName='Sign')]
param(
    [Parameter(Mandatory,ParameterSetName='Init')][switch]$Initialize,
    [Parameter(Mandatory,ParameterSetName='Sign')][string]$Installer,
    [Parameter(Mandatory,ParameterSetName='Sign')][string]$OutDir
)
$ErrorActionPreference='Stop'
if (!$IsWindows) {throw '请在 Windows 上使用签名账户运行此脚本。'}
$privateFile=Join-Path $PSScriptRoot '本机密钥\release.dpapi'
$publicFile=Join-Path (Split-Path $PSScriptRoot -Parent) '桌面端\UpdateKey.cs'
$scope=[DataProtectionScope]::CurrentUser
$algorithm=[HashAlgorithmName]::SHA256
$padding=[RSASignaturePadding]::Pkcs1

function Get-TempleKeySource([RSA]$key) {
    return 'internal static class UpdateKey { internal const string Xml="'+$key.ToXmlString($false)+'"; }'
}

function Write-NewTempleKeyFile([string]$path,[byte[]]$bytes) {
    $output=[File]::Open($path,[FileMode]::CreateNew,[FileAccess]::Write,[FileShare]::None)
    try {$output.Write($bytes,0,$bytes.Length)} finally {$output.Dispose()}
}

$rsa=[RSA]::Create()
$plain=$null
try {
    if ($Initialize) {
        if ((Test-Path -LiteralPath $privateFile) -or (Test-Path -LiteralPath $publicFile)) {
            throw '已存在更新公钥或本机签名密钥，拒绝重新初始化。请保留原有密钥。'
        }
        $rsa.KeySize=3072
        $plain=$rsa.ExportPkcs8PrivateKey()
        $protected=[ProtectedData]::Protect($plain,$null,$scope)
        $source=Get-TempleKeySource $rsa
        [void][Directory]::CreateDirectory([Path]::GetDirectoryName($privateFile))
        Write-NewTempleKeyFile $privateFile $protected
        Write-NewTempleKeyFile $publicFile ([Encoding]::ASCII.GetBytes($source+"`n"))
        Write-Output '已生成更新公钥，本机签名密钥已使用当前 Windows 账户加密。'
        return
    }
    if (![File]::Exists($publicFile) -or ![File]::Exists($privateFile)) {
        throw '未找到配套的更新公钥和本机签名密钥。请在原签名账户中发布。'
    }
    $plain=[ProtectedData]::Unprotect([File]::ReadAllBytes($privateFile),$null,$scope)
    $read=0
    $rsa.ImportPkcs8PrivateKey($plain,[ref]$read)
    if ($read -ne $plain.Length -or $rsa.KeySize -ne 3072 -or
        [File]::ReadAllText($publicFile).Trim() -cne (Get-TempleKeySource $rsa)) {
        throw '本机签名密钥与程序中的更新公钥不匹配。'
    }
    $inputPath=(Resolve-Path -LiteralPath $Installer).ProviderPath
    $releaseDir=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
    $target=Join-Path $releaseDir 'VaalTemplePlanner-Setup.exe'
    $manifest=Join-Path $releaseDir 'update.txt'
    if ($target -eq $inputPath) {throw '请选择与安装包源文件不同的输出位置。'}
    # 读取版本、计算摘要和复制安装包期间保持同一份文件只读。
    $source=[File]::OpenRead($inputPath)
    try {
        $info=[Diagnostics.FileVersionInfo]::GetVersionInfo($inputPath)
        $version=$info.ProductVersion
        if ($info.ProductName -cne '瓦尔神庙助手' -or
            $version -notmatch '\A(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}\z' -or
            $info.FileVersion -cne "$version.0") {throw '安装包的产品名称或版本号无效。'}
        $hash=[SHA256]::Create()
        try {$digest=[BitConverter]::ToString($hash.ComputeHash($source)).Replace('-','').ToLowerInvariant()}
        finally {$hash.Dispose()}
        $size=$source.Length.ToString([Globalization.CultureInfo]::InvariantCulture)
        $body="VTP1`n$version`n$size`n$digest`n"
        $payload=[Encoding]::ASCII.GetBytes($body)
        $signature=$rsa.SignData($payload,$algorithm,$padding)
        if (!$rsa.VerifyData($payload,$signature,$algorithm,$padding)) {throw '签名自检失败。'}
        $text=$body+[Convert]::ToBase64String($signature)+"`n"
        [void][Directory]::CreateDirectory($releaseDir)
        [File]::Copy($inputPath,$target,$true)
        [File]::WriteAllText($manifest,$text,[Encoding]::ASCII)
        Write-Output "已签署更新清单 $version，安装包大小为 $size 字节。"
    } finally {$source.Dispose()}
} finally {
    if ($null -ne $plain) {[Array]::Clear($plain,0,$plain.Length)}
    $rsa.Dispose()
}
