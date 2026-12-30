[Setup]
AppId=Desklive.Maboox.Desktop
AppName=Desklive
AppVersion=0.15.0
DefaultDirName={code:ChooseFolder}
UsePreviousAppDir=yes
DisableDirPage=no
AppendDefaultDirName=no
DirExistsWarning=no
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\Desklive.exe
SetupIconFile=..\src\Desklive.ico
OutputDir=..
OutputBaseFilename=Desklive-Setup
WizardStyle=modern
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=no
AppMutex=Local\Desklive.Cayo
DisableProgramGroupPage=yes

[Messages]
SelectDirDesc=Select the destination or your existing Desklive folder
SelectDirLabel3=For a portable upgrade, select the folder containing your old Desklive.exe. Your saved widgets and preferences stay in your Windows profile.

[Files]
Source: "..\portable\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Desklive"; Filename: "{app}\Desklive.exe"

[Run]
Filename: "{app}\Desklive.exe"; Description: "Launch Desklive"; Flags: postinstall nowait skipifsilent

[Code]
function CommandPath(Command: String): String;
begin
  if CompareText(Copy(Command,Length(Command)-9,10),' --startup')=0 then
    Delete(Command,Length(Command)-9,10);
  Result := RemoveQuotes(Command);
end;

function ChooseFolder(Param: String): String;
var
  Command, Folder: String;
begin
  Result := ExpandConstant('{localappdata}\Programs\Desklive');
  if RegQueryStringValue(HKCU,'Software\Microsoft\Windows\CurrentVersion\Run','Desklive',Command) then
  begin
    Folder := ExtractFileDir(CommandPath(Command));
    if FileExists(AddBackslash(Folder)+'Desklive.exe') and FileExists(AddBackslash(Folder)+'Beach\index.html') then
      Result := Folder;
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Dir, Scene: String;
  Ver: Int64;
  Entry: TFindRec;
  HasOtherFiles: Boolean;
begin
  Result := '';
  Dir := AddBackslash(ExpandConstant('{app}'));
  HasOtherFiles := False;
  if FindFirst(Dir+'*', Entry) then
  begin
    try
      repeat
        if (Entry.Name <> '.') and (Entry.Name <> '..') then HasOtherFiles := True;
      until HasOtherFiles or (not FindNext(Entry));
    finally
      FindClose(Entry);
    end;
  end;
  if HasOtherFiles then
  begin
    if not (FileExists(Dir+'Desklive.exe') and FileExists(Dir+'Desklive.dll') and FileExists(Dir+'Beach\index.html')) then
    begin
      Result := 'Choose an empty folder or the folder containing the existing Desklive application.';
      exit;
    end;
    if GetPackedVersion(Dir+'Desklive.exe',Ver) and (ComparePackedVersion(Ver,PackVersionComponents(0,15,0,0))>0) then
    begin
      Result := 'A newer Desklive is already installed here.';
      exit;
    end;
  end;
  Scene := ExpandConstant('{localappdata}\Desklive\scene-v3.json');
  if FileExists(Scene) and not FileExists(Scene+'.pre-0.15.bak') then
    if not FileCopy(Scene,Scene+'.pre-0.15.bak',True) then
      Result := 'Could not back up your saved layout. Close Desklive and retry.';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Command, Target: String;
begin
  if CurStep=ssPostInstall then
  begin
    Target := ExpandConstant('{app}\Desklive.exe');
    if RegQueryStringValue(HKCU,'Software\Microsoft\Windows\CurrentVersion\Run','Desklive',Command) then
      if CompareText(CommandPath(Command),Target)=0 then
        RegWriteStringValue(HKCU,'Software\Microsoft\Windows\CurrentVersion\Run','Desklive','"'+Target+'" --startup');
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Command: String;
begin
  if CurUninstallStep=usUninstall then
    if RegQueryStringValue(HKCU,'Software\Microsoft\Windows\CurrentVersion\Run','Desklive',Command) then
      if CompareText(CommandPath(Command),ExpandConstant('{app}\Desklive.exe'))=0 then
        RegDeleteValue(HKCU,'Software\Microsoft\Windows\CurrentVersion\Run','Desklive');
end;
