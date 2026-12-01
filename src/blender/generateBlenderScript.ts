export function generateBlenderPythonScript(): string {
  return `"""
MOUNTAIN GUARD — STREAM FAIR 2026
Complete Blender 4.x Python (bpy) Scene Generator
A Smart Blind-Turn Mountain Road Safety System (180 cm x 120 cm x 8 cm Tabletop Diorama)

Run inside Blender:
1. Open Blender 4.x -> Scripting workspace
2. Open or paste this file -> Run Script
3. Switch to Camera 1 ('Camera_1_Main_Exhibition') and press F12 to render in Cycles (1920x1080, 128 samples, AgX)
"""

import bpy
import bmesh
import math
import random
from mathutils import Vector, Euler

# ---------------------------------------------------------------------------
# 1. CLEAN SCENE & SETUP CYCLES + COLOR MANAGEMENT
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 128
scene.cycles.use_denoising = True
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
scene.view_settings.look = 'Medium High Contrast'

# Dark studio world background
world = bpy.data.worlds.new("Studio_World")
scene.world = world
world.use_nodes = True
bg_node = world.node_tree.nodes.get("Background")
if bg_node:
    bg_node.inputs[0].default_value = (0.028, 0.034, 0.048, 1.0)
    bg_node.inputs[1].default_value = 0.65

# ---------------------------------------------------------------------------
# 2. CREATE ALL 10 REQUIRED COLLECTIONS
# ---------------------------------------------------------------------------
COLLECTION_NAMES = [
    "Mountain Terrain",
    "Road System",
    "Vehicles",
    "Road A Electronics",
    "Road B Electronics",
    "Warning Signs",
    "Detection Waves",
    "Exhibition Base",
    "Information Panels",
    "Lighting and Cameras",
]

collections = {}
for cname in COLLECTION_NAMES:
    col = bpy.data.collections.new(cname)
    scene.collection.children.link(col)
    collections[cname] = col


def link_obj(obj, col_name):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collections[col_name].objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# 3. PBR MATERIALS LIBRARY
# ---------------------------------------------------------------------------
def make_pbr_mat(name, base_color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0, transmission=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if transmission > 0 and "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


mat_charcoal = make_pbr_mat("Mat_Base_Charcoal", (0.035, 0.042, 0.055), roughness=0.72, metallic=0.12)
mat_metal_trim = make_pbr_mat("Mat_Brushed_Metal", (0.62, 0.66, 0.72), roughness=0.25, metallic=0.92)
mat_asphalt = make_pbr_mat("Mat_Dark_Asphalt", (0.045, 0.048, 0.055), roughness=0.86, metallic=0.02)
mat_yellow_line = make_pbr_mat("Mat_Yellow_Safety", (0.85, 0.62, 0.04), roughness=0.45)
mat_white_line = make_pbr_mat("Mat_White_Marking", (0.88, 0.90, 0.92), roughness=0.48)
mat_blue_car = make_pbr_mat("Mat_Car_Blue", (0.04, 0.18, 0.72), roughness=0.18, metallic=0.35)
mat_red_car = make_pbr_mat("Mat_Car_Red", (0.72, 0.05, 0.06), roughness=0.18, metallic=0.35)
mat_rubber = make_pbr_mat("Mat_Rubber_Tire", (0.025, 0.025, 0.03), roughness=0.88)
mat_glass = make_pbr_mat("Mat_Car_Glass", (0.08, 0.12, 0.16), roughness=0.05, transmission=0.65)
mat_headlight = make_pbr_mat("Mat_Headlight_Glow", (1.0, 0.95, 0.75), roughness=0.1, emission=(1.0, 0.95, 0.75), emission_strength=6.0)
mat_pcb_blue = make_pbr_mat("Mat_Arduino_PCB", (0.02, 0.24, 0.36), roughness=0.42, metallic=0.12)
mat_silver = make_pbr_mat("Mat_Silver_Metal", (0.82, 0.85, 0.88), roughness=0.22, metallic=0.9)
mat_buzzer = make_pbr_mat("Mat_Buzzer_Black", (0.02, 0.022, 0.026), roughness=0.55)
mat_led_red = make_pbr_mat("Mat_LED_Red_Active", (0.95, 0.06, 0.06), roughness=0.15, emission=(1.0, 0.08, 0.08), emission_strength=8.5)
mat_acrylic = make_pbr_mat("Mat_Clear_Acrylic", (0.85, 0.93, 1.0), roughness=0.06, transmission=0.9)
mat_wave_cyan = make_pbr_mat("Mat_Ultrasonic_Cyan", (0.12, 0.82, 0.96), roughness=0.2, emission=(0.12, 0.82, 0.96), emission_strength=3.5, transmission=0.6)
mat_pine = make_pbr_mat("Mat_Conifer_Green", (0.05, 0.18, 0.07), roughness=0.85)
mat_trunk = make_pbr_mat("Mat_Tree_Bark", (0.12, 0.07, 0.04), roughness=0.92)
mat_rock = make_pbr_mat("Mat_Himalayan_Rock", (0.18, 0.20, 0.22), roughness=0.92)
mat_sign_red = make_pbr_mat("Mat_Sign_Red", (0.78, 0.06, 0.06), roughness=0.35)
mat_sign_yellow = make_pbr_mat("Mat_Sign_Yellow", (0.88, 0.68, 0.05), roughness=0.35)

# Procedural Mountain Rock + Soil + Moss Shader
mat_mountain = bpy.data.materials.new("Mat_Himalayan_Terrain")
mat_mountain.use_nodes = True
nodes = mat_mountain.node_tree.nodes
links = mat_mountain.node_tree.links
bsdf_m = nodes.get("Principled BSDF")
bsdf_m.inputs["Roughness"].default_value = 0.92
tex_coord = nodes.new("ShaderNodeTexCoord")
geom = nodes.new("ShaderNodeNewGeometry")
sep_xyz = nodes.new("ShaderNodeSeparateXYZ")
noise = nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 9.0
noise.inputs["Detail"].default_value = 8.0
ramp = nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.35
ramp.color_ramp.elements[0].color = (0.11, 0.08, 0.05, 1.0)  # Soil
e1 = ramp.color_ramp.elements.new(0.55)
e1.color = (0.07, 0.16, 0.06, 1.0)  # Moss & Grass
ramp.color_ramp.elements[2].position = 0.78
ramp.color_ramp.elements[2].color = (0.22, 0.24, 0.26, 1.0)  # Grey Himalayan stone

links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
links.new(ramp.outputs["Color"], bsdf_m.inputs["Base Color"])

# ---------------------------------------------------------------------------
# 4. EXHIBITION BASE (1.80 m x 1.20 m x 0.08 m)
# ---------------------------------------------------------------------------
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))
base = bpy.context.active_object
base.name = "Exhibition_Base_180x120x8cm"
base.scale = (1.80, 1.20, 0.08)
bpy.ops.object.transform_apply(scale=True)
base.data.materials.append(mat_charcoal)
bev = base.modifiers.new("Bevel", 'BEVEL')
bev.width = 0.008
bev.segments = 3
link_obj(base, "Exhibition Base")

# Brushed Metal Corner Details
for sx in (-0.88, 0.88):
    for sy in (-0.58, 0.58):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, sy, 0.0))
        c = bpy.context.active_object
        c.name = f"Base_Corner_Bracket_{sx:.2f}_{sy:.2f}"
        c.scale = (0.06, 0.06, 0.084)
        bpy.ops.object.transform_apply(scale=True)
        c.data.materials.append(mat_metal_trim)
        link_obj(c, "Exhibition Base")

# ---------------------------------------------------------------------------
# 5. ROAD SYSTEM (CONTINUOUS HAIRPIN ROAD CURVE)
# ---------------------------------------------------------------------------
ROAD_PTS = [
    (-0.72, -0.305, 0.058),
    (-0.59, -0.145, 0.092),
    (-0.44,  0.035, 0.150),
    (-0.27,  0.205, 0.208),
    (-0.12,  0.285, 0.238),
    ( 0.00,  0.302, 0.245),  # Hairpin Apex (blind turn)
    ( 0.12,  0.285, 0.238),
    ( 0.27,  0.205, 0.208),
    ( 0.44,  0.035, 0.150),
    ( 0.59, -0.145, 0.092),
    ( 0.72, -0.305, 0.058),
]


def sample_road(t):
    n = len(ROAD_PTS) - 1
    f = max(0.0, min(0.9999, t)) * n
    i = int(f)
    u = f - i
    p0 = Vector(ROAD_PTS[max(0, i - 1)])
    p1 = Vector(ROAD_PTS[i])
    p2 = Vector(ROAD_PTS[min(n, i + 1)])
    p3 = Vector(ROAD_PTS[min(n, i + 2)])
    # Catmull-Rom interpolation
    u2 = u * u
    u3 = u2 * u
    pos = 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * u
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u3
    )
    return pos


curve_data = bpy.data.curves.new("Hairpin_Road_Spline", type='CURVE')
curve_data.dimensions = '3D'
curve_data.resolution_u = 24
spline = curve_data.splines.new('NURBS')
spline.points.add(len(ROAD_PTS) - 1)
for idx, pt in enumerate(ROAD_PTS):
    spline.points[idx].co = (pt[0], pt[1], pt[2], 1.0)
spline.use_endpoint_u = True
curve_data.extrude = 0.06  # 12 cm total width

road_obj = bpy.data.objects.new("Mountain_Hairpin_Road", curve_data)
road_obj.data.materials.append(mat_asphalt)
link_obj(road_obj, "Road System")

# Guardrail posts along outer hairpin
for i in range(18):
    t = 0.12 + 0.76 * (i / 17.0)
    p = sample_road(t)
    p_next = sample_road(min(1.0, t + 0.02))
    tan = (p_next - p).normalized()
    right = Vector((tan.y, -tan.x, 0.0)).normalized()
    post_pos = p - right * 0.065
    bpy.ops.mesh.primitive_cylinder_add(radius=0.003, depth=0.024, location=(post_pos.x, post_pos.y, post_pos.z + 0.012))
    post = bpy.context.active_object
    post.name = f"Guardrail_Post_{i+1:02d}"
    post.data.materials.append(mat_metal_trim)
    link_obj(post, "Road System")

# ---------------------------------------------------------------------------
# 6. MOUNTAIN TERRAIN (SCULPTED + ROAD BED CARVING + CONIFER TREES)
# ---------------------------------------------------------------------------
road_samples = [sample_road(i / 120.0) for i in range(121)]


def terrain_height(x, y):
    # Main Himalayan peaks at back (+Y in Blender top-down)
    d1 = math.hypot((x + 0.24) * 4.2, (y - 0.44) * 5.5)
    d2 = math.hypot((x - 0.31) * 4.4, (y - 0.41) * 5.8)
    d_isl = math.hypot(x * 5.8, (y - 0.035) * 6.2)  # Central blind-turn cliff island
    h = 0.74 * math.exp(-d1 * d1 * 1.15) + 0.62 * math.exp(-d2 * d2 * 1.2) + 0.27 * math.exp(-d_isl * d_isl * 1.45)
    h += 0.03 * math.sin(x * 16.0) * math.cos(y * 14.0)
    raw = 0.04 + h

    # Carve road bed cleanly
    min_d = 99.0
    road_z = 0.04
    for rs in road_samples:
        d = math.hypot(x - rs.x, y - rs.y)
        if d < min_d:
            min_d = d
            road_z = rs.z
    blend = max(0.0, min(1.0, (min_d - 0.068) / 0.095))
    blend = blend * blend * (3.0 - 2.0 * blend)
    return (road_z - 0.003) + (raw - (road_z - 0.003)) * blend


bm = bmesh.new()
nx, ny = 96, 64
x0, x1 = -0.875, 0.875
y0, y1 = -0.335, 0.575
verts_grid = []
for iy in range(ny + 1):
    row = []
    yy = y0 + (y1 - y0) * (iy / ny)
    for ix in range(nx + 1):
        xx = x0 + (x1 - x0) * (ix / nx)
        zz = terrain_height(xx, yy)
        row.append(bm.verts.new((xx, yy, zz)))
    verts_grid.append(row)

for iy in range(ny):
    for ix in range(nx):
        bm.faces.new((
            verts_grid[iy][ix],
            verts_grid[iy][ix + 1],
            verts_grid[iy + 1][ix + 1],
            verts_grid[iy + 1][ix],
        ))

mesh_t = bpy.data.meshes.new("Himalayan_Mountain_Mesh")
bm.to_mesh(mesh_t)
bm.free()
mountain_obj = bpy.data.objects.new("Himalayan_Mountain_Terrain", mesh_t)
mountain_obj.data.materials.append(mat_mountain)
for poly in mountain_obj.data.polygons:
    poly.use_smooth = True
link_obj(mountain_obj, "Mountain Terrain")

# Conifer Pine Trees
random.seed(2026)
for idx in range(65):
    tx = random.uniform(-0.82, 0.82)
    ty = random.uniform(-0.28, 0.52)
    if min(math.hypot(tx - rs.x, ty - rs.y) for rs in road_samples) < 0.115:
        continue
    tz = terrain_height(tx, ty)
    if tz < 0.06 or tz > 0.52:
        continue
    sc = random.uniform(0.75, 1.15)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.004 * sc, depth=0.03 * sc, location=(tx, ty, tz + 0.015 * sc))
    tr = bpy.context.active_object
    tr.name = f"Pine_Trunk_{idx+1:02d}"
    tr.data.materials.append(mat_trunk)
    link_obj(tr, "Mountain Terrain")

    bpy.ops.mesh.primitive_cone_add(radius1=0.024 * sc, depth=0.075 * sc, location=(tx, ty, tz + 0.052 * sc))
    cn = bpy.context.active_object
    cn.name = f"Pine_Canopy_{idx+1:02d}"
    cn.data.materials.append(mat_pine)
    link_obj(cn, "Mountain Terrain")

# ---------------------------------------------------------------------------
# 7. VEHICLES (BLUE CAR ON ROAD A, RED CAR ON ROAD B)
# ---------------------------------------------------------------------------
def build_car(name, car_mat, t_pos, reverse=False):
    p = sample_road(t_pos)
    p2 = sample_road(t_pos + (-0.02 if reverse else 0.02))
    tan = (p2 - p).normalized()
    yaw = math.atan2(tan.y, tan.x)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(p.x, p.y, p.z + 0.014))
    body = bpy.context.active_object
    body.name = name
    body.scale = (0.068, 0.032, 0.016)
    body.rotation_euler = (0.0, 0.0, yaw)
    bpy.ops.object.transform_apply(scale=True)
    body.data.materials.append(car_mat)
    link_obj(body, "Vehicles")

    # Cabin
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(p.x, p.y, p.z + 0.025))
    cab = bpy.context.active_object
    cab.name = f"{name}_Cabin"
    cab.scale = (0.036, 0.026, 0.012)
    cab.rotation_euler = (0.0, 0.0, yaw)
    bpy.ops.object.transform_apply(scale=True)
    cab.data.materials.append(mat_glass)
    link_obj(cab, "Vehicles")

    # Active Headlights
    for side in (-0.010, 0.010):
        fwd = Vector((math.cos(yaw), math.sin(yaw), 0.0))
        rgt = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
        hp = Vector((p.x, p.y, p.z + 0.014)) + fwd * 0.035 + rgt * side
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=hp)
        hl = bpy.context.active_object
        hl.name = f"{name}_Headlight"
        hl.scale = (0.004, 0.006, 0.004)
        hl.rotation_euler = (0.0, 0.0, yaw)
        bpy.ops.object.transform_apply(scale=True)
        hl.data.materials.append(mat_headlight)
        link_obj(hl, "Vehicles")


build_car("Vehicle_1_Blue_Car_RoadA", mat_blue_car, 0.11, reverse=False)
build_car("Vehicle_2_Red_Car_RoadB", mat_red_car, 0.89, reverse=True)

# ---------------------------------------------------------------------------
# 8. ROAD A & ROAD B ELECTRONICS (SEPARATE ARDUINO UNOS + HC-SR04 + LED + BUZZER)
# ---------------------------------------------------------------------------
def build_arduino_and_station(col_name, tag, loc_station, loc_display):
    # Roadside Pole + HC-SR04 + Red LED + Buzzer
    sx, sy, sz = loc_station
    bpy.ops.mesh.primitive_cylinder_add(radius=0.003, depth=0.055, location=(sx, sy, sz + 0.0275))
    pole = bpy.context.active_object
    pole.name = f"{tag}_Station_Pole"
    pole.data.materials.append(mat_metal_trim)
    link_obj(pole, col_name)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, sy, sz + 0.045))
    pcb = bpy.context.active_object
    pcb.name = f"{tag}_HCSR04_PCB"
    pcb.scale = (0.045, 0.004, 0.020)
    bpy.ops.object.transform_apply(scale=True)
    pcb.data.materials.append(mat_pcb_blue)
    link_obj(pcb, col_name)

    for dx in (-0.012, 0.012):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.008, depth=0.012, location=(sx + dx, sy - 0.007, sz + 0.045), rotation=(math.pi / 2, 0, 0))
        tr = bpy.context.active_object
        tr.name = f"{tag}_Transducer"
        tr.data.materials.append(mat_silver)
        link_obj(tr, col_name)

    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.005, location=(sx - 0.018, sy, sz + 0.062))
    led = bpy.context.active_object
    led.name = f"{tag}_Warning_Red_LED"
    led.data.materials.append(mat_led_red)
    link_obj(led, col_name)

    bpy.ops.mesh.primitive_cylinder_add(radius=0.006, depth=0.010, location=(sx + 0.018, sy, sz + 0.062))
    buz = bpy.context.active_object
    buz.name = f"{tag}_Active_Buzzer"
    buz.data.materials.append(mat_buzzer)
    link_obj(buz, col_name)

    # Front Display Control Unit (Separate Arduino UNO + Acrylic Enclosure)
    dx, dy, dz = loc_display
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(dx, dy, dz + 0.003))
    uno = bpy.context.active_object
    uno.name = f"{tag}_Arduino_UNO"
    uno.scale = (0.095, 0.072, 0.004)
    bpy.ops.object.transform_apply(scale=True)
    uno.data.materials.append(mat_pcb_blue)
    link_obj(uno, col_name)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(dx, dy, dz + 0.018))
    enc = bpy.context.active_object
    enc.name = f"{tag}_Acrylic_Enclosure"
    enc.scale = (0.14, 0.10, 0.032)
    bpy.ops.object.transform_apply(scale=True)
    enc.data.materials.append(mat_acrylic)
    link_obj(enc, col_name)


build_arduino_and_station("Road A Electronics", "RoadA", (-0.54, -0.14, 0.092), (-0.58, -0.44, 0.042))
build_arduino_and_station("Road B Electronics", "RoadB", ( 0.54, -0.14, 0.092), ( 0.58, -0.44, 0.042))

# ---------------------------------------------------------------------------
# 9. DETECTION WAVES & WARNING SIGNS & INFORMATION PANELS
# ---------------------------------------------------------------------------
for tag, wx in (("RoadA", -0.58), ("RoadB", 0.58)):
    for wi in range(3):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.025 + wi * 0.018,
            minor_radius=0.0014,
            location=(wx, -0.20 - wi * 0.02, 0.13),
        )
        wave = bpy.context.active_object
        wave.name = f"{tag}_Ultrasonic_Wave_{wi+1}"
        wave.data.materials.append(mat_wave_cyan)
        link_obj(wave, "Detection Waves")

# Hairpin Sign at Central Apex
bpy.ops.mesh.primitive_cylinder_add(radius=0.002, depth=0.065, location=(0.0, 0.24, 0.27))
sp = bpy.context.active_object
sp.name = "Hairpin_Warning_Sign_Pole"
sp.data.materials.append(mat_metal_trim)
link_obj(sp, "Warning Signs")

bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.024, depth=0.003, location=(0.0, 0.24, 0.31), rotation=(math.pi / 2, 0, 0))
sf = bpy.context.active_object
sf.name = "Hairpin_Warning_Sign_Face"
sf.data.materials.append(mat_sign_red)
link_obj(sf, "Warning Signs")

# Front Title Text ("MOUNTAIN GUARD", Subtitle, Tagline)
def add_3d_text(name, text_str, size, loc, rot=(math.pi / 2, 0, 0), col_name="Information Panels"):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t_obj = bpy.context.active_object
    t_obj.name = name
    t_obj.data.body = text_str
    t_obj.data.size = size
    t_obj.data.extrude = 0.002
    t_obj.data.align_x = 'CENTER'
    t_obj.data.materials.append(mat_white_line)
    link_obj(t_obj, col_name)
    return t_obj


add_3d_text("Title_MOUNTAIN_GUARD", "MOUNTAIN GUARD", 0.042, (0.0, -0.605, 0.005))
add_3d_text("Subtitle_Safety_System", "SMART BLIND-TURN MOUNTAIN ROAD SAFETY SYSTEM", 0.016, (0.0, -0.605, -0.020))
add_3d_text("Tagline_Stay_Safe", "SEE AHEAD. STAY SAFE.", 0.018, (0.62, -0.605, 0.002))

# ---------------------------------------------------------------------------
# 10. STUDIO 3-POINT LIGHTING & 3 SAVED CAMERAS
# ---------------------------------------------------------------------------
def add_area_light(name, loc, target, energy, color, size):
    ldata = bpy.data.lights.new(name=name, type='AREA')
    ldata.energy = energy
    ldata.color = color
    ldata.size = size
    lobj = bpy.data.objects.new(name=name, object_data=ldata)
    lobj.location = loc
    direction = Vector(target) - Vector(loc)
    lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    link_obj(lobj, "Lighting and Cameras")


add_area_light("Key_Warm_Softbox", (1.2, -1.3, 1.6), (0.0, 0.0, 0.1), 160.0, (1.0, 0.94, 0.86), 1.4)
add_area_light("Fill_Cool_Softbox", (-1.4, -1.1, 1.0), (0.0, 0.0, 0.1), 75.0, (0.78, 0.88, 1.0), 1.6)
add_area_light("Rim_Backlight", (-0.3, 1.4, 1.1), (0.0, 0.1, 0.2), 95.0, (0.88, 0.94, 1.0), 1.2)


def add_camera(name, loc, target, lens=40.0):
    cdata = bpy.data.cameras.new(name=name)
    cdata.lens = lens
    cobj = bpy.data.objects.new(name=name, object_data=cdata)
    cobj.location = loc
    direction = Vector(target) - Vector(loc)
    cobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    link_obj(cobj, "Lighting and Cameras")
    return cobj


cam1 = add_camera("Camera_1_Main_Exhibition", (0.06, -1.62, 1.14), (0.0, -0.04, 0.15), lens=38.0)
cam2 = add_camera("Camera_2_Top_View", (0.0, -0.08, 2.15), (0.0, -0.02, 0.06), lens=36.0)
cam3 = add_camera("Camera_3_Electronics_CloseUp", (0.0, -1.06, 0.41), (0.0, -0.45, 0.08), lens=42.0)
scene.camera = cam1

print("MOUNTAIN GUARD — STREAM FAIR 2026 Blender scene generated successfully.")
`;
}
