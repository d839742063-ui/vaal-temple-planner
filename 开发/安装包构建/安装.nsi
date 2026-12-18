Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
SetCompressorDictSize 8
CRCCheck force
ShowInstDetails nevershow
ShowUninstDetails nevershow
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "WinMessages.nsh"
!define APP "瓦尔神庙助手"
!define BIN "${APP}.exe"
!define WEB "${APP}.html"
!define HELP "快速上手.txt"
!define UNINSTALL "卸载助手.exe"
!define ICON "..\桌面端\Temple.ico"
!ifdef TESTROOT
  !define ROOT "${TESTROOT}\当前用户\程序"
  !define MENU "${TESTROOT}\当前用户\开始菜单\瓦尔神庙助手"
  !define DESK "${TESTROOT}\当前用户\桌面\瓦尔神庙助手.lnk"
  !define REG "Software\VaalPlannerTest-${TESTID}"
!else
  !define ROOT "$LOCALAPPDATA\Programs\VaalTemplePlanner"
  !define MENU "$SMPROGRAMS\瓦尔神庙助手"
  !define DESK "$DESKTOP\瓦尔神庙助手.lnk"
  !define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\VaalTemplePlanner"
!endif
Name "${APP} ${VER}"
Caption "${APP} ${VER} 安装"
UninstallCaption "卸载${APP}"
BrandingText "${APP}   /   ${VER}"
OutFile "${OUTPUT}"
InstallDir "${ROOT}"
VIProductVersion "${FULLVER}"
VIAddVersionKey /LANG=2052 "ProductName" "${APP}"
VIAddVersionKey /LANG=2052 "ProductVersion" "${VER}"
VIAddVersionKey /LANG=2052 "FileVersion" "${FULLVER}"
VIAddVersionKey /LANG=2052 "FileDescription" "${APP} 离线安装包"
VIAddVersionKey /LANG=2052 "LegalCopyright" "独立制作的非官方辅助工具"

!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "向导.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "向导.bmp"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "安装${APP} ${VER}"
!define MUI_WELCOMEPAGE_TEXT "在神庙面板按 F9，助手会在本机识别手牌和盘面，给出放牌顺序。$\r$\n$\r$\n桌面版默认联网检查更新，可在开始菜单的「检查更新」中关闭。$\r$\n$\r$\n仅为当前用户安装。覆盖安装前请先关闭助手。切换浏览器时存档可能不同，建议提前导出。"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "安装完成"
!define MUI_FINISHPAGE_TEXT "等助手顶部显示「截图键 F9」，切回游戏打开神庙面板，移开鼠标后按一次截图键。$\r$\n$\r$\n若没有窗口或未连接，从开始菜单打开「启动诊断」，点「选择浏览器」指定 Edge 或 Chrome。$\r$\n$\r$\n「备用网页版」可粘贴截图，不支持 F9。"
!ifndef TESTROOT
  !define MUI_FINISHPAGE_RUN "$INSTDIR\${BIN}"
  !define MUI_FINISHPAGE_RUN_TEXT "打开${APP}"
!endif
!define MUI_FINISHPAGE_SHOWREADME
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION MakeDesktop
!define MUI_FINISHPAGE_SHOWREADME_TEXT "创建桌面快捷方式"
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "将移除助手程序、备用网页版及其快捷方式。神庙存档、截图键设置和独立浏览器配置会保留在本机。$\r$\n$\r$\n卸载前请先关闭助手。"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!define MUI_FINISHPAGE_TEXT "已移除程序及其快捷方式。本机存档和截图键设置已保留。"
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "SimpChinese"

Var VerifyOnly
Var Updating
Var WaitCount
!macro UpdateError code
  ${If} $Updating == 1
    !ifndef TESTROOT
      MessageBox MB_OK|MB_ICONEXCLAMATION "自动更新未完成。请关闭所有助手窗口，再从开始菜单打开「瓦尔神庙助手」，通过「检查更新」重试。"
    !endif
    SetErrorLevel ${code}
    Quit
  ${EndIf}
!macroend

