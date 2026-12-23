# Builds the desktop app on Windows (docs/desktop.md §5): the web app, libmpv, the shell, and Qt next
# to the executable. desktop/build/app then holds exactly what ships, and app\jellymorph.exe starts
# as it is. The release run uses the same script.
param(
    [string]$Qt = 'C:\Qt\6.10.3\msvc2022_64',
    [switch]$SkipWeb
)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path "$PSScriptRoot\..\..").Path
$build = "$repo\desktop\build"
$app = "$build\app"

# libmpv: a pinned weekly build of shinchiro/mpv-winbuild-cmake, checked against its hash. From
# SourceForge, which keeps them for years; the GitHub releases disappear after about two months.
$mpvArchive = 'mpv-dev-x86_64-20261108-git-55d3feb45c.7z'
$mpvUrl = "https://downloads.sourceforge.net/project/mpv-player-windows/libmpv/$mpvArchive"
$mpvSha256 = '7C147CB7CEABA717414E782EF4398DE728F679DB6E86DAAA8AEB175670CB7994'
$mpv = "$repo\desktop\.deps\mpv"
if ((Get-Content "$mpv\.archive" -ErrorAction SilentlyContinue) -ne $mpvArchive) {
    $download = "$repo\desktop\.deps\download\$mpvArchive"
    New-Item -ItemType Directory -Force (Split-Path $download) | Out-Null
    # curl, because Windows PowerShell's Invoke-WebRequest crawls through large files.
    if (-not (Test-Path $download)) {
        curl.exe -fsSL -o $download $mpvUrl
        if ($LASTEXITCODE) { Remove-Item $download -ErrorAction SilentlyContinue; throw "Downloading $mpvArchive failed" }
    }
    if ((Get-FileHash $download -Algorithm SHA256).Hash -ne $mpvSha256) {
        Remove-Item $download
        throw "$mpvArchive does not match its pinned hash (deleted, the next run downloads it again)."
    }
    Remove-Item -Recurse -Force $mpv -ErrorAction SilentlyContinue
    New-Item -ItemType Directory $mpv | Out-Null
    tar -xf $download -C $mpv
    if ($LASTEXITCODE) { throw 'Unpacking libmpv failed' }
    Set-Content "$mpv\.archive" $mpvArchive
}

# The MSVC compiler environment of the Visual Studio (Build Tools) installation.
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $vs) { throw 'Visual Studio with the C++ tools is missing.' }
cmd /c "`"$vs\VC\Auxiliary\Build\vcvars64.bat`" >nul && set" | ForEach-Object {
    if ($_ -match '^([^=]+)=(.*)$') { Set-Item "env:$($Matches[1])" $Matches[2] }
}

if (-not $SkipWeb) {
    Push-Location $repo
    try { npm run build; if ($LASTEXITCODE) { throw 'npm run build failed' } } finally { Pop-Location }
}

cmake -S "$repo\desktop" -B $build -G Ninja -DCMAKE_BUILD_TYPE=Release "-DCMAKE_PREFIX_PATH=$Qt"
if ($LASTEXITCODE) { throw 'cmake configure failed' }
cmake --build $build
if ($LASTEXITCODE) { throw 'cmake build failed' }

& "$Qt\bin\windeployqt.exe" --release --no-translations --no-compiler-runtime --qmldir "$repo\desktop\qml" "$app\jellymorph.exe"
if ($LASTEXITCODE) { throw 'windeployqt failed' }
# Chromium's own texts (form hints, navigator.language) in German too; windeployqt only adds English,
# or all 53 languages (40 MB).
Copy-Item "$Qt\translations\qtwebengine_locales\de.pak" "$app\translations\qtwebengine_locales"
# The C++ runtime next to the executable (Microsoft allows this local copy): the app also starts
# where the Visual C++ Redistributable is missing, and the setup needs no administrator.
Copy-Item "$env:VCToolsRedistDir\x64\Microsoft.VC*.CRT\*.dll" $app
