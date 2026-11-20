# GreenJob - demarrage 100 % local (sans Docker), compatible VS Code
# Usage : powershell -ExecutionPolicy Bypass -File .\start-local.ps1
#         powershell -ExecutionPolicy Bypass -File .\start-local.ps1 -Stop
# Les processus lances sont enregistres dans .greenjob-local.pids : seul ceux-la
# sont arretes par -Stop (les autres processus Node, dont VS Code, sont epargnes).

param(
  [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
$LogDir = Join-Path $env:TEMP 'opencode\greenjob'
$PidFile = Join-Path $Root '.greenjob-local.pids'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$GatewayPort = 8081   # 8080 est occupe par Oracle TNSLSNR sur cette machine
$Secret = 'dev-secret-change-me-at-least-32-chars!'
$Common = @{
  REGISTRY_URL    = 'http://localhost:8761'
  SERVICE_HOSTNAME = 'localhost'
  JWT_SECRET      = $Secret
  NODE_ENV        = 'development'
}
$script:Started = @()

function Get-LocalNodePids {
  if (-not (Test-Path $PidFile)) { return @() }
  return @(Get-Content $PidFile | Where-Object { $_ -match '^\d+$' } | ForEach-Object { [int]$_ })
}

function Stop-LocalStack {
  $pids = Get-LocalNodePids
  foreach ($procId in $pids) {
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($proc -and $proc.ProcessName -eq 'node') {
      Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
      Write-Host ("  arret PID {0}" -f $procId) -ForegroundColor DarkGray
    }
  }
  Remove-Item $PidFile -ErrorAction SilentlyContinue
}

if ($Stop) {
  Write-Host 'Arret de la stack GreenJob (processus demarres par ce script)...' -ForegroundColor Yellow
  Stop-LocalStack
  Write-Host 'Termine.' -ForegroundColor Green
  return
}

# Evite les doublons de ports si une precedente execution est encore vivante.
if ((Get-LocalNodePids).Count -gt 0) {
  Write-Host 'Une precedente stack semble active : arret avant redemarrage...' -ForegroundColor Yellow
  Stop-LocalStack
}

function Start-Node {
  param(
    [string]$Name,
    [string]$WorkingDirectory,
    [hashtable]$Environment = @{},
    [string]$Entry = 'src/server.js'
  )

  # Applique les variables uniquement au processus enfant, puis restaure le parent.
  $vars = $Common + $Environment
  $saved = @{}
  foreach ($key in $vars.Keys) {
    $saved[$key] = [Environment]::GetEnvironmentVariable($key)
    [Environment]::SetEnvironmentVariable($key, [string]$vars[$key])
  }
  try {
    $proc = Start-Process -FilePath 'node' -ArgumentList $Entry -WorkingDirectory $WorkingDirectory `
      -RedirectStandardOutput (Join-Path $LogDir "$Name.log") `
      -RedirectStandardError (Join-Path $LogDir "$Name.err") `
      -PassThru
  } finally {
    foreach ($key in $saved.Keys) {
      [Environment]::SetEnvironmentVariable($key, $saved[$key])
    }
  }
  $script:Started += $proc.Id
  Write-Host ("  {0,-14} PID {1}" -f $Name, $proc.Id)
}

function Wait-Health {
  param([string]$Name, [string]$Url, [int]$TimeoutSeconds = 60)
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -UseBasicParsing $Url -TimeoutSec 2
      if ($response.StatusCode -eq 200) {
        Write-Host ("  {0} pret" -f $Name) -ForegroundColor DarkGreen
        return
      }
    } catch {
      Start-Sleep -Milliseconds 700
    }
  }
  Write-Warning ("{0} n'a pas repondu sur {1} apres {2}s (voir logs)." -f $Name, $Url, $TimeoutSeconds)
}

Write-Host 'GreenJob - demarrage local (sans Docker)' -ForegroundColor Cyan

Write-Host 'Registre...'
Start-Node -Name 'registry' -WorkingDirectory (Join-Path $Root 'eureka-server') -Environment @{ PORT = '8761' }
Wait-Health -Name 'registre' -Url 'http://localhost:8761/' -TimeoutSeconds 30

Write-Host 'Internship service (MongoDB memoire)...'
Start-Node -Name 'internship' -WorkingDirectory (Join-Path $Root 'internship-service') -Environment @{
  PORT       = '3007'
  MONGO_URI  = ''
  UPLOAD_DIR = (Join-Path $Root 'internship-service\uploads')
}
Wait-Health -Name 'internship-service' -Url 'http://localhost:3007/health' -TimeoutSeconds 240

Write-Host 'Message service (MongoDB memoire)...'
Start-Node -Name 'messages' -WorkingDirectory (Join-Path $Root 'microservices\message-service') -Environment @{
  PORT      = '3008'
  MONGO_URI = ''
}
Wait-Health -Name 'message-service' -Url 'http://localhost:3008/health' -TimeoutSeconds 240

Write-Host 'Microservices simples...'
$simple = @(
  @{ Name = 'auth';     Port = '3001'; Dir = 'auth-service' },
  @{ Name = 'jobs';     Port = '3002'; Dir = 'jobs-service' },
  @{ Name = 'training'; Port = '3004'; Dir = 'training-service' },
  @{ Name = 'projects'; Port = '3005'; Dir = 'projects-service' },
  @{ Name = 'reviews';  Port = '3006'; Dir = 'reviews-service' }
)
foreach ($service in $simple) {
  Start-Node -Name $service.Name -WorkingDirectory (Join-Path $Root "microservices\$($service.Dir)") -Environment @{ PORT = $service.Port }
}
Wait-Health -Name 'auth-service' -Url 'http://localhost:3001/health' -TimeoutSeconds 30

Write-Host 'Gateway...'
Start-Node -Name 'gateway' -WorkingDirectory (Join-Path $Root 'api-gateway') -Environment @{ PORT = "$GatewayPort" }
Wait-Health -Name 'api-gateway' -Url "http://localhost:$GatewayPort/health" -TimeoutSeconds 30

Write-Host 'Frontend...'
Start-Node -Name 'frontend' -WorkingDirectory (Join-Path $Root 'frontend') -Environment @{
  PORT         = '5173'
  GATEWAY_URL  = "http://localhost:$GatewayPort"
} -Entry 'server.js'
Wait-Health -Name 'frontend' -Url 'http://localhost:5173/frontend/health' -TimeoutSeconds 30

$script:Started | Set-Content -Path $PidFile

Write-Host ''
Write-Host 'Services disponibles :' -ForegroundColor Green
Write-Host '  Registre  : http://localhost:8761/services'
Write-Host "  Gateway   : http://localhost:$GatewayPort/health"
Write-Host "  Routes    : http://localhost:$GatewayPort/gateway/routes"
Write-Host '  Frontend  : http://localhost:5173'
Write-Host ''
Write-Host "Logs : $LogDir" -ForegroundColor DarkGray
Write-Host 'Arret : powershell -ExecutionPolicy Bypass -File .\start-local.ps1 -Stop' -ForegroundColor DarkGray
