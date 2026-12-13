PY=.venv/Scripts/python
BLENDER="C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
fetch:    ; $(PY) scripts/fetch_osm.py
dem:      ; $(PY) scripts/fetch_dem.py
process:  ; $(PY) scripts/process.py
preview:  ; $(PY) scripts/preview.py
textures: ; $(PY) scripts/textures.py
city:     ; $(PY) scripts/build_city.py
web:      ; $(PY) scripts/export_web.py
chunk:    ; $(PY) scripts/build_city.py --chunk && $(PY) scripts/export_web.py --chunk
render:   ; $(BLENDER) -b --factory-startup -P blender/render.py -- data/renders hero:2560x1440:200 aerial:2560x1440:128 street:2560x1440:160
plates:   ; $(BLENDER) -b --factory-startup -P blender/render.py -- data/renders plates
all: fetch dem process preview textures city web
