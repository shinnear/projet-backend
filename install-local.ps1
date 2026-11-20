# Installe les dependances npm de tous les services (une seule fois, sans Docker).
$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot

$packages = @(
  'eureka-server',
  'internship-service',
  'api-gateway',
  'frontend',
  'microservices\auth-service',
  'microservices\jobs-service',
  'microservices\training-service',
  'microservices\projects-service',
  'microservices\reviews-service',
  'microservices\message-service'
)

foreach ($dir in $packages) {
  $full = Join-Path $Root $dir
  Write-Host ("npm install : {0}" -f $dir) -ForegroundColor Cyan
  Push-Location $full
  try {
    & npm.cmd install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw ("npm install a echoue dans {0}" -f $dir) }
  } finally {
    Pop-Location
  }
}

Write-Host 'Dependances installees.' -ForegroundColor Green
