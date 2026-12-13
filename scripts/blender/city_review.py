# executed from city.py: the three contract viewpoints with moon + night lighting
sc = setup_render(1280, 720, 24)
sc.view_settings.view_transform = "Standard"
night_world(fog=0.0)
add_moon()
night_lights()
for nm, loc, tgt, lens in (("city_view1", (0, 220, 900), (0, 80, 0), 22),
                           ("city_view2", (60, 90, 380), (20, 30, 140), 22),
                           ("city_view3", (0, 6, 40), (0, 40, -400), 20)):
    for o in list(bpy.data.objects):
        if o.type == "CAMERA":
            bpy.data.objects.remove(o)
    add_camera(loc, tgt, lens, clip=(0.5, 6000))
    render_to(os.path.join(SCRATCH, nm + ".png"))
