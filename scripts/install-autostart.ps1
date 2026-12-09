<#
.SYNOPSIS
  MellowTown 재부팅 자동 실행(Windows 작업 스케줄러) 등록/제어 스크립트
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1
  powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1 -Restart
  powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1 -Status
  powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1 -Stop
  powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1 -Uninstall
#>
param(
  [switch]$Uninstall,
  [switch]$Restart,
  [switch]$Stop,
  [switch]$Status
)

$ErrorActionPreference = 'Stop'
$TaskName = 'MellowTown'
$RootDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$StartScript = Join-Path $RootDir 'scripts\start-public.mjs'
$LogFile = Join-Path $RootDir 'logs\start-public.log'

function Resolve-NodeExe {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and (Test-Path $cmd.Source)) { return $cmd.Source }
  $fallback = 'C:\Program Files\nodejs\node.exe'
  if (Test-Path $fallback) { return $fallback }
  throw "node.exe 를 찾을 수 없습니다. Node.js 설치 경로를 확인해 주세요."
}

function Stop-MellowTownProcesses {
  $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if ($task -and $task.State -eq 'Running') {
    Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  }

  $rootRegex = [regex]::Escape($RootDir)
  $port3001Pids = @(
    Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue |
      Select-Object -ExpandProperty OwningProcess -Unique
  )

  $procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $cmdLine = [string]$_.CommandLine
    $isMetaversePath = $cmdLine -match $rootRegex
    $isMetaverseNode = $_.Name -eq 'node.exe' -and (
      $isMetaversePath -or
      $cmdLine -match 'scripts[\\/]start-public\.mjs' -or
      ($port3001Pids -contains $_.ProcessId)
    )
    $isMetaverseCloudflared = $_.Name -eq 'cloudflared.exe' -and (
      $isMetaversePath -or
      $cmdLine -match '127\.0\.0\.1:3001'
    )
    $isMetaverseHiddenShell = $_.Name -eq 'powershell.exe' -and $cmdLine -match 'scripts[\\/]start-public\.mjs'
    $isMetaverseNode -or $isMetaverseCloudflared -or $isMetaverseHiddenShell
  }

  foreach ($p in $procs) {
    try {
      Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    } catch {
      # ignore exited process
    }
  }
}

if ($Status) {
  $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if (-not $task) {
    Write-Host "[MellowTown] 작업 스케줄러($TaskName)가 등록되어 있지 않습니다." -ForegroundColor Yellow
    exit 0
  }
  $info = Get-ScheduledTaskInfo -TaskName $TaskName -ErrorAction SilentlyContinue
  Write-Host "[MellowTown] 작업 상태: $($task.State)" -ForegroundColor Cyan
  if ($info) {
    Write-Host "  마지막 실행: $($info.LastRunTime) (결과 코드: $($info.LastTaskResult))"
  }
  if (Test-Path $LogFile) {
    Write-Host "`n--- 최근 로그 ($LogFile) ---" -ForegroundColor DarkCyan
    Get-Content $LogFile -Tail 12
  }
  exit 0
}

if ($Stop) {
  Stop-MellowTownProcesses
  Write-Host "[MellowTown] 실행 중인 서버와 터널을 중지했습니다." -ForegroundColor Green
  exit 0
}

if ($Uninstall) {
  Stop-MellowTownProcesses
  if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "[MellowTown] 작업 스케줄러($TaskName) 등록을 해제했습니다." -ForegroundColor Green
  } else {
    Write-Host "[MellowTown] 등록된 작업($TaskName)이 없습니다." -ForegroundColor Yellow
  }
  exit 0
}

if ($Restart) {
  $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if (-not $task) {
    throw "작업 스케줄러($TaskName)가 아직 등록되지 않았습니다. 먼저 -Restart 없이 실행해 등록하세요."
  }
  Stop-MellowTownProcesses
  Start-Sleep -Seconds 1
  Start-ScheduledTask -TaskName $TaskName
  Write-Host "[MellowTown] 작업 스케줄러($TaskName)를 재시작했습니다." -ForegroundColor Green
  exit 0
}

$NodeExe = Resolve-NodeExe
$PsExe = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$LaunchArgs = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -Command `"& '$NodeExe' '$StartScript'`""

$Action = New-ScheduledTaskAction -Execute $PsExe -Argument $LaunchArgs -WorkingDirectory $RootDir
$Trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 5 `
  -RestartInterval (New-TimeSpan -Minutes 1) `
  -MultipleInstances IgnoreNew
$Principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Principal $Principal -Force | Out-Null
Write-Host "[MellowTown] 작업 스케줄러($TaskName) 등록 완료 (로그인 시 자동 시작 + 비정상 종료 시 자동 재시작)" -ForegroundColor Green

Stop-MellowTownProcesses
Start-Sleep -Seconds 1
Start-ScheduledTask -TaskName $TaskName
Write-Host "[MellowTown] 백그라운드에서 서버 + 터널 + Cafe24 url.txt 갱신을 시작했습니다." -ForegroundColor Cyan
Write-Host "  로그 확인: $LogFile"