!macro RequireClosed
  StrCpy $WaitCount 48
  IfFileExists "$INSTDIR\${BIN}" 0 unlocked
  checkLock:
  System::Call 'kernel32::CreateFileW(w "$INSTDIR\${BIN}", i 0x40000000, i 0, p 0, i 3, i 0x80, p 0) p.r0'
  StrCmp $0 -1 locked
  System::Call 'kernel32::CloseHandle(p r0)'
  Goto unlocked
  locked:
  ${If} $Updating == 1
    ${If} $WaitCount > 0
      IntOp $WaitCount $WaitCount - 1
      Sleep 250
      Goto checkLock
    ${EndIf}
    !insertmacro UpdateError 32
  ${EndIf}
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "程序文件正被使用。请关闭助手窗口，等几秒再点「重试」。" /SD IDCANCEL IDRETRY checkLock
  SetErrorLevel 32
  Quit
  unlocked:
!macroend

Function .onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/VERIFY" $1
  IfErrors normal
  SetSilent silent
  StrCpy $VerifyOnly 1
  InitPluginsDir
  StrCpy $INSTDIR "$PLUGINSDIR\check"
  Return
  normal:
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  IfErrors framework
  StrCpy $Updating 1
  SetSilent silent
  IfFileExists "$INSTDIR\${BIN}" framework
  !insertmacro UpdateError 2
  framework:
  ClearErrors
  ReadRegDWORD $0 HKLM "Software\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
  ${If} $0 < 378389
    !insertmacro UpdateError 3
    MessageBox MB_ICONEXCLAMATION|MB_OK "需要 Windows 自带的 .NET Framework 4.5 或更高版本。请先检查系统组件。" /SD IDOK
    SetErrorLevel 3
    Quit
  ${EndIf}
FunctionEnd

Function .onInstFailed
  !insertmacro UpdateError 5
FunctionEnd

Function MakeDesktop
  IfFileExists "${DESK}" done
  SetOutPath "$INSTDIR"
  ClearErrors
  CreateShortcut "${DESK}" "$INSTDIR\${BIN}" "" "$INSTDIR\${BIN}" 0 SW_SHOWNORMAL "" "打开瓦尔神庙助手"
  IfErrors done
  WriteRegDWORD HKCU "${REG}" "CreatedDesktopLink" 1
  done:
FunctionEnd

; Always finish writing a replacement on the destination volume before switching files.
!macro ReplacePayload source name failure
  ClearErrors
  GetTempFileName $1 "$INSTDIR"
  IfErrors ${failure}
  System::Call 'kernel32::CopyFileW(w "${source}\${name}", w r1, i 0) i.r0'
  ${If} $0 != 0
    System::Call 'kernel32::MoveFileExW(w r1, w "$INSTDIR\${name}", i 9) i.r0'
  ${EndIf}
  ${If} $0 == 0
    Delete "$1"
    Goto ${failure}
  ${EndIf}
!macroend

