#!/bin/zsh
# 处理 workbench-open://open?path=…（打开）和 workbench-open://reveal?path=…（在 Finder 中显示）。
# 安全限制：只处理允许目录下的路径（默认 ~/Desktop，可在 ~/.config/workbench-open/roots 每行加一个）；
# 文件只直接打开文档和媒体类型，其他类型（应用、脚本等）只在 Finder 中显示，不运行。
set -u

notify() { /usr/bin/osascript -e "display notification \"$1\" with title \"AI 工作台\"" >/dev/null 2>&1; }

url="$1"
action="${url#workbench-open://}"
action="${action%%\?*}"
enc="${url#*\?path=}"
enc="${enc%%&*}"
target="$(printf '%b' "${enc//\%/\\x}")"
case "$target" in
  *$'\n'* | "") notify "地址无效"; exit 1 ;;
  "~/"*) target="$HOME/${target#\~/}" ;;
  "~") target="$HOME" ;;
esac

# 找到最近的存在的路径（文件不在了就打开它所在的文件夹）
missing=0
while [[ ! -e "$target" && "$target" != "/" ]]; do
  target="${target:h}"
  missing=1
done

# 解析成真实路径（去掉 .. 和符号链接）
if [[ -d "$target" ]]; then
  real="$(cd "$target" && pwd -P)"
else
  real="$(cd "${target:h}" && pwd -P)/${target:t}"
fi

roots=("$HOME/Desktop")
cfg="$HOME/.config/workbench-open/roots"
if [[ -f "$cfg" ]]; then
  while IFS= read -r line; do [[ -n "$line" ]] && roots+=("${line/#\~/$HOME}"); done < "$cfg"
fi
allowed=0
for r in "${roots[@]}"; do
  [[ -d "$r" ]] || continue
  rr="$(cd "$r" && pwd -P)"
  if [[ "$real" == "$rr" || "$real" == "$rr"/* ]]; then allowed=1; break; fi
done
if (( ! allowed )); then notify "只能打开桌面下的资料"; exit 1; fi

(( missing )) && notify "原文件不在了，已打开所在文件夹"

if [[ "$action" == "reveal" ]]; then
  /usr/bin/open -R "$real"
elif [[ -d "$real" ]]; then
  # .app 等打包目录也只在 Finder 中显示
  case "${real:e:l}" in
    app|bundle|framework|pkg|mpkg|workflow) /usr/bin/open -R "$real" ;;
    *) /usr/bin/open "$real" ;;
  esac
else
  case "${real:e:l}" in
    pdf|ppt|pptx|key|doc|docx|pages|xls|xlsx|numbers|csv|md|txt|rtf|html|htm|json|png|jpg|jpeg|gif|webp|heic|svg|mp4|mov|m4v|m4a|mp3|wav|zip)
      /usr/bin/open "$real" ;;
    *) /usr/bin/open -R "$real" ;;
  esac
fi
