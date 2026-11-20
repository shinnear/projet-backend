#requires -Version 5.1
<#
  GreenJob - scÃ©nario de test end-to-end (100% Node.js)
  - registre (Eureka Node)
  - gateway (routes explicites)
  - CRUD stages / candidatures / conventions
  - proxy frontend
#>

$ErrorActionPreference = 'Stop'
$Gateway = if ($env:GATEWAY_URL) { $env:GATEWAY_URL } else { 'http://localhost:8081' }
$Registry = if ($env:REGISTRY_URL) { $env:REGISTRY_URL } else { 'http://localhost:8761' }
$Frontend = if ($env:FRONTEND_URL) { $env:FRONTEND_URL } else { 'http://localhost:5173' }
$Secret = if ($env:JWT_SECRET) { $env:JWT_SECRET } else { 'dev-secret-change-me-at-least-32-chars!' }
$InternshipDir = Join-Path $PSScriptRoot 'internship-service'

$script:Passed = 0
$script:Failed = 0

function Write-Pass($name, $detail = '') {
  $script:Passed++
  Write-Host ("  [PASS] {0} {1}" -f $name, $detail) -ForegroundColor Green
}

function Write-Fail($name, $detail = '') {
  $script:Failed++
  Write-Host ("  [FAIL] {0} {1}" -f $name, $detail) -ForegroundColor Red
}

function Check-Equal($name, $actual, $expected) {
  if ($actual -eq $expected) { Write-Pass $name "(=$actual)" }
  else { Write-Fail $name "(attendu $expected, reÃ§u $actual)" }
}

function Check-True($name, $condition, $detail = '') {
  if ($condition) { Write-Pass $name $detail } else { Write-Fail $name $detail }
}

function New-Token($userId, $role) {
  Push-Location $InternshipDir
  try {
    $token = node -e "console.log(require('jsonwebtoken').sign({userId:'$userId',role:'$role'},'$Secret',{expiresIn:'24h'}))"
    return $token.Trim()
  } finally {
    Pop-Location
  }
}

