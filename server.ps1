$port = 5500
$types = @{ '.html' = 'text/html'; '.js' = 'text/javascript'; '.css' = 'text/css' }

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Write-Host "BudgetBuddy is running at http://localhost:$port - close this window to stop it."
Start-Process "http://localhost:$port/index.html"

while ($listener.IsListening) {
    $context = $listener.GetContext()
    $response = $context.Response
    $file = Join-Path $PSScriptRoot $context.Request.Url.AbsolutePath

    if (Test-Path $file -PathType Leaf) {
        $bytes = [IO.File]::ReadAllBytes($file)
        $response.ContentType = $types[[IO.Path]::GetExtension($file)]
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
    }
    else {
        $response.StatusCode = 404
    }
    $response.Close()
}