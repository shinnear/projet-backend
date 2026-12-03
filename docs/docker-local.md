# Run the formation service with Docker Desktop on Windows

Use PowerShell in the project directory. Start Docker Desktop in Linux container
mode and keep the MongoDB Windows service running. If `npm.cmd run dev` is
running on port 3000, stop it with Ctrl+C before starting the container.

```powershell
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
```

The API is available at `http://127.0.0.1:3000`. Compose loads the existing `.env`
and sets `PORT=3000`, `NODE_ENV=development`, and
`MONGO_URI=mongodb://host.docker.internal:27017/greenjob` inside the container.
Gemini and certificate settings come from `.env`. Course PDFs are shared with
local npm development through `uploads/formations`.

## Read-only checks

```powershell
curl.exe --fail --silent --show-error http://127.0.0.1:3000/api/health
$trainings = Invoke-RestMethod 'http://127.0.0.1:3000/api/trainings'
$trainings.pagination
$pdf = $trainings.data | Where-Object { $_.coursePdf } | Select-Object -First 1
if ($pdf) {
    $download = Join-Path $env:TEMP "formation-course-$([guid]::NewGuid()).pdf"
    Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:3000$($pdf.coursePdf.downloadUrl)" -OutFile $download
    Get-Item -LiteralPath $download
}
```

If the current page has no attachments, check subsequent pages with `?page=2`
and the remaining page numbers shown by `pagination`.

## Daily commands

| Task | PowerShell command |
| --- | --- |
| Follow the logs | `docker compose logs -f formation-service` |
| Stop the container | `docker compose stop` |
| Rebuild and restart after code changes | `docker compose up --build -d --wait` |
| Return to local npm development | `docker compose stop`, then `npm.cmd run dev` |

If startup fails, check `docker compose logs --tail 30 formation-service` and
`Get-Service MongoDB`. The container reaches Windows MongoDB through
`host.docker.internal:27017`. Keep MongoDB and the firewall configured for
local access. [Docker Desktop host connectivity](https://docs.docker.com/desktop/features/networking/networking-how-tos/)