function Invoke-Api {
  param(
    [string]$Method,
    [string]$Path,
    [string]$Token,
    [object]$Body,
    [string]$BaseUrl = $Gateway
  )

  $uri = $BaseUrl + $Path
  $headers = @{}
  if ($Token) { $headers['Authorization'] = "Bearer $Token" }

  try {
    if ($null -ne $Body) {
      # Envoyer le JSON en UTF-8 : sinon PowerShell encode le corps en Latin-1
      # et les accents (Ã©, Ã¨â€¦) arrivent corrompus cÃ´tÃ© service.
      $json = $Body | ConvertTo-Json -Depth 8
      $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($json)
      $response = Invoke-WebRequest -Uri $uri -Method $Method -Headers $headers `
        -ContentType 'application/json; charset=utf-8' -Body $bodyBytes -UseBasicParsing
    } else {
      $response = Invoke-WebRequest -Uri $uri -Method $Method -Headers $headers -UseBasicParsing
    }

    $parsed = $null
    if ($response.Content) {
      try { $parsed = $response.Content | ConvertFrom-Json } catch { $parsed = $response.Content }
    }
    return @{ Status = [int]$response.StatusCode; Data = $parsed }
  } catch {
    $exception = $_.Exception

    # PowerShell 5.1 consumes the response stream when building the error,
    # but keeps the raw body in ErrorDetails.Message.
    $content = $null
    if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
      $content = $_.ErrorDetails.Message
    } elseif ($exception.Response) {
      try {
        $reader = New-Object System.IO.StreamReader($exception.Response.GetResponseStream())
        $content = $reader.ReadToEnd()
        $reader.Close()
      } catch {
        $content = $null
      }
    }

    $status = if ($exception.Response) { [int]$exception.Response.StatusCode } else { 0 }
    $parsed = $null
    if ($content) {
      try { $parsed = $content | ConvertFrom-Json } catch { $parsed = $content }
    }
    if ($status -eq 0) {
      $parsed = @{ error = @{ message = $exception.Message } }
    }
    return @{ Status = $status; Data = $parsed }
  }
}

function Get-ErrorCode($response) {
  if ($response.Data -and $response.Data.error) { return $response.Data.error.code }
  return $null
}

Write-Host ''
Write-Host '=============================================' -ForegroundColor Cyan
Write-Host ' GreenJob - Test end-to-end (Node.js)' -ForegroundColor Cyan
Write-Host '=============================================' -ForegroundColor Cyan

# ---------------------------------------------------------------- tokens
Write-Host "`n[1] Jetons JWT" -ForegroundColor Yellow
$employer = New-Token 'emp1' 'EMPLOYER'
$employer2 = New-Token 'emp2' 'EMPLOYER'
$student = New-Token 'stu1' 'STUDENT'
$student2 = New-Token 'stu2' 'STUDENT'
Check-True 'Tokens gÃ©nÃ©rÃ©s' ($employer -and $student -and $employer2 -and $student2)

# ---------------------------------------------------------------- registry
Write-Host "`n[2] Registre (Eureka Node)" -ForegroundColor Yellow
$registryResponse = Invoke-Api -Method GET -Path '/services' -BaseUrl $Registry
Check-Equal 'GET /services' $registryResponse.Status 200

$services = @($registryResponse.Data.PSObject.Properties.Name)
foreach ($expected in @('INTERNSHIP-SERVICE', 'AUTH-SERVICE', 'JOBS-SERVICE', 'TRAINING-SERVICE', 'PROJECTS-SERVICE', 'REVIEWS-SERVICE')) {
  Check-True "Service enregistrÃ©: $expected" ($services -contains $expected)
}

# ---------------------------------------------------------------- gateway
Write-Host "`n[3] Gateway" -ForegroundColor Yellow
$health = Invoke-Api -Method GET -Path '/health'
Check-Equal 'GET /health' $health.Status 200
Check-Equal 'Gateway status UP' $health.Data.status 'UP'

$routes = Invoke-Api -Method GET -Path '/gateway/routes'
Check-Equal 'GET /gateway/routes' $routes.Status 200
Check-True 'Table de routes exposÃ©e (>= 8)' (@($routes.Data.routes).Count -ge 8) ("(" + @($routes.Data.routes).Count + " routes)")

$registryViaGateway = Invoke-Api -Method GET -Path '/gateway/services'
Check-Equal 'GET /gateway/services' $registryViaGateway.Status 200

$unknown = Invoke-Api -Method GET -Path '/api/inconnu'
Check-Equal 'Route inconnue -> 404' $unknown.Status 404

# ---------------------------------------------------------------- security
Write-Host "`n[4] SÃ©curitÃ©" -ForegroundColor Yellow
$unauth = Invoke-Api -Method GET -Path '/api/applications/me'
Check-Equal 'Sans token -> 401' $unauth.Status 401
Check-Equal 'Code UNAUTHORIZED' (Get-ErrorCode $unauth) 'UNAUTHORIZED'

$badToken = Invoke-Api -Method GET -Path '/api/applications/me' -Token 'not-a-jwt'
Check-Equal 'Token invalide -> 401' $badToken.Status 401

# ---------------------------------------------------------------- login
Write-Host "`n[4b] Authentification (login par rÃ´le)" -ForegroundColor Yellow

$loginEmployer = Invoke-Api -Method POST -Path '/api/auth/login' -Body @{ email = 'employer@greenjob.tn'; password = 'employer123' }
Check-Equal 'Login employeur -> 200' $loginEmployer.Status 200
Check-Equal 'RÃ´le employeur' $loginEmployer.Data.user.role 'EMPLOYER'
Check-True 'Jeton employeur retournÃ©' ([bool]$loginEmployer.Data.token)

$loginStudent = Invoke-Api -Method POST -Path '/api/auth/login' -Body @{ email = 'student@greenjob.tn'; password = 'student123' }
Check-Equal 'Login Ã©tudiant -> 200' $loginStudent.Status 200
Check-Equal 'RÃ´le Ã©tudiant' $loginStudent.Data.user.role 'STUDENT'

$loginAdmin = Invoke-Api -Method POST -Path '/api/auth/login' -Body @{ email = 'admin@greenjob.tn'; password = 'admin123' }
Check-Equal 'Login admin -> 200' $loginAdmin.Status 200
Check-Equal 'RÃ´le admin' $loginAdmin.Data.user.role 'ADMIN'

$loginBadPassword = Invoke-Api -Method POST -Path '/api/auth/login' -Body @{ email = 'employer@greenjob.tn'; password = 'mauvais' }
Check-Equal 'Mauvais mot de passe -> 401' $loginBadPassword.Status 401
Check-Equal 'Code INVALID_CREDENTIALS' (Get-ErrorCode $loginBadPassword) 'INVALID_CREDENTIALS'

$loginUnknown = Invoke-Api -Method POST -Path '/api/auth/login' -Body @{ email = 'inconnu@greenjob.tn'; password = 'x' }
Check-Equal 'Email inconnu -> 401' $loginUnknown.Status 401

$loginToken = $loginEmployer.Data.token
$meResponse = Invoke-Api -Method GET -Path '/api/auth/me' -Token $loginToken
Check-Equal 'GET /api/auth/me -> 200' $meResponse.Status 200
Check-Equal 'Email du profil' $meResponse.Data.email 'employer@greenjob.tn'
Check-Equal 'RÃ´le du profil' $meResponse.Data.role 'EMPLOYER'

$meNoToken = Invoke-Api -Method GET -Path '/api/auth/me'
Check-Equal 'GET /api/auth/me sans token -> 401' $meNoToken.Status 401

$agreementsWithLogin = Invoke-Api -Method GET -Path '/api/agreements' -Token $loginToken
Check-Equal 'Jeton de login acceptÃ© par internship-service' $agreementsWithLogin.Status 200

# ---------------------------------------------------------------- offers CRUD
Write-Host "`n[5] CRUD offres" -ForegroundColor Yellow
$publicList = Invoke-Api -Method GET -Path '/api/internships'
Check-Equal 'GET /api/internships public' $publicList.Status 200

$studentCreate = Invoke-Api -Method POST -Path '/api/internships' -Token $student -Body @{
  title = 'Interdit'; type = 'STAGE_PFE'; deadline = (Get-Date).AddDays(10).ToString('o')
}
Check-Equal 'Ã‰tudiant ne peut pas crÃ©er -> 403' $studentCreate.Status 403

$offerBody = @{
  title = 'Stage PFE Node.js'
  description = 'DÃ©veloppement microservices'
  metier = 'Developpeur'
  type = 'STAGE_PFE'
  region = 'Tunis'
  durationMonths = 6
  places = 1
  deadline = (Get-Date).AddDays(20).ToString('o')
}
$created = Invoke-Api -Method POST -Path '/api/internships' -Token $employer -Body $offerBody
Check-Equal 'Employeur crÃ©e une offre -> 201' $created.Status 201
$offerId = $created.Data._id
Check-True 'ID de lâ€™offre retournÃ©' ([bool]$offerId) $offerId

$getOffer = Invoke-Api -Method GET -Path "/api/internships/$offerId"
Check-Equal 'GET offre par ID (public)' $getOffer.Status 200
Check-Equal 'Titre correct' $getOffer.Data.title 'Stage PFE Node.js'

$updateByOther = Invoke-Api -Method PUT -Path "/api/internships/$offerId" -Token $employer2 -Body @{ title = 'PiratÃ©' }
Check-Equal 'Autre employeur ne peut pas modifier -> 403' $updateByOther.Status 403

$updated = Invoke-Api -Method PUT -Path "/api/internships/$offerId" -Token $employer -Body @{ title = 'Stage PFE Node.js (maj)' }
Check-Equal 'PropriÃ©taire modifie -> 200' $updated.Status 200
Check-Equal 'Titre mis Ã  jour' $updated.Data.title 'Stage PFE Node.js (maj)'

$filtered = Invoke-Api -Method GET -Path '/api/internships?region=Tunis&status=OPEN'
Check-Equal 'Filtre rÃ©gion + statut' $filtered.Status 200

$filteredByMetier = Invoke-Api -Method GET -Path '/api/internships?metier=developpeur'
Check-Equal 'Filtre mÃ©tier (casse ignorÃ©e)' $filteredByMetier.Status 200
Check-True 'Offre trouvÃ©e par mÃ©tier' (@($filteredByMetier.Data.data._id) -contains $offerId)
$noMetier = Invoke-Api -Method GET -Path '/api/internships?metier=Astronaute'
Check-Equal 'Filtre mÃ©tier sans rÃ©sultat' $noMetier.Data.meta.total 0

# ---------------------------------------------------------------- applications
Write-Host "`n[6] Candidatures" -ForegroundColor Yellow
$invalidPhone = Invoke-Api -Method POST -Path "/api/internships/$offerId/applications" -Token $student -Body @{
  phone = 'abc'; school = 'ESPRIT'; level = 'PFE'
}
Check-Equal 'Formulaire : tÃ©lÃ©phone invalide -> 400' $invalidPhone.Status 400
Check-Equal 'Code VALIDATION_ERROR' (Get-ErrorCode $invalidPhone) 'VALIDATION_ERROR'

# Upload des piÃ¨ces jointes PDF (remplace l'ancien champ Â« lien du CV Â»)
$tmpPdf = Join-Path $env:TEMP 'greenjob-piece-jointe.pdf'
[IO.File]::WriteAllBytes($tmpPdf, [Text.Encoding]::ASCII.GetBytes("%PDF-1.4`n1 0 obj`n<< /Type /Catalog >>`nendobj`n%%EOF"))
$uploadRaw = & curl.exe -s -X POST "$Gateway/api/uploads" -H "Authorization: Bearer $student" -F "file=@$tmpPdf;type=application/pdf"
$upload = $uploadRaw | ConvertFrom-Json
Check-True 'Upload CV PDF -> /uploads/...' ($upload.url -like '/uploads/*.pdf')
$download = Invoke-Api -Method GET -Path $upload.url
Check-Equal 'Fichier uploadÃ© tÃ©lÃ©chargeable' $download.Status 200

$letterRaw = & curl.exe -s -X POST "$Gateway/api/uploads" -H "Authorization: Bearer $student" -F "file=@$tmpPdf;type=application/pdf"
$letterUpload = $letterRaw | ConvertFrom-Json
Check-True 'Upload lettre PDF -> /uploads/...' ($letterUpload.url -like '/uploads/*.pdf')

$tmpTxt = Join-Path $env:TEMP 'greenjob-piece-jointe.txt'
Set-Content -Path $tmpTxt -Value 'not a pdf' -Encoding ASCII
$badUploadRaw = & curl.exe -s -X POST "$Gateway/api/uploads" -H "Authorization: Bearer $student" -F "file=@$tmpTxt;type=text/plain"
$badUpload = $badUploadRaw | ConvertFrom-Json
Check-Equal 'Upload non-PDF -> 400' $badUpload.error.code 'INVALID_FILE_TYPE'

$applicationBody = @{
  fullName = 'Ã‰tudiant Test'
  email = 'etudiant@esprit.tn'
  phone = '+216 20 123 456'
  school = 'ESPRIT'
  level = 'PFE'
  specialty = 'GÃ©nie logiciel'
  cvUrl = $upload.url
  coverLetterUrl = $letterUpload.url
  availability = (Get-Date).AddDays(45).ToString('yyyy-MM-dd')
  coverLetter = 'Je suis motivÃ© par cette offre de stage et disponible immÃ©diatement.'
}
$application = Invoke-Api -Method POST -Path "/api/internships/$offerId/applications" -Token $student -Body $applicationBody
Check-Equal 'Ã‰tudiant postule -> 201' $application.Status 201
$applicationId = $application.Data._id
Check-Equal 'Statut initial SUBMITTED' $application.Data.status 'SUBMITTED'
Check-Equal 'Nom complet enregistrÃ©' $application.Data.fullName 'Ã‰tudiant Test'
Check-Equal 'TÃ©lÃ©phone enregistrÃ©' $application.Data.phone '+216 20 123 456'
Check-Equal 'SpÃ©cialitÃ© enregistrÃ©e' $application.Data.specialty 'GÃ©nie logiciel'
Check-Equal 'CV uploadÃ© enregistrÃ©' $application.Data.cvUrl $upload.url
Check-Equal 'Lettre PDF uploadÃ©e enregistrÃ©e' $application.Data.coverLetterUrl $letterUpload.url
Check-True 'DisponibilitÃ© enregistrÃ©e' ([bool]$application.Data.availability)

$duplicate = Invoke-Api -Method POST -Path "/api/internships/$offerId/applications" -Token $student -Body $applicationBody
Check-Equal 'Candidature en double -> 409' $duplicate.Status 409
Check-Equal 'Code DUPLICATE_APPLICATION' (Get-ErrorCode $duplicate) 'DUPLICATE_APPLICATION'

$employerApply = Invoke-Api -Method POST -Path "/api/internships/$offerId/applications" -Token $employer -Body $applicationBody
Check-Equal 'Employeur ne peut pas postuler -> 403' $employerApply.Status 403

$myApplications = Invoke-Api -Method GET -Path '/api/applications/me' -Token $student
Check-Equal 'GET /api/applications/me' $myApplications.Status 200
Check-True 'Candidature prÃ©sente dans la liste' (@($myApplications.Data.data._id) -contains $applicationId)
$mine = @($myApplications.Data.data) | Where-Object { $_._id -eq $applicationId }
Check-Equal 'Nom complet visible dans /me' $mine.fullName 'Ã‰tudiant Test'
Check-Equal 'TÃ©lÃ©phone visible dans /me' $mine.phone '+216 20 123 456'
Check-Equal 'SpÃ©cialitÃ© visible dans /me' $mine.specialty 'GÃ©nie logiciel'
Check-Equal 'Lettre PDF visible dans /me' $mine.coverLetterUrl $letterUpload.url

$applicationsOfOffer = Invoke-Api -Method GET -Path "/api/internships/$offerId/applications" -Token $employer
Check-Equal 'Employeur liste les candidatures' $applicationsOfOffer.Status 200

$applicationsByOther = Invoke-Api -Method GET -Path "/api/internships/$offerId/applications" -Token $employer2
Check-Equal 'Autre employeur -> 403' $applicationsByOther.Status 403

# ---------------------------------------------------------------- transitions
Write-Host "`n[7] Transitions et acceptation" -ForegroundColor Yellow
$invalidTransition = Invoke-Api -Method PATCH -Path "/api/applications/$applicationId/status" -Token $employer -Body @{ status = 'ACCEPTED' }
Check-Equal 'SUBMITTED -> ACCEPTED interdit -> 400' $invalidTransition.Status 400
Check-Equal 'Code INVALID_TRANSITION' (Get-ErrorCode $invalidTransition) 'INVALID_TRANSITION'

$shortlisted = Invoke-Api -Method PATCH -Path "/api/applications/$applicationId/status" -Token $employer -Body @{ status = 'SHORTLISTED' }
Check-Equal 'SUBMITTED -> SHORTLISTED -> 200' $shortlisted.Status 200

$accepted = Invoke-Api -Method PATCH -Path "/api/applications/$applicationId/status" -Token $employer -Body @{ status = 'ACCEPTED' }
Check-Equal 'SHORTLISTED -> ACCEPTED -> 200' $accepted.Status 200
Check-Equal 'Statut ACCEPTED' $accepted.Data.status 'ACCEPTED'

$offerAfterAccept = Invoke-Api -Method GET -Path "/api/internships/$offerId"
Check-Equal 'DerniÃ¨re place -> offre CLOSED' $offerAfterAccept.Data.status 'CLOSED'
Check-Equal 'Places dÃ©crÃ©mentÃ©es Ã  0' $offerAfterAccept.Data.places 0

$withdrawAccepted = Invoke-Api -Method PATCH -Path "/api/applications/$applicationId/withdraw" -Token $student
Check-Equal 'Retrait aprÃ¨s acceptation -> 400' $withdrawAccepted.Status 400

# ---------------------------------------------------------------- agreement
Write-Host "`n[8] Conventions" -ForegroundColor Yellow
$agreement = Invoke-Api -Method GET -Path "/api/agreements/by-application/$applicationId" -Token $student
Check-Equal 'Convention crÃ©Ã©e automatiquement' $agreement.Status 200
Check-Equal 'Statut initial DRAFT' $agreement.Data.status 'DRAFT'
$agreementId = $agreement.Data._id

$sendByStudent = Invoke-Api -Method PATCH -Path "/api/agreements/$agreementId/send" -Token $student
Check-Equal 'Ã‰tudiant ne peut pas envoyer -> 403' $sendByStudent.Status 403

$sent = Invoke-Api -Method PATCH -Path "/api/agreements/$agreementId/send" -Token $employer
Check-Equal 'Entreprise envoie -> 200' $sent.Status 200
Check-Equal 'Statut SENT' $sent.Data.status 'SENT'

$signByOther = Invoke-Api -Method PATCH -Path "/api/agreements/$agreementId/sign" -Token $employer2
Check-Equal 'Autre utilisateur signe -> 403' $signByOther.Status 403

$signedCompany = Invoke-Api -Method PATCH -Path "/api/agreements/$agreementId/sign" -Token $employer -Body @{ as = 'company' }
Check-Equal 'Signature entreprise -> 200' $signedCompany.Status 200
Check-Equal 'Statut SIGNED_BY_COMPANY' $signedCompany.Data.status 'SIGNED_BY_COMPANY'

$signedStudent = Invoke-Api -Method PATCH -Path "/api/agreements/$agreementId/sign" -Token $student
Check-Equal 'Signature Ã©tudiant -> 200' $signedStudent.Status 200
Check-Equal 'Statut ACTIVE' $signedStudent.Data.status 'ACTIVE'

$doubleSign = Invoke-Api -Method PATCH -Path "/api/agreements/$agreementId/sign" -Token $employer -Body @{ as = 'company' }
Check-Equal 'Double signature refusÃ©e -> 409' $doubleSign.Status 409

$agreementList = Invoke-Api -Method GET -Path '/api/agreements' -Token $student
Check-Equal 'GET /api/agreements (Ã©tudiant)' $agreementList.Status 200

# ---------------------------------------------------------------- closed offer
Write-Host "`n[9] RÃ¨gles mÃ©tier complÃ©mentaires" -ForegroundColor Yellow
$secondOffer = Invoke-Api -Method POST -Path '/api/internships' -Token $employer -Body @{
  title = 'Stage Ã©tÃ©'; type = 'STAGE_ETE'; region = 'Sfax'; places = 2
  deadline = (Get-Date).AddDays(10).ToString('o')
}
$secondOfferId = $secondOffer.Data._id
Check-Equal 'DeuxiÃ¨me offre crÃ©Ã©e' $secondOffer.Status 201

$closed = Invoke-Api -Method PATCH -Path "/api/internships/$secondOfferId/close" -Token $employer
Check-Equal 'Fermeture de lâ€™offre -> 200' $closed.Status 200

$applyClosed = Invoke-Api -Method POST -Path "/api/internships/$secondOfferId/applications" -Token $student2 -Body $applicationBody
Check-Equal 'Postuler sur offre fermÃ©e -> 409' $applyClosed.Status 409
Check-Equal 'Code OFFER_CLOSED' (Get-ErrorCode $applyClosed) 'OFFER_CLOSED'

$deleteByOther = Invoke-Api -Method DELETE -Path "/api/internships/$secondOfferId" -Token $employer2
Check-Equal 'Autre employeur supprime -> 403' $deleteByOther.Status 403

$deleted = Invoke-Api -Method DELETE -Path "/api/internships/$secondOfferId" -Token $employer
Check-Equal 'PropriÃ©taire supprime -> 204' $deleted.Status 204

$missing = Invoke-Api -Method GET -Path "/api/internships/$secondOfferId"
Check-Equal 'Offre supprimÃ©e -> 404' $missing.Status 404

# ------------------------------------------------------- mÃ©tier + places (R6)
Write-Host "`n[9b] MÃ©tier et dÃ©crÃ©ment des places" -ForegroundColor Yellow
$thirdOffer = Invoke-Api -Method POST -Path '/api/internships' -Token $employer -Body @{
  title = 'Stage PFE Data'; type = 'STAGE_PFE'; metier = 'Data / IA'
  places = 2; deadline = (Get-Date).AddDays(15).ToString('o')
}
Check-Equal 'Offre 2 places crÃ©Ã©e' $thirdOffer.Status 201
$thirdOfferId = $thirdOffer.Data._id

$metierSearch = Invoke-Api -Method GET -Path '/api/internships?metier=data%20%2F%20IA'
Check-True 'Recherche par mÃ©tier Data / IA' (@($metierSearch.Data.data._id) -contains $thirdOfferId)

$app2 = Invoke-Api -Method POST -Path "/api/internships/$thirdOfferId/applications" -Token $student2 -Body $applicationBody
Check-Equal 'Ã‰tudiant 2 postule -> 201' $app2.Status 201
$app2Id = $app2.Data._id
$short2 = Invoke-Api -Method PATCH -Path "/api/applications/$app2Id/status" -Token $employer -Body @{ status = 'SHORTLISTED' }
Check-Equal 'Ã‰tudiant 2 retenu -> 200' $short2.Status 200
$accept2 = Invoke-Api -Method PATCH -Path "/api/applications/$app2Id/status" -Token $employer -Body @{ status = 'ACCEPTED' }
Check-Equal 'Ã‰tudiant 2 acceptÃ© -> 200' $accept2.Status 200

$thirdAfter = Invoke-Api -Method GET -Path "/api/internships/$thirdOfferId"
Check-Equal 'Acceptation : 2 places -> 1' $thirdAfter.Data.places 1
Check-Equal 'Offre toujours OPEN' $thirdAfter.Data.status 'OPEN'

# ---------------------------------------------------------------- other services
Write-Host "`n[10] Routes des autres services (Node)" -ForegroundColor Yellow
$jobs = Invoke-Api -Method GET -Path '/api/companies/company1'
Check-Equal 'GET /api/companies/:id -> JOBS-SERVICE' $jobs.Status 200

$usersNoToken = Invoke-Api -Method GET -Path '/api/users/u1'
Check-Equal 'GET /api/users sans token -> 401' $usersNoToken.Status 401

$users = Invoke-Api -Method GET -Path '/api/users/stu1' -Token $student
Check-Equal 'GET /api/users avec token -> AUTH-SERVICE' $users.Status 200
Check-Equal 'Utilisateur retournÃ©' $users.Data.role 'STUDENT'

$missingUser = Invoke-Api -Method GET -Path '/api/users/inconnu' -Token $student
Check-Equal 'Utilisateur inconnu -> 404' $missingUser.Status 404

# ---------------------------------------------------------------- frontend proxy
Write-Host "`n[11] Proxy frontend" -ForegroundColor Yellow
$frontHealth = Invoke-Api -Method GET -Path '/frontend/health' -BaseUrl $Frontend
Check-Equal 'GET /frontend/health' $frontHealth.Status 200

$frontApi = Invoke-Api -Method GET -Path '/api/internships' -BaseUrl $Frontend
Check-Equal 'GET /api/internships via proxy frontend' $frontApi.Status 200

$frontPage = Invoke-Api -Method GET -Path '/' -BaseUrl $Frontend
Check-True 'Page HTML servie' ($frontPage.Status -eq 200)

foreach ($page in @('/login.html', '/employer.html', '/student.html', '/admin.html')) {
  $pageResponse = Invoke-Api -Method GET -Path $page -BaseUrl $Frontend
  Check-Equal "Page $page servie" $pageResponse.Status 200
}

# ---------------------------------------------------------------- summary
Write-Host ''
Write-Host '=============================================' -ForegroundColor Cyan
Write-Host (" RÃ©sultat: {0} rÃ©ussis, {1} Ã©chouÃ©s" -f $script:Passed, $script:Failed) -ForegroundColor $(if ($script:Failed -eq 0) { 'Green' } else { 'Red' })
Write-Host '=============================================' -ForegroundColor Cyan

if ($script:Failed -gt 0) { exit 1 }

