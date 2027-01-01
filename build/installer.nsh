; Removes the full Wingman brain when RigWingman is uninstalled, because it is several gigabytes. An update keeps it.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    SetShellVarContext current
    RMDir /r "$LOCALAPPDATA\RigWingman\brain"
    RMDir "$LOCALAPPDATA\RigWingman"
    SetShellVarContext all
  ${endIf}
!macroend
