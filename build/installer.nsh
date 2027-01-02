; RigWingman can be started as administrator, for example to read temperatures. So no ordinary program may be able to change its files.
; Windows makes sure of that in Program Files and nowhere else, so that is where it goes. A copy that an older version put in another folder moves there with the update.
!macro customInit
  Push $R0
  Push $R1
  StrLen $R1 "$PROGRAMFILES64\"
  StrCpy $R0 $INSTDIR $R1
  ${if} $R0 != "$PROGRAMFILES64\"
    StrCpy $INSTDIR "$PROGRAMFILES64\${APP_FILENAME}"
  ${endIf}
  Pop $R1
  Pop $R0
!macroend

; Removes the full Wingman brain when RigWingman is uninstalled, because it is several gigabytes. An update keeps it.
; The uninstaller runs as administrator and this folder belongs to the user, so another program could point it somewhere else.
; That is why only these exact files are deleted, and a folder goes only if it is empty.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    SetShellVarContext current
    Delete "$LOCALAPPDATA\RigWingman\brain\gemma-4-E4B_q4_0-it.gguf"
    Delete "$LOCALAPPDATA\RigWingman\brain\gemma-4-E4B_q4_0-it.gguf.part"
    Delete "$LOCALAPPDATA\RigWingman\brain\gemma-4-E2B_q4_0-it.gguf"
    Delete "$LOCALAPPDATA\RigWingman\brain\gemma-4-E2B_q4_0-it.gguf.part"
    RMDir "$LOCALAPPDATA\RigWingman\brain"
    RMDir "$LOCALAPPDATA\RigWingman"
    SetShellVarContext all
  ${endIf}
!macroend
