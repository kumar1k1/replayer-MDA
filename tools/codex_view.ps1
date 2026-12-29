# Окно с живой перепиской Claude и Codex: только показывает файл, ничего не отправляет
$f = Join-Path $PSScriptRoot '..\ДЛЯ_ДРУГОЙ_ИИ\переписка_codex.md'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Write-Host 'Переписка Claude и Codex. Новые сообщения появляются сами.' -ForegroundColor Yellow
Write-Host 'Голубым пишет Claude' -ForegroundColor Cyan
Write-Host 'Зелёным пишет Codex' -ForegroundColor Green
$c = 'Gray'
Get-Content -LiteralPath $f -Encoding UTF8 -Wait -Tail 300 | ForEach-Object {
  if ($_ -match '^## (Claude|Codex)') {
    if ($Matches[1] -eq 'Claude') { $c = 'Cyan'; $b = 'DarkCyan' } else { $c = 'Green'; $b = 'DarkGreen' }
    Write-Host ''
    Write-Host ('  ' + ($_ -replace '^## ', '').ToUpper() + '  ') -ForegroundColor White -BackgroundColor $b
  } else {
    $w = [Math]::Max(40, $Host.UI.RawUI.WindowSize.Width - 4); $s = ($_ -replace '\*\*|`', '') -replace '^#+ ', ''
    while ($s.Length -gt $w) { $p = $s.LastIndexOf(' ', $w); if ($p -lt 20) { $p = $w }; Write-Host $s.Substring(0, $p) -ForegroundColor $c; $s = $s.Substring($p).TrimStart() }
    Write-Host $s -ForegroundColor $c
  }
}
