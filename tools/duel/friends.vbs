Set s = CreateObject("WScript.Shell")
d = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
s.CurrentDirectory = d
s.Run "cmd /k node friends.cjs", 1, False
