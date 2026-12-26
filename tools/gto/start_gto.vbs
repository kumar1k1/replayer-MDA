' GTO solver: start local server without console window and open the app window (Edge, app mode).
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
d = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = d
sh.Run "cmd /c node server.cjs", 0, False
WScript.Sleep 2500
sh.Run "msedge --app=http://127.0.0.1:8795/ --window-size=1220,960", 1, False
