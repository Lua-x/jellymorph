; The Windows setup (docs/desktop.md §5). It installs desktop\build\app, which
; desktop\scripts\build-windows.ps1 fills; the version comes from the executable. Inno Setup 6.3 or newer:
;   iscc desktop\packaging\windows\jellymorph.iss
#define AppExe SourcePath + "..\..\build\app\jellymorph.exe"
#define AppVersion GetStringFileInfo(AppExe, "ProductVersion")
#if AppVersion == ""
  #error desktop\build\app\jellymorph.exe is missing: run desktop\scripts\build-windows.ps1 first.
#endif

[Setup]
; Never change the AppId: updates and the uninstaller find the installation by it.
AppId={{5D83E705-188D-4BA6-B92F-15338AC99F0D}
AppName=Jellymorph
AppVersion={#AppVersion}
AppPublisher=Jellymorph
AppPublisherURL=https://github.com/Lua-x/jellymorph
AppSupportURL=https://github.com/Lua-x/jellymorph/issues
DefaultDirName={autopf}\Jellymorph
DisableProgramGroupPage=yes
; For the current user without administrator rights; the first page also offers all users.
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
WizardStyle=modern
SetupIconFile=jellymorph.ico
UninstallDisplayIcon={app}\jellymorph.exe
UninstallDisplayName=Jellymorph
OutputDir=..\..\build
OutputBaseFilename=Jellymorph-{#AppVersion}-windows-x64-setup
Compression=lzma2/max
SolidCompression=yes

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "de"; MessagesFile: "compiler:Languages\German.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[InstallDelete]
; The web app's file names change with every version; old ones would pile up.
Type: filesandordirs; Name: "{app}\web"

[Files]
Source: "..\..\build\app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Jellymorph"; Filename: "{app}\jellymorph.exe"
Name: "{autodesktop}\Jellymorph"; Filename: "{app}\jellymorph.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\jellymorph.exe"; Description: "{cm:LaunchProgram,Jellymorph}"; Flags: nowait postinstall skipifsilent