Section "安装"
  !insertmacro RequireClosed
  ${If} $Updating == 1
    InitPluginsDir
    SetOutPath "$PLUGINSDIR\payload"
  ${Else}
    SetOutPath "$INSTDIR"
  ${EndIf}
  SetOverwrite on
  File "..\..\${BIN}"
  File "..\..\${WEB}"
  File "${HELP}"
  ClearErrors
  ExecWait '"$OUTDIR\${BIN}" --self-test' $0
  IfErrors checkFailed
  StrCmp $0 0 checked
  checkFailed:
    !insertmacro UpdateError 4
    MessageBox MB_OK|MB_ICONSTOP "程序自检失败。请检查 .NET Framework 和安装文件。" /SD IDOK
    SetErrorLevel 4
    Abort
  checked:
  ${If} $VerifyOnly == 1
    SetOutPath "$TEMP"
    SetErrorLevel 0
    Quit
  ${EndIf}
  ${If} $Updating == 1
    ; Stage and self-test before changing the installation. Commit the launcher last.
    SetOutPath "$INSTDIR"
    IfFileExists "$INSTDIR\${WEB}" 0 backupHelp
    System::Call 'kernel32::CopyFileW(w "$INSTDIR\${WEB}", w "$PLUGINSDIR\${WEB}", i 1) i.r0'
    StrCmp $0 0 failed
    backupHelp:
    IfFileExists "$INSTDIR\${HELP}" 0 backupDone
    System::Call 'kernel32::CopyFileW(w "$INSTDIR\${HELP}", w "$PLUGINSDIR\${HELP}", i 1) i.r0'
    StrCmp $0 0 failed
    backupDone:
    !insertmacro ReplacePayload "$PLUGINSDIR\payload" "${WEB}" failed
    !insertmacro ReplacePayload "$PLUGINSDIR\payload" "${HELP}" restoreWeb
    !insertmacro ReplacePayload "$PLUGINSDIR\payload" "${BIN}" restoreHelp
  ${EndIf}
  ClearErrors
  WriteUninstaller "$INSTDIR\${UNINSTALL}"
  CreateDirectory "${MENU}"
  CreateShortcut "${MENU}\${APP}.lnk" "$INSTDIR\${BIN}" "" "$INSTDIR\${BIN}" 0 SW_SHOWNORMAL "" "识别神庙截图并推荐落点"
  CreateShortcut "${MENU}\备用网页版.lnk" "$INSTDIR\${WEB}" "" "$INSTDIR\${BIN}" 0 SW_SHOWNORMAL "" "在默认浏览器中打开本地网页版，粘贴截图后识别"
  CreateShortcut "${MENU}\启动诊断.lnk" "$INSTDIR\${BIN}" "--diagnose" "$INSTDIR\${BIN}" 0 SW_SHOWNORMAL "" "检查助手无法打开的原因"
  CreateShortcut "${MENU}\检查更新.lnk" "$INSTDIR\${BIN}" "--check-update" "$INSTDIR\${BIN}" 0 SW_SHOWNORMAL "" "检查新版并管理自动更新"
  CreateShortcut "${MENU}\快速上手.lnk" "$INSTDIR\${HELP}"
  WriteRegStr HKCU "${REG}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${REG}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${REG}" "DisplayIcon" '"$INSTDIR\${BIN}",0'
  WriteRegStr HKCU "${REG}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REG}" "UninstallString" '"$INSTDIR\${UNINSTALL}"'
  WriteRegStr HKCU "${REG}" "QuietUninstallString" '"$INSTDIR\${UNINSTALL}" /S'
  WriteRegDWORD HKCU "${REG}" "NoModify" 1
  WriteRegDWORD HKCU "${REG}" "NoRepair" 1
  IfErrors failed
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${REG}" "EstimatedSize" $0
  !ifdef TESTROOT
    CreateDirectory "${TESTROOT}\当前用户\桌面"
    Call MakeDesktop
  !endif
  ${If} $Updating == 1
    !ifdef TESTROOT
      WriteRegStr HKCU "${REG}" "TestRestartTarget" "$INSTDIR\${BIN}"
    !else
      ClearErrors
      Exec '"$INSTDIR\${BIN}"'
      ${If} ${Errors}
        MessageBox MB_OK|MB_ICONEXCLAMATION "已更新到 ${VER}。请从开始菜单手动打开「瓦尔神庙助手」。"
      ${EndIf}
    !endif
  ${EndIf}
  Goto done
  restoreHelp:
    IfFileExists "$PLUGINSDIR\${HELP}" 0 restoreWeb
    !insertmacro ReplacePayload "$PLUGINSDIR" "${HELP}" restoreWeb
  restoreWeb:
    IfFileExists "$PLUGINSDIR\${WEB}" 0 failed
    !insertmacro ReplacePayload "$PLUGINSDIR" "${WEB}" failed
  failed:
    !insertmacro UpdateError 5
    MessageBox MB_ICONSTOP|MB_OK "安装没有完成。请检查当前用户的目录权限并重新安装。" /SD IDOK
    SetErrorLevel 5
    Abort
  done:
SectionEnd

Function un.onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
FunctionEnd

Section "Uninstall"
  !insertmacro RequireClosed
  ClearErrors
  Delete "$INSTDIR\${BIN}"
  IfErrors failed
  Delete "$INSTDIR\${WEB}"
  Delete "$INSTDIR\${HELP}"
  IfErrors failed
  ReadRegDWORD $0 HKCU "${REG}" "CreatedDesktopLink"
  StrCmp $0 1 0 keep
    Delete "${DESK}"
  keep:
  Delete "${MENU}\${APP}.lnk"
  Delete "${MENU}\备用网页版.lnk"
  Delete "${MENU}\启动诊断.lnk"
  Delete "${MENU}\检查更新.lnk"
  Delete "${MENU}\快速上手.lnk"
  RMDir "${MENU}"
  DeleteRegKey HKCU "${REG}"
  Delete "$INSTDIR\${UNINSTALL}"
  SetOutPath "$TEMP"
  RMDir "$INSTDIR"
  Goto done
  failed:
    MessageBox MB_ICONSTOP|MB_OK "未能移除程序。请关闭助手后再试。" /SD IDOK
    SetErrorLevel 6
    Abort
  done:
SectionEnd
