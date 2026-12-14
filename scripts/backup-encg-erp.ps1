<#
.SYNOPSIS
    Sauvegarde complète ENCG-ERP (PostgreSQL + Photos/Documents storage/app/public) avec empreinte SHA-256 et rétention 14 jours.
.EXAMPLE
    .\scripts\backup-encg-erp.ps1
#>
param(
    [string]$BackupRoot = "d:\Desktop\ENCG-ERP-V1\backups",
    [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$targetDir = Join-Path $BackupRoot "encg_backup_$timestamp"
New-Item -ItemType Directory -Path $targetDir -Force | Out-Null

Write-Host "[1/4] Sauvegarde PostgreSQL (encg_erp)..." -ForegroundColor Cyan
$dumpPath = Join-Path $targetDir "encg_erp_$timestamp.dump"
docker exec encg_backend sh -c "PGPASSWORD=`"`$DB_PASSWORD`" pg_dump -h `"`$DB_HOST`" -p `"`$DB_PORT`" -U `"`$DB_USERNAME`" -Fc `"`$DB_DATABASE`" > /tmp/encg_host_backup.dump"
if ($LASTEXITCODE -ne 0) { throw "Échec de pg_dump dans encg_backend." }
docker cp encg_backend:/tmp/encg_host_backup.dump $dumpPath
docker exec encg_backend rm -f /tmp/encg_host_backup.dump

Write-Host "[2/4] Archive des photos et documents (storage/app/public)..." -ForegroundColor Cyan
$mediaTar = Join-Path $targetDir "storage_public_$timestamp.tar.gz"
docker exec encg_backend tar -czf /tmp/encg_storage_public.tar.gz -C /var/www/html/storage/app public
if ($LASTEXITCODE -ne 0) { throw "Échec de l'archivage storage/app/public." }
docker cp encg_backend:/tmp/encg_storage_public.tar.gz $mediaTar
docker exec encg_backend rm -f /tmp/encg_storage_public.tar.gz

Write-Host "[3/4] Génération du manifeste SHA-256..." -ForegroundColor Cyan
$manifest = @()
foreach ($f in @($dumpPath, $mediaTar)) {
    $hash = (Get-FileHash -Path $f -Algorithm SHA256).Hash
    $size = (Get-Item $f).Length
    $manifest += [PSCustomObject]@{
        file   = (Split-Path $f -Leaf)
        bytes  = $size
        sha256 = $hash
    }
}
$manifest | ConvertTo-Json -Depth 3 | Set-Content -Path (Join-Path $targetDir "manifest.sha256.json") -Encoding UTF8

Write-Host "[4/4] Nettoyage des sauvegardes de plus de $RetentionDays jours..." -ForegroundColor Cyan
$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupRoot -Directory -Filter "encg_backup_*" |
    Where-Object { $_.LastWriteTime -lt $cutoff } |
    Remove-Item -Recurse -Force

Write-Host "Sauvegarde terminée avec succès : $targetDir" -ForegroundColor Green
$manifest | Format-Table -AutoSize
