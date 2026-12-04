Unicode true
ManifestDPIAware true
Name "Software Factorio"
Caption "Software Factorio Prototype Setup"
OutFile "${INSTALLER}"
InstallDir "$LOCALAPPDATA\Programs\SoftwareFactorio"
RequestExecutionLevel user
SetCompressor zlib
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Software Factorio"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "Software Factorio Prototype Setup"
VIAddVersionKey "FileVersion" "${VERSION}"

!include "MUI2.nsh"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\Game\SoftwareFactorio.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Launch Software Factorio"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR\Game"
  File /r "${PAYLOAD}/*"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\Software Factorio"
  CreateShortcut "$SMPROGRAMS\Software Factorio\Software Factorio.lnk" "$INSTDIR\Game\SoftwareFactorio.exe"
  CreateShortcut "$DESKTOP\Software Factorio.lnk" "$INSTDIR\Game\SoftwareFactorio.exe"

  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio" "DisplayName" "Software Factorio Prototype"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio" "DisplayIcon" "$INSTDIR\Game\SoftwareFactorio.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\Software Factorio\Software Factorio.lnk"
  RMDir "$SMPROGRAMS\Software Factorio"
  Delete "$DESKTOP\Software Factorio.lnk"
  RMDir /r "$INSTDIR\Game"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SoftwareFactorio"
SectionEnd
