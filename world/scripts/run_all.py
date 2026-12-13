import subprocess, sys, pathlib
here = pathlib.Path(__file__).parent
for s in ["fetch_osm.py", "fetch_dem.py", "process.py", "preview.py", "textures.py", "build_city.py", "export_web.py"]:
    print("==", s); subprocess.check_call([sys.executable, str(here / s)], cwd=here)
