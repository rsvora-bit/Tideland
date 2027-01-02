@echo off
setlocal
title Tideland - Auto Playtest
cd /d "%~dp0"

set "TIDELAND_LAUNCHER=%~f0"
set "TIDELAND_CHECK=0"
if /i "%~1"=="--check-only" set "TIDELAND_CHECK=1"

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p=Get-Content -Raw -LiteralPath $env:TIDELAND_LAUNCHER; & ([scriptblock]::Create(($p -split '(?m)^# POWERSHELL_START\r?$',2)[1]))"

set "EXITCODE=%errorlevel%"
if not "%TIDELAND_CHECK%"=="1" pause
exit /b %EXITCODE%

# POWERSHELL_START
$ErrorActionPreference = 'Stop'

function Get-Git {
    param([string[]]$Arguments)

    $output = @(& git --no-pager @Arguments)
    if ($LASTEXITCODE -ne 0) {
        throw "Git failed: $($Arguments -join ' ')"
    }
    return $output
}

try {
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "       TIDELAND AUTO PLAYTEST" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""

    $root = Get-Git @('rev-parse', '--show-toplevel')
    if ([IO.Path]::GetFullPath($root).TrimEnd('\') -ne
        [IO.Path]::GetFullPath((Get-Location).Path).TrimEnd('\')) {
        throw 'Launcher must be in the repository root.'
    }

    $status = @(Get-Git @('-c', 'core.quotepath=false',
        'status', '--porcelain', '--untracked-files=all'))

    $bad = @($status | Where-Object {
        $_ -notmatch '^\?\? (spoustec\.bat|PLAYTEST-README\.txt|playtest-evidence/.*)$'
    })

    if ($bad.Count -gt 0) {
        Write-Host ($bad -join "`n") -ForegroundColor Yellow
        throw 'Local changes detected. Nothing was switched.'
    }

    $old = Get-Git @('rev-parse', 'HEAD')

    Write-Host "[1/4] Stahuji aktualizace z GitHubu..." -ForegroundColor Cyan
    & git fetch --prune origin
    if ($LASTEXITCODE -ne 0) { throw 'Git fetch failed.' }

    $branches = @(Get-Git @('for-each-ref',
        '--format=%(refname:short)', 'refs/remotes/origin/dev/'))

    $versions = @(
        foreach ($ref in $branches) {
            if ($ref -match '^origin/dev/v(\d+\.\d+\.\d+)-') {
                [PSCustomObject]@{
                    Ref = $ref
                    Version = [version]$matches[1]
                }
            }
        }
    )

    if ($versions.Count -eq 0) { throw 'No development branch found.' }

    $best = $versions | Sort-Object Version -Descending | Select-Object -First 1
    $same = @($versions | Where-Object { $_.Version -eq $best.Version })

    if ($same.Count -ne 1) {
        throw 'Multiple branches have the highest version. Select one manually.'
    }

    $target = $best.Ref
    $new = Get-Git @('rev-parse', '--verify', "$target^{commit}")

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "       PREHLED AKTUALIZACE" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Vetev:    $target"
    Write-Host "Puvodni:  $($old.Substring(0,8))"
    Write-Host "Nova:     $($new.Substring(0,8))"

    $last = Get-Git @('show', '-s', '--format=%ci | %s', $new)
    Write-Host "Commit:   $last"
    Write-Host ""

    if ($old -eq $new) {
        Write-Host "MAS AKTUALNI VERZI." -ForegroundColor Green
    } else {
        & git merge-base --is-ancestor $old $new
        if ($LASTEXITCODE -ne 0) {
            throw 'The target does not descend from the current commit. Check local history first.'
        }

        $subjects = @(Get-Git @('log', '--format=%s', "$old..$new"))

        $features = @($subjects | Where-Object { $_ -match '^feat(\([^)]+\))?!?:' })
        $fixes = @($subjects | Where-Object { $_ -match '^fix(\([^)]+\))?!?:' })
        $perf = @($subjects | Where-Object { $_ -match '^perf(\([^)]+\))?!?:' })
        $other = @($subjects | Where-Object { $_ -notmatch '^(feat|fix|perf)(\([^)]+\))?!?:' })

        foreach ($group in @(
            @{ Name = 'NOVE FUNKCE'; Items = $features; Color = 'Green' },
            @{ Name = 'OPRAVY'; Items = $fixes; Color = 'Yellow' },
            @{ Name = 'VYKON'; Items = $perf; Color = 'Cyan' },
            @{ Name = 'OSTATNI'; Items = $other; Color = 'Gray' }
        )) {
            Write-Host $group.Name -ForegroundColor $group.Color
            if ($group.Items.Count -eq 0) {
                Write-Host "  - zadne"
            } else {
                $group.Items | Select-Object -First 20 | ForEach-Object {
                    Write-Host "  - $_"
                }
                if ($group.Items.Count -gt 20) {
                    Write-Host "  ... dalsich $($group.Items.Count - 20)"
                }
            }
            Write-Host ""
        }

        Write-Host "Zmenene soubory:"
        & git --no-pager diff --stat $old $new
    }

    if ($env:TIDELAND_CHECK -eq '1') {
        Write-Host "Kontrola dokoncena. Hra se nespousti." -ForegroundColor Green
        exit 0
    }

    if (Get-NetTCPConnection -LocalPort 5174 -State Listen -ErrorAction SilentlyContinue) {
        throw 'Port 5174 is already in use. Close the previous game server first.'
    }

    Write-Host ""
    Write-Host "[2/4] Aktualizuji hru..." -ForegroundColor Cyan

    & git switch --detach $new
    if ($LASTEXITCODE -ne 0) { throw 'Git switch failed.' }

    $evidence = Join-Path (Get-Location).Path 'playtest-evidence'
    New-Item -ItemType Directory -Force -Path $evidence | Out-Null

    $marker = Join-Path $evidence 'deps-sha256.txt'
    $hashes = @(Get-FileHash -LiteralPath 'package.json','package-lock.json' -Algorithm SHA256)
    $signature = ($hashes.Hash -join ':')
    $saved = if (Test-Path -LiteralPath $marker) {
        (Get-Content -Raw -LiteralPath $marker).Trim()
    } else { '' }

    Write-Host "[3/4] Kontroluji zavislosti..." -ForegroundColor Cyan

    if (!(Test-Path -LiteralPath 'node_modules') -or $saved -ne $signature) {
        if (Test-Path -LiteralPath $marker) {
            Remove-Item -LiteralPath $marker
        }
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. Run the launcher again to retry.' }
        Set-Content -LiteralPath $marker -Value $signature -Encoding ASCII
    } else {
        Write-Host "Zavislosti jsou aktualni." -ForegroundColor Green
    }

    $history = Join-Path $evidence 'update-history.txt'
    $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    if ($old -ne $new) {
        Add-Content -LiteralPath $history -Encoding UTF8 -Value @(
            "[$stamp] $target",
            "$old -> $new",
            (Get-Git @('log', '--format=%h %s', "$old..$new")),
            ''
        )
    }

    Write-Host ""
    Write-Host "[4/4] Spoustim Tideland..." -ForegroundColor Green
    Write-Host "Commit: $($new.Substring(0,8))"
    Write-Host "Adresa: http://localhost:5174"
    Write-Host "Ukonceni: Ctrl+C"
    Write-Host ""

    & npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort
    exit $LASTEXITCODE
}
catch {
    Write-Host ""
    Write-Host "STOP: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}