# Usage: powershell world/run.ps1   (creates venv if missing, runs all stages 2-5)
$w = $PSScriptRoot
if (-not (Test-Path "$w/.venv")) { python -m venv "$w/.venv"; & "$w/.venv/Scripts/python" -m pip install requests pyyaml shapely pyproj numpy matplotlib scipy trimesh }
& "$w/.venv/Scripts/python" "$w/scripts/run_all.py"
