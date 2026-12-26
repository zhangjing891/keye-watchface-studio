[CmdletBinding()]
param(
    [string]$WebView2Path = "",
    [string]$OutputDirectory = "",
    [switch]$Test
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
if (-not $OutputDirectory) { $OutputDirectory = Join-Path $root 'build' }
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$version = '1.0.4402.50'
$expected = 'ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b'
if (-not $WebView2Path) {
    $WebView2Path = Join-Path $root '.deps\webview2'
    if (-not (Test-Path -LiteralPath "$WebView2Path\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
        $zip = Join-Path $root '.deps\webview2.zip'
        New-Item -ItemType Directory -Path $WebView2Path -Force | Out-Null
        Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $zip
        if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'WebView2 checksum mismatch.' }
        Expand-Archive -LiteralPath $zip -DestinationPath $WebView2Path -Force
    }
}
$WebView2Path = (Resolve-Path -LiteralPath $WebView2Path).Path
$sdkRow = dotnet --list-sdks | Select-Object -Last 1
if ($sdkRow -notmatch '^(\S+) \[(.+)\]') { throw 'Install a .NET SDK with Roslyn (7.0 or newer).' }
$csc = Join-Path $Matches[2] "$($Matches[1])\Roslyn\bincore\csc.dll"
$ref = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Reference Assemblies\Microsoft\Framework\.NETFramework\v4.8'
if (-not (Test-Path -LiteralPath "$ref\mscorlib.dll")) { throw 'The .NET Framework 4.8 Developer Pack is required.' }
$target = if ($Test) { 'exe' } else { 'winexe' }
$name = if ($Test) { 'Keye.Tests.exe' } else { 'KeyeStudio.exe' }
$out = Join-Path $OutputDirectory $name
$arguments = @('/nologo', '/nostdlib+', '/langversion:latest', '/utf8output', '/optimize+', '/deterministic+', '/platform:x64', "/target:$target", "/out:$out", "/win32manifest:$root\native\app.manifest","/win32icon:$root\native\keye.ico")
foreach ($assembly in 'mscorlib','System','System.Core','System.Management','System.Data','System.Xml','System.Xml.Linq','System.Web','System.Web.Extensions','System.Drawing','System.Windows.Forms','System.Net.Http','System.IO.Compression','System.IO.Compression.FileSystem','System.Security','Microsoft.CSharp') {
    $arguments += "/reference:$ref\$assembly.dll"
}
foreach ($library in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll') {
    $arguments += "/reference:$WebView2Path\lib\net462\$library"
    $arguments += "/resource:$WebView2Path\lib\net462\$library,$library"
}
$arguments += "/resource:$WebView2Path\runtimes\win-x64\native\WebView2Loader.dll,WebView2Loader.dll"
$arguments += "/resource:$root\docs\WebView2-LICENSE.txt,WebView2-LICENSE.txt"
Get-ChildItem -LiteralPath "$root\web" -Recurse -File | Sort-Object FullName | ForEach-Object {
    $asset = $_.FullName.Substring($root.Length + 1).Replace('\','/')
    $arguments += "/resource:$($_.FullName),$asset"
}
Get-ChildItem -LiteralPath "$root\native" -Filter '*.cs' | Sort-Object FullName | ForEach-Object { $arguments += $_.FullName }
if ($Test) {
    $arguments += '/define:TEST'
    Get-ChildItem -LiteralPath "$root\tests" -Filter '*.cs' | Sort-Object FullName | ForEach-Object { $arguments += $_.FullName }
}
& dotnet $csc @arguments
if ($LASTEXITCODE -ne 0) { throw "C# build failed ($LASTEXITCODE)" }
Write-Output $out

