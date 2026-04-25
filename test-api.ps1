$body = @{
    source = "email"
    sender = "Ahmad"
    content = "Container X772 held at customs Port Klang"
} | ConvertTo-Json

$response = Invoke-RestMethod -Uri "http://localhost:3000/api/ingest" -Method POST -ContentType "application/json" -Body $body
$response