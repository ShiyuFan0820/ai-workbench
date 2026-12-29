#!/bin/zsh
# 安装本地打开器到 ~/Applications，并注册 workbench-open:// 链接。可重复运行。
set -euo pipefail
here="${0:A:h}"
app="$HOME/Applications/Workbench Opener.app"
lsregister=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
plist="$app/Contents/Info.plist"
pb=/usr/libexec/PlistBuddy

mkdir -p "$HOME/Applications"
rm -rf "$app"
/usr/bin/osacompile -o "$app" "$here/opener.applescript"
cp "$here/open-path.sh" "$app/Contents/Resources/open-path.sh"

$pb -c "Set :CFBundleIdentifier local.ai-workbench.opener" "$plist" 2>/dev/null || $pb -c "Add :CFBundleIdentifier string local.ai-workbench.opener" "$plist"
$pb -c "Delete :CFBundleURLTypes" "$plist" 2>/dev/null || true
$pb -c "Add :CFBundleURLTypes array" \
    -c "Add :CFBundleURLTypes:0 dict" \
    -c "Add :CFBundleURLTypes:0:CFBundleURLName string AI Workbench Opener" \
    -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" \
    -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string workbench-open" "$plist"
$pb -c "Delete :LSUIElement" "$plist" 2>/dev/null || true
$pb -c "Add :LSUIElement bool true" "$plist"

/usr/bin/codesign --force --deep --sign - "$app" >/dev/null 2>&1
"$lsregister" -f "$app"
echo "已安装：$app"
echo "在工作台里点文件夹按钮试试；第一次浏览器会问是否打开 Workbench Opener，选允许。"
