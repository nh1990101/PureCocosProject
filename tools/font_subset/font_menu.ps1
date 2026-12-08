$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'

function Select-FontFile {
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.OpenFileDialog
    try {
        $dialog.Title = '选择用作游戏字体的 TTF 或 OTF 文件'
        $dialog.Filter = '字体文件 (*.ttf;*.otf)|*.ttf;*.otf'
        $dialog.RestoreDirectory = $true
        if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
            return $dialog.FileName
        }
    } finally {
        $dialog.Dispose()
    }
}

try {
    Set-Location -LiteralPath $PSScriptRoot
    while ($true) {
        Write-Host '1  选择新的 TTF / OTF，生成游戏字体并应用到场景和预制体'
        Write-Host '2  将场景和预制体文字统一为当前的 songti-game.ttf'
        Write-Host '0  退出'
        $choice = Read-Host '请选择'
        switch ($choice) {
            '1' {
                $selected = Select-FontFile
                if ($selected) {
                    # Keep the path a single quoted argument, including literal %, ! and &.
                    $env:RPG_FONT_SELECTED_FILE = $selected
                    & $env:ComSpec /d /v:off /c 'generate.cmd --replace-source "%RPG_FONT_SELECTED_FILE%"'
                    if ($LASTEXITCODE -eq 3) {
                        $confirm = Read-Host '使用新字体后，上面列出的字符可能无法显示。是否继续替换？[y/N]'
                        if ($confirm -ne 'y') {
                            Write-Host '已保留当前字体。'
                            break
                        }
                        & $env:ComSpec /d /v:off /c 'generate.cmd --replace-source "%RPG_FONT_SELECTED_FILE%" --allow-missing'
                    }
                    exit $LASTEXITCODE
                }
                Write-Host '已取消选择。'
            }
            '2' {
                & python -B (Join-Path $PSScriptRoot 'apply_game_font.py')
                exit $LASTEXITCODE
            }
            '0' { exit 0 }
            default {
                if ([string]::IsNullOrEmpty($choice)) { exit 0 }
                Write-Host '请输入 1、2 或 0。'
            }
        }
    }
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
