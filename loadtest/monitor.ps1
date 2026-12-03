# Records HPA state and pod CPU/memory every 15 seconds while the load test runs.
# Start it in a second terminal BEFORE starting k6, stop it with Ctrl+C after k6 ends.
#   powershell -ExecutionPolicy Bypass -File loadtest\monitor.ps1
#
# Writes two CSV files next to this script:
#   hpa.csv   time, hpa name, current CPU %, target %, replicas
#   pods.csv  time, pod, cpu (millicores), memory (Mi)

$dir = $PSScriptRoot
$hpaFile = Join-Path $dir "hpa.csv"
$podFile = Join-Path $dir "pods.csv"
"time,hpa,current_pct,target_pct,replicas" | Set-Content $hpaFile
"time,pod,cpu_m,memory_mi" | Set-Content $podFile

while ($true) {
    $t = Get-Date -Format "HH:mm:ss"

    # HPA: current utilisation, target and replica count
    $hpas = kubectl get hpa -n video-app -o json | ConvertFrom-Json
    foreach ($h in $hpas.items) {
        $cur = ($h.status.currentMetrics | Where-Object { $_.resource.name -eq "cpu" }).resource.current.averageUtilization
        $tgt = ($h.spec.metrics | Where-Object { $_.resource.name -eq "cpu" }).resource.target.averageUtilization
        "$t,$($h.metadata.name),$cur,$tgt,$($h.status.currentReplicas)" | Add-Content $hpaFile
    }

    # Pods: CPU and memory per pod
    kubectl top pods -n video-app --no-headers 2>$null | ForEach-Object {
        $p = $_ -split "\s+"
        if ($p.Count -ge 3) {
            "$t,$($p[0]),$($p[1] -replace 'm',''),$($p[2] -replace 'Mi','')" | Add-Content $podFile
        }
    }

    Write-Host "$t recorded"
    Start-Sleep -Seconds 15
}