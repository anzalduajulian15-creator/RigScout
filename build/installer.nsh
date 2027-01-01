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
