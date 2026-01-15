# Setup script to install protoc and protoc-gen-grpc-web on Windows

Write-Host "Installing Protocol Buffers compiler (protoc)..."

# Download protoc for Windows
$protocVersion = "29.3"
$protocUrl = "https://github.com/protocolbuffers/protobuf/releases/download/v$protocVersion/protoc-$protocVersion-win64.zip"
$protocZip = "$env:TEMP\protoc-$protocVersion-win64.zip"
$protocDir = "$env:USERPROFILE\protoc"

# Download protoc
Write-Host "Downloading protoc from $protocUrl..."
Invoke-WebRequest -Uri $protocUrl -OutFile $protocZip

# Extract protoc
Write-Host "Extracting protoc to $protocDir..."
if (Test-Path $protocDir) {
    Remove-Item $protocDir -Recurse -Force
}
Expand-Archive -Path $protocZip -DestinationPath $protocDir -Force

# Add protoc to PATH for this session
$env:PATH += ";$protocDir\bin"

Write-Host "protoc installed successfully. Version:"
& "$protocDir\bin\protoc.exe" --version

# Download protoc-gen-grpc-web
Write-Host "Installing protoc-gen-grpc-web..."
$grpcWebVersion = "1.5.0"
$grpcWebUrl = "https://github.com/grpc/grpc-web/releases/download/$grpcWebVersion/protoc-gen-grpc-web-$grpcWebVersion-windows-x86_64.exe"
$grpcWebPath = "$protocDir\bin\protoc-gen-grpc-web.exe"

Write-Host "Downloading protoc-gen-grpc-web from $grpcWebUrl..."
Invoke-WebRequest -Uri $grpcWebUrl -OutFile $grpcWebPath

Write-Host "protoc-gen-grpc-web installed successfully."

# Download protoc-gen-js (for JavaScript/TypeScript support)
Write-Host "Installing protoc-gen-js..."
$jsPluginVersion = "3.21.2"
$jsPluginUrl = "https://github.com/protocolbuffers/protobuf-javascript/releases/download/v$jsPluginVersion/protobuf-javascript-$jsPluginVersion-win64.zip"
$jsPluginZip = "$env:TEMP\protobuf-javascript-$jsPluginVersion-win64.zip"
$jsPluginDir = "$env:TEMP\protobuf-javascript-$jsPluginVersion"

Write-Host "Downloading protoc-gen-js from $jsPluginUrl..."
Invoke-WebRequest -Uri $jsPluginUrl -OutFile $jsPluginZip

Write-Host "Extracting protoc-gen-js..."
if (Test-Path $jsPluginDir) {
    Remove-Item $jsPluginDir -Recurse -Force
}
Expand-Archive -Path $jsPluginZip -DestinationPath $jsPluginDir -Force

# Copy protoc-gen-js to protoc bin directory
Copy-Item "$jsPluginDir\bin\protoc-gen-js.exe" "$protocDir\bin\" -Force

Write-Host "protoc-gen-js installed successfully."

Write-Host ""
Write-Host "Installation complete!"
Write-Host "NOTE: Add '$protocDir\bin' to your system PATH environment variable to make protoc available permanently."
Write-Host "You can do this through System Properties > Environment Variables or by running:"
Write-Host "[Environment]::SetEnvironmentVariable('PATH', [Environment]::GetEnvironmentVariable('PATH', 'User') + ';$protocDir\bin', 'User')"
