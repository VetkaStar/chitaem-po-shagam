param([ValidateSet('dev','check','build','publish')][string]$Action='dev')
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$node=Join-Path $projectRoot '.local/node/bin/node.exe'
if (-not (Test-Path -LiteralPath $node)) { $node='node' }
function Run-Node([string[]]$Arguments) {
 & $node @Arguments
 if ($LASTEXITCODE) { throw "Command failed: $Arguments" }
}
switch ($Action) {
 'dev' { Run-Node @('node_modules/vite/bin/vite.js','--config','vite.pages.config.ts','--host','127.0.0.1','--port','3024') }
 'build' { Run-Node @('node_modules/vite/bin/vite.js','build','--config','vite.pages.config.ts') }
 'check' {
  $pnpm = '.local/pnpm/package/bin/pnpm.cjs'
  if ($node -ne 'node') { $env:PATH = (Split-Path $node -Parent) + ';' + $env:PATH }
  foreach ($part in @('test','lint','test:styles','typecheck','build:pages')) {
   if (Test-Path -LiteralPath $pnpm) { Run-Node @($pnpm,'run',$part) }
   else {
    & pnpm run $part
    if ($LASTEXITCODE) { throw "Check failed: $part" }
   }
  }
 }
 'publish' {
  $remote = 'https://github.com/VetkaStar/chitaem-po-shagam.git'
  $branch = 'refs/heads/new-design'
  $changes = git status --porcelain
  if ($LASTEXITCODE -or $changes) { throw 'Commit or set aside local changes before publishing.' }
  $candidate = git rev-parse --verify HEAD
  if ($LASTEXITCODE) { throw 'No revision selected.' }
  git fetch --no-tags $remote $branch
  if ($LASTEXITCODE) { throw 'Unable to verify the published branch.' }
  git merge-base --is-ancestor FETCH_HEAD $candidate
  if ($LASTEXITCODE) { throw 'Review the newer remote commits before publishing.' }
  git push $remote "${candidate}:$branch"
  if ($LASTEXITCODE) { throw 'Publication failed' }
 }
}


