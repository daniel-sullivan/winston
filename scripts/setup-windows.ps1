#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Sets up Windows development environment for Winston NVR.

.DESCRIPTION
    Installs Chocolatey (if needed), Go, Docker Desktop, and Make.
    After running, restart your terminal and run 'make install-tools'.
#>

$ErrorActionPreference = "Stop"

function Write-Step {
    param([string]$Message)
    Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Test-Command {
    param([string]$Command)
    $null = Get-Command $Command -ErrorAction SilentlyContinue
    return $?
}

# Check if running as admin
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "This script requires administrator privileges. Please run as Administrator." -ForegroundColor Red
    exit 1
}

# Install Chocolatey if not present
if (-not (Test-Command "choco")) {
    Write-Step "Installing Chocolatey..."
    Set-ExecutionPolicy Bypass -Scope Process -Force
    [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
    Invoke-Expression ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

    # Refresh environment
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
} else {
    Write-Step "Chocolatey already installed"
}

# Install Go
if (-not (Test-Command "go")) {
    Write-Step "Installing Go..."
    choco install golang -y
} else {
    Write-Host "Go already installed: $(go version)"
}

# Install Make
if (-not (Test-Command "make")) {
    Write-Step "Installing Make..."
    choco install make -y
} else {
    Write-Host "Make already installed: $(make --version | Select-Object -First 1)"
}

# Install Docker Desktop
if (-not (Test-Command "docker")) {
    Write-Step "Installing Docker Desktop..."
    choco install docker-desktop -y
    Write-Host "`nDocker Desktop installed. You may need to:" -ForegroundColor Yellow
    Write-Host "  1. Restart your computer" -ForegroundColor Yellow
    Write-Host "  2. Launch Docker Desktop and complete setup" -ForegroundColor Yellow
} else {
    Write-Host "Docker already installed: $(docker --version)"
}

Write-Step "Setup complete!"
Write-Host @"

Next steps:
  1. Restart your terminal (or computer if Docker was just installed)
  2. Ensure Docker Desktop is running
  3. Run: make install-tools
  4. Run: copy .env.example .env
  5. Run: docker-compose up -d
  6. Run: make migrate-up

"@ -ForegroundColor Green
