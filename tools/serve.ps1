# Kleiner Webserver zum Testen auf diesem PC (nur localhost, ohne Installation).
# Start: powershell -ExecutionPolicy Bypass -File tools\serve.ps1
param([int]$Port = 8123)
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.webp' = 'image/webp' }
$srv = New-Object System.Net.HttpListener
$srv.Prefixes.Add("http://localhost:$Port/")
$srv.Start()
Write-Host "Bereit: http://localhost:$Port/public/  (Tests: http://localhost:$Port/test/)"
while ($srv.IsListening) {
  $c = $srv.GetContext(); $r = $c.Response
  try {
    $rel = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if ($rel -eq '') { $r.Redirect('/public/'); continue }
    if ($rel.EndsWith('/')) { $rel += 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    $r.Headers.Add('Cache-Control', 'no-store')
    if ($file.StartsWith($root + '\') -and [IO.File]::Exists($file)) {
      $b = [IO.File]::ReadAllBytes($file)
      $type = $types[[IO.Path]::GetExtension($file).ToLower()]
      if ($type) { $r.ContentType = $type } else { $r.ContentType = 'application/octet-stream' }
      $r.ContentLength64 = $b.Length; $r.OutputStream.Write($b, 0, $b.Length)
    } else { $r.StatusCode = 404 }
  } catch { try { $r.StatusCode = 500 } catch { } }
  finally { try { $r.Close() } catch { } }
}
