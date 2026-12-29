# Разворачивает окно переписки «Claude и Codex», если оно свёрнуто, и ставит поверх остальных (владелец 29.12.2026: хочет видеть переписку всегда). Ничего не нажимает и не печатает
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public class CodexWin { delegate bool P(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(P p, IntPtr l); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n); [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int z, uint f);
public static int Up(string t) { int n = 0; EnumWindows((h, l) => { var s = new StringBuilder(300); GetWindowText(h, s, 300); if (s.ToString() == t) { var c = new StringBuilder(200); GetClassName(h, c, 200); if (c.ToString() != "CASCADIA_HOSTING_WINDOW_CLASS" && c.ToString() != "ConsoleWindowClass") return true; if (IsIconic(h)) ShowWindow(h, 9); SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, 0x13); SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, 0x13); n++; } return true; }, IntPtr.Zero); return n; } }
'@
for ($i = 0; $i -lt 10; $i++) { $n = [CodexWin]::Up('Claude и Codex'); if ($n) { break }; Start-Sleep -Milliseconds 700 }
Write-Output $n
