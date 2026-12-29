-- AI 工作台本地打开器：处理 workbench-open:// 链接，具体逻辑在 open-path.sh
on open location theURL
	set scriptPath to POSIX path of (path to resource "open-path.sh")
	do shell script "/bin/zsh " & quoted form of scriptPath & " " & quoted form of theURL
end open location

on run
	display dialog "AI 工作台本地打开器已安装。在工作台里点文件夹按钮，就能在 Finder 打开本机资料。" buttons {"好"} default button 1 with title "AI 工作台"
end run
