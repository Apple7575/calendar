param([switch]$CpuSlotApproved)

$ErrorActionPreference = 'Stop'
if (-not $CpuSlotApproved) { throw 'Root CPU slot approval is required before running tsc or Jest.' }
$taskRoot = Split-Path -Parent $PSScriptRoot
$resultRoot = Join-Path $taskRoot ('docs/animal-intake-20261112/check-runs/' + (Get-Date -Format 'yyyyMMddTHHmmss'))
New-Item -ItemType Directory -Path $resultRoot -Force | Out-Null
Push-Location $taskRoot
try {
    # Jest writes successful summaries to stderr; capture them without treating them as a PowerShell failure.
    $ErrorActionPreference = 'Continue'
    $output = & npm.cmd run typecheck 2>&1
    $status = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    $output | Out-File (Join-Path $resultRoot 'typecheck.log') -Encoding utf8
    $output | Write-Output
    if ($status -ne 0) { throw "Typecheck failed: $status. Related tests were not started." }

    $testFiles = @(
        'src/__tests__/animalRuntime.test.ts',
        'src/__tests__/animalExpandedRuntime.test.ts',
        'src/__tests__/animalPresentation.test.ts',
        'src/__tests__/animalCast.test.ts',
        'src/__tests__/animalIdleMotion.test.ts',
        'src/__tests__/animalMascotBlackCat.test.ts'
    )
    $ErrorActionPreference = 'Continue'
    $output = & npm.cmd test -- --runInBand --coverage=false --watch=false --runTestsByPath @testFiles 2>&1
    $status = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    $output | Out-File (Join-Path $resultRoot 'related-jest.log') -Encoding utf8
    $output | Write-Output
    if ($status -ne 0) { throw "Related Jest failed: $status." }

    $ErrorActionPreference = 'Continue'
    $output = & node --test scripts/approved-friends-approval.test.cjs scripts/idle-highlight-approval.test.cjs 2>&1
    $status = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    $output | Out-File (Join-Path $resultRoot 'approval-regressions.log') -Encoding utf8
    $output | Write-Output
    if ($status -ne 0) { throw "Approval regression tests failed: $status." }
    Write-Output "Check outputs: $resultRoot. Read all results before any commit."
} finally {
    Pop-Location
}
