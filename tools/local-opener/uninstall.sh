#!/bin/zsh
# 卸载本地打开器
set -eu
app="$HOME/Applications/Workbench Opener.app"
lsregister=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
[[ -d "$app" ]] && "$lsregister" -u "$app" && rm -rf "$app"
echo "已卸载"
