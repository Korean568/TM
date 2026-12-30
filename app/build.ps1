# The Mafia.exe 만들기. 한 파일 안에 필요한 부품이 모두 들어갑니다.
$ErrorActionPreference = 'Stop'
$app = $PSScriptRoot
$out = Join-Path (Split-Path $app) 'public\TheMafia.exe'
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$net = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$lib = "$app\lib"
& $csc /nologo /target:winexe /platform:x86 /optimize+ /codepage:65001 "/out:$out" "/win32icon:$app\icon.ico" `
  "/r:$lib\Microsoft.Web.WebView2.Core.dll" "/r:$lib\Microsoft.Web.WebView2.WinForms.dll" "/r:$net\System.Runtime.dll" `
  "/resource:$lib\Microsoft.Web.WebView2.Core.dll,Microsoft.Web.WebView2.Core.dll" `
  "/resource:$lib\Microsoft.Web.WebView2.WinForms.dll,Microsoft.Web.WebView2.WinForms.dll" `
  "/resource:$lib\WebView2Loader.dll,WebView2Loader.dll" "$app\TheMafia.cs"
if ($LASTEXITCODE) { throw 'build failed' }
Get-Item $out | Select-Object Name, Length
