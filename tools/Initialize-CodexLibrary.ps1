<#
.SYNOPSIS
    Generate machine-local Codex bindings for this copy of the Library.

.DESCRIPTION
    Compatibility entry point for node kernel/src/init.ts --checkout-codex.
    Preserves the deployment arguments and result used by existing callers.
#>
[CmdletBinding()]
param(
    [string]$McpUrl = $env:AI_LIBRARY_MCP_URL,
    [string]$CollectionId = $env:AI_LIBRARY_PROJECT_ID,
    [string]$SharedCollectionRoot = $env:LIBRARY_SHARED_COLLECTION_ROOT,
    [switch]$NoBasicMemory,
    [switch]$Json
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$initializer = Join-Path (Split-Path -Parent $PSScriptRoot) 'kernel/src/init.ts'
$arguments = @('--checkout-codex')
if (-not [string]::IsNullOrWhiteSpace($McpUrl)) { $arguments += @('--mcp-url', $McpUrl) }
if (-not [string]::IsNullOrWhiteSpace($CollectionId)) { $arguments += @('--collection-id', $CollectionId) }
if (-not [string]::IsNullOrWhiteSpace($SharedCollectionRoot)) { $arguments += @('--shared-collection-root', $SharedCollectionRoot) }
if ($NoBasicMemory) { $arguments += '--no-basic-memory' }
$result = & node $initializer @arguments
if ($LASTEXITCODE -ne 0) { throw 'The kernel could not initialize the checkout Codex bindings.' }
if ($Json) { $result }
else { $result | ConvertFrom-Json }
