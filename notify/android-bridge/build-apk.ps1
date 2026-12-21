$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$sdkRoot = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$androidJar = Join-Path $sdkRoot 'platforms\android-35\android.jar'
$buildTools = Join-Path $sdkRoot 'build-tools\35.0.0'

$aapt2 = Join-Path $buildTools 'aapt2.exe'
$d8 = Join-Path $buildTools 'd8.bat'
$zipalign = Join-Path $buildTools 'zipalign.exe'
$apksigner = Join-Path $buildTools 'apksigner.bat'

foreach ($f in @($androidJar, $aapt2, $d8, $zipalign, $apksigner)) {
  if (-not (Test-Path $f)) {
    throw "Missing Android SDK tool: $f"
  }
}

$buildDir = Join-Path $root 'build'
$genDir = Join-Path $buildDir 'gen'
$objDir = Join-Path $buildDir 'classes'
$resCompiled = Join-Path $buildDir 'res.zip'
$apkUnaligned = Join-Path $buildDir 'unsigned.apk'
$apkAligned = Join-Path $buildDir 'aligned.apk'
$keystore = Join-Path $root 'notify-bridge.jks'
$finalApk = Join-Path (Split-Path -Parent $root) 'NotifyBridge.apk'
$notifyRoot = Split-Path -Parent $root

Push-Location $notifyRoot
try {
  node scripts/write-relay-config.mjs
  if ($LASTEXITCODE -ne 0) { throw "write-relay-config failed" }
} finally {
  Pop-Location
}

if (Test-Path $buildDir) { Remove-Item $buildDir -Recurse -Force }
New-Item -ItemType Directory -Path $genDir, $objDir -Force | Out-Null

Write-Output "[1/6] Compiling resources (aapt2)..."
& $aapt2 compile --dir (Join-Path $root 'res') -o $resCompiled
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Output "[2/6] Linking resources & generating R.java..."
& $aapt2 link `
  -I $androidJar `
  --manifest (Join-Path $root 'AndroidManifest.xml') `
  --java $genDir `
  -o $apkUnaligned `
  $resCompiled
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Output "[3/6] Compiling Java sources (javac --release 11)..."
$javaFiles = @(
  Get-ChildItem -Path $genDir -Recurse -Filter '*.java' | ForEach-Object { $_.FullName }
  Get-ChildItem -Path (Join-Path $root 'src') -Recurse -Filter '*.java' | ForEach-Object { $_.FullName }
)
& javac --release 11 -encoding UTF-8 -classpath $androidJar -d $objDir @javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Output "[4/6] Converting bytecode to DEX (d8)..."
$classFiles = Get-ChildItem -Path $objDir -Recurse -Filter '*.class' | ForEach-Object { $_.FullName }
& $d8 --min-api 29 --lib $androidJar --output $buildDir @classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Output "[5/6] Packaging classes.dex into APK & zipalign..."
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($apkUnaligned, 'Update')
try {
  $dexPath = Join-Path $buildDir 'classes.dex'
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $dexPath, 'classes.dex', [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
} finally {
  $zip.Dispose()
}

& $zipalign -f -p 4 $apkUnaligned $apkAligned
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Output "[6/6] Signing APK (apksigner)..."
if (-not (Test-Path $keystore)) {
  & keytool -genkeypair `
    -keystore $keystore `
    -storepass notifybridge123 `
    -keypass notifybridge123 `
    -alias notifybridge `
    -keyalg RSA `
    -keysize 2048 `
    -validity 10000 `
    -dname "CN=NotifyBridge, O=EvenRealities, C=KR"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

& $apksigner sign `
  --v2-signing-enabled true `
  --v3-signing-enabled true `
  --ks $keystore `
  --ks-key-alias notifybridge `
  --ks-pass pass:notifybridge123 `
  --key-pass pass:notifybridge123 `
  --out $finalApk `
  $apkAligned
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

$sizeKb = [math]::Round((Get-Item $finalApk).Length / 1KB, 1)
Write-Output "SUCCESS! Built signed APK: $finalApk ($sizeKb KB)"

$emptyConfig = @"
package com.evenrealities.notifybridge;

public final class RelayConfig {
    private RelayConfig() {}

    public static final String INGEST_URL = "";
    public static final String TOKEN = "";
}
"@
Set-Content -Path (Join-Path $root 'src\com\evenrealities\notifybridge\RelayConfig.java') -Value $emptyConfig -Encoding utf8
