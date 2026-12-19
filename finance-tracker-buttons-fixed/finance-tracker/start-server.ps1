$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$port = 8766
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
try { $listener.Start() } catch {
  Write-Host "Не удалось запустить локальный сервер на порту $port." -ForegroundColor Red
  Write-Host 'Возможно, приложение уже запущено. Закройте другое окно и повторите запуск.'
  Read-Host 'Нажмите Enter для закрытия'; exit 1
}
$url = "http://127.0.0.1:$port/"
Write-Host "Система учёта личных финансов запущена: $url" -ForegroundColor Green
Write-Host 'Для остановки нажмите Ctrl+C в этом окне.'
Start-Sleep -Milliseconds 400
Start-Process $url
$mime = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png' }
try {
 while ($listener.Active) {
  $client = $listener.AcceptTcpClient()
  try {
   $stream = $client.GetStream(); $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
   $requestLine = $reader.ReadLine(); if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }
   while ($true) { $line = $reader.ReadLine(); if ([string]::IsNullOrEmpty($line)) { break } }
   $parts = $requestLine.Split(' '); $method = $parts[0]
   $requestPath = [System.Uri]::UnescapeDataString(($parts[1] -split '\?')[0]); if ($requestPath -eq '/') { $requestPath = '/index.html' }
   $relative = $requestPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
   $filePath = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
   $prefix = $root.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
   if (-not $filePath.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase) -and $filePath -ne (Join-Path $root 'index.html')) { $status='403 Forbidden'; $body=[Text.Encoding]::UTF8.GetBytes('Forbidden'); $contentType='text/plain; charset=utf-8' }
   elseif (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) { $status='404 Not Found'; $body=[Text.Encoding]::UTF8.GetBytes('Not Found'); $contentType='text/plain; charset=utf-8' }
   else { $status='200 OK'; $body=[IO.File]::ReadAllBytes($filePath); $extension=[IO.Path]::GetExtension($filePath).ToLowerInvariant(); $contentType=$mime[$extension]; if (-not $contentType) { $contentType='application/octet-stream' } }
   if ($method -eq 'HEAD') { $body=[byte[]]@() }
   $header="HTTP/1.1 $status`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
   $headerBytes=[Text.Encoding]::ASCII.GetBytes($header); $stream.Write($headerBytes,0,$headerBytes.Length); if ($body.Length -gt 0) { $stream.Write($body,0,$body.Length) }; $stream.Flush()
  } catch { } finally { $client.Close() }
 }
} finally { $listener.Stop() }
