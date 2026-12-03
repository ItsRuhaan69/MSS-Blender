export function generateBlenderPythonScript(): string {
  return `"""
MOUNTAIN GUARD — STREAM FAIR 2026 (AAA PHOTOREALISTIC EDITION)
Complete Blender 4.x Python (bpy) Scene & Interactive Simulation System
Smart Blind-Turn Mountain Road Safety System — Dual-Mountain Continuous Loop

Features built automatically by this script:
- 14 Organized Collections (01 — Main Terrain through 14 — Lighting)
- Two high-resolution jagged Himalayan mountains (Mountain 1 & Mountain 2) with stratified rock, charcoal crevices, granite, sedimentary stone, moss & lichen shaders + fractured boulders
- One continuous closed circular/oval mountain road with weathered asphalt PBR, tire-wear & corrugated W-beam crash barriers
- Organic multi-bough Himalayan forest (Chir Pines, Silver Firs, Bushes, Ferns — zero simple cones) densely screening the blind turn
- Detailed Blue Sedan (Road A) & Red Sedan (Road B) traveling opposite directions
- Exact prototype electronics: Two separate Arduino UNO R3 boards, HC-SR04 sensors, 220-ohm resistors, red LEDs & 5V buzzers
- 7 Photography Cameras + 3 Lighting Modes (DAYLIGHT, OVERCAST, GOLDEN HOUR)
- Interactive Blender Sidebar Panel: "MOUNTAIN GUARD CONTROL CENTER" (Press N in 3D Viewport)
- Cycles 1920x1080, 256 samples, Denoising & AgX Color Management

How to run:
1. Open Blender 4.x -> Scripting workspace -> Open this .py file -> Run Script
2. Press 'N' in the 3D Viewport and open the "Mountain Guard" tab for interactive controls!
"""

import bpy
import bmesh
import math
import os
import random
from mathutils import Vector, Matrix, noise

# ---------------------------------------------------------------------------
# 1. RESET SCENE & CONFIGURE CYCLES RENDERING
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 256
scene.cycles.use_denoising = True
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.frame_start = 1
scene.frame_end = 240

view_transforms = [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items]
scene.view_settings.view_transform = 'AgX' if 'AgX' in view_transforms else 'Filmic'
scene.view_settings.look = 'Medium High Contrast'

# ---------------------------------------------------------------------------
# 2. CREATE ALL 14 COLLECTIONS
# ---------------------------------------------------------------------------
COLLECTION_NAMES = [
    "01 — Main Terrain",
    "02 — Mountain 1",
    "03 — Mountain 2",
    "04 — Circular Road",
    "05 — Vegetation",
    "06 — Guardrails and Signs",
    "07 — Road A System",
    "08 — Road B System",
    "09 — Vehicles",
    "10 — Ultrasonic Waves",
    "11 — Electronics",
    "12 — Dashboard",
    "13 — Cameras",
    "14 — Lighting",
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
# 3. HIGH-DETAIL PROCEDURAL PBR MATERIALS
# ---------------------------------------------------------------------------
def make_pbr_mat(name, base_color, roughness=0.5, metallic=0.0, coat=0.0, emission=None, emission_strength=0.0, transmission=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if transmission > 0 and "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


mat_charcoal = make_pbr_mat("Mat_Base_Matte_Black", (0.025, 0.028, 0.036), roughness=0.76, metallic=0.12)
mat_metal = make_pbr_mat("Mat_Brushed_Aluminum", (0.64, 0.68, 0.74), roughness=0.24, metallic=0.92)
mat_rubber = make_pbr_mat("Mat_Tread_Rubber", (0.020, 0.022, 0.026), roughness=0.88)
mat_glass = make_pbr_mat("Mat_Automotive_Glass", (0.04, 0.07, 0.11), roughness=0.03, coat=1.0, transmission=0.75)
mat_car_blue = make_pbr_mat("Mat_Car_Blue_Metallic", (0.03, 0.16, 0.74), roughness=0.16, metallic=0.52, coat=1.0)
mat_car_red = make_pbr_mat("Mat_Car_Red_Metallic", (0.76, 0.04, 0.05), roughness=0.16, metallic=0.52, coat=1.0)
mat_headlight = make_pbr_mat("Mat_Car_Headlight", (1.0, 0.96, 0.82), roughness=0.08, emission=(1.0, 0.95, 0.78), emission_strength=4.5)
mat_taillight = make_pbr_mat("Mat_Car_Taillight", (0.85, 0.04, 0.04), roughness=0.15, emission=(0.95, 0.05, 0.05), emission_strength=2.2)
mat_pcb_blue = make_pbr_mat("Mat_Arduino_PCB", (0.02, 0.24, 0.36), roughness=0.38, metallic=0.14)
mat_silver = make_pbr_mat("Mat_Silver_Metal", (0.82, 0.85, 0.88), roughness=0.20, metallic=0.92)
mat_ic_black = make_pbr_mat("Mat_IC_Epoxy", (0.018, 0.020, 0.024), roughness=0.45)
mat_resistor = make_pbr_mat("Mat_Resistor_220", (0.76, 0.65, 0.45), roughness=0.52)
mat_led_a = make_pbr_mat("Mat_LED_RoadA", (0.85, 0.04, 0.04), roughness=0.10, coat=1.0, emission=(1.0, 0.07, 0.07), emission_strength=6.0)
mat_led_b = make_pbr_mat("Mat_LED_RoadB", (0.85, 0.04, 0.04), roughness=0.10, coat=1.0, emission=(1.0, 0.07, 0.07), emission_strength=6.0)
mat_acrylic = make_pbr_mat("Mat_Clear_Acrylic", (0.85, 0.93, 1.0), roughness=0.05, transmission=0.92)
mat_wave_cyan = make_pbr_mat("Mat_Ultrasonic_Wave", (0.14, 0.76, 0.98), roughness=0.18, emission=(0.14, 0.78, 1.0), emission_strength=2.8, transmission=0.65)
mat_pine = make_pbr_mat("Mat_Chir_Pine_Foliage", (0.045, 0.16, 0.055), roughness=0.86)
mat_fir = make_pbr_mat("Mat_Silver_Fir_Foliage", (0.032, 0.125, 0.048), roughness=0.88)
mat_bush = make_pbr_mat("Mat_Alpine_Shrub", (0.055, 0.15, 0.050), roughness=0.89)
mat_bark = make_pbr_mat("Mat_Tree_Bark", (0.11, 0.065, 0.035), roughness=0.95)
mat_rock_granite = make_pbr_mat("Mat_Boulder_Granite", (0.20, 0.22, 0.24), roughness=0.92)
mat_rock_charcoal = make_pbr_mat("Mat_Boulder_Charcoal", (0.09, 0.10, 0.12), roughness=0.90)
mat_rock_sediment = make_pbr_mat("Mat_Boulder_Sediment", (0.19, 0.14, 0.10), roughness=0.95)
mat_sign_red = make_pbr_mat("Mat_Sign_Red", (0.80, 0.06, 0.06), roughness=0.35)
mat_white = make_pbr_mat("Mat_White_Text", (0.92, 0.94, 0.96), roughness=0.4)
mat_dash_bg = make_pbr_mat("Mat_Dashboard_Screen", (0.015, 0.022, 0.038), roughness=0.22)

# Multi-Layer Procedural Himalayan Mountain Shader (Slope-Driven Rock, Strata, Soil, Moss & Crevice Bump)
mat_terrain = bpy.data.materials.new("Mat_Himalayan_Geology_PBR")
mat_terrain.use_nodes = True
tn = mat_terrain.node_tree.nodes
tl = mat_terrain.node_tree.links
t_bsdf = tn.get("Principled BSDF")
t_bsdf.inputs["Roughness"].default_value = 0.94
t_coord = tn.new("ShaderNodeTexCoord")
t_geom = tn.new("ShaderNodeNewGeometry")
t_sep = tn.new("ShaderNodeSeparateXYZ")
t_noise_macro = tn.new("ShaderNodeTexNoise")
t_noise_macro.inputs["Scale"].default_value = 14.0
t_noise_macro.inputs["Detail"].default_value = 12.0
t_noise_macro.inputs["Roughness"].default_value = 0.68
t_vor = tn.new("ShaderNodeTexVoronoi")
t_vor.feature = 'DISTANCE_TO_EDGE'
t_vor.inputs["Scale"].default_value = 18.0
t_mix_val = tn.new("ShaderNodeMath")
t_mix_val.operation = 'MULTIPLY_ADD'
t_mix_val.inputs[1].default_value = 0.65
t_ramp = tn.new("ShaderNodeValToRGB")
t_ramp.color_ramp.elements[0].position = 0.25
t_ramp.color_ramp.elements[0].color = (0.065, 0.048, 0.032, 1.0)  # Forest soil & mud
e_moss = t_ramp.color_ramp.elements.new(0.42)
e_moss.color = (0.045, 0.135, 0.040, 1.0)  # Alpine moss & grass
e_sed = t_ramp.color_ramp.elements.new(0.58)
e_sed.color = (0.16, 0.125, 0.095, 1.0)  # Brown sedimentary stone
e_gran = t_ramp.color_ramp.elements.new(0.75)
e_gran.color = (0.20, 0.22, 0.25, 1.0)  # Weathered grey granite
t_ramp.color_ramp.elements[-1].position = 0.90
t_ramp.color_ramp.elements[-1].color = (0.30, 0.32, 0.35, 1.0)  # Light exposed rock
t_bump = tn.new("ShaderNodeBump")
t_bump.inputs["Strength"].default_value = 0.55

tl.new(t_coord.outputs["Object"], t_noise_macro.inputs["Vector"])
tl.new(t_coord.outputs["Object"], t_vor.inputs["Vector"])
tl.new(t_geom.outputs["Normal"], t_sep.inputs["Vector"])
tl.new(t_noise_macro.outputs["Fac"], t_mix_val.inputs[0])
tl.new(t_vor.outputs["Distance"], t_mix_val.inputs[2])
tl.new(t_mix_val.outputs["Value"], t_ramp.inputs["Fac"])
tl.new(t_ramp.outputs["Color"], t_bsdf.inputs["Base Color"])
tl.new(t_mix_val.outputs["Value"], t_bump.inputs["Height"])
tl.new(t_bump.outputs["Normal"], t_bsdf.inputs["Normal"])

# Weathered Aggregate Asphalt Shader
mat_asphalt = bpy.data.materials.new("Mat_Weathered_Asphalt_PBR")
mat_asphalt.use_nodes = True
an = mat_asphalt.node_tree.nodes
al = mat_asphalt.node_tree.links
a_bsdf = an.get("Principled BSDF")
a_bsdf.inputs["Roughness"].default_value = 0.88
a_coord = an.new("ShaderNodeTexCoord")
a_noise = an.new("ShaderNodeTexNoise")
a_noise.inputs["Scale"].default_value = 75.0
a_noise.inputs["Detail"].default_value = 10.0
a_ramp = an.new("ShaderNodeValToRGB")
a_ramp.color_ramp.elements[0].color = (0.030, 0.033, 0.038, 1.0)
a_ramp.color_ramp.elements[1].color = (0.068, 0.072, 0.080, 1.0)
a_bump = an.new("ShaderNodeBump")
a_bump.inputs["Strength"].default_value = 0.25
al.new(a_coord.outputs["Object"], a_noise.inputs["Vector"])
al.new(a_noise.outputs["Fac"], a_ramp.inputs["Fac"])
al.new(a_ramp.outputs["Color"], a_bsdf.inputs["Base Color"])
al.new(a_noise.outputs["Fac"], a_bump.inputs["Height"])
al.new(a_bump.outputs["Normal"], a_bsdf.inputs["Normal"])

# ---------------------------------------------------------------------------
# 4. CONTINUOUS CIRCULAR ROAD & W-BEAM BARRIERS
# ---------------------------------------------------------------------------
LOOP_PTS = [
    ( 0.000, -0.048, 0.128),
    ( 0.155, -0.165, 0.106),
    ( 0.355, -0.242, 0.084),
    ( 0.585, -0.205, 0.096),
    ( 0.735, -0.035, 0.138),
    ( 0.715,  0.205, 0.192),
    ( 0.495,  0.395, 0.228),
    ( 0.225,  0.435, 0.242),
    ( 0.000,  0.372, 0.212),
    (-0.225,  0.435, 0.242),
    (-0.495,  0.395, 0.228),
    (-0.715,  0.205, 0.192),
    (-0.735, -0.035, 0.138),
    (-0.585, -0.205, 0.096),
    (-0.355, -0.242, 0.084),
    (-0.155, -0.165, 0.106),
]


def sample_loop(t):
    t = t % 1.0
    n = len(LOOP_PTS)
    f = t * n
    i = int(f)
    u = f - i
    p0 = Vector(LOOP_PTS[(i - 1) % n])
    p1 = Vector(LOOP_PTS[i % n])
    p2 = Vector(LOOP_PTS[(i + 1) % n])
    p3 = Vector(LOOP_PTS[(i + 2) % n])
    u2 = u * u
    u3 = u2 * u
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * u
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u3
    )


def loop_frame(t):
    p = sample_loop(t)
    p_next = sample_loop(t + 0.005)
    tan = (p_next - p).normalized()
    up = Vector((0.0, 0.0, 1.0))
    right = tan.cross(up).normalized()
    return p, tan, right, up


loop_samples = [sample_loop(i / 260.0) for i in range(260)]

bm_road = bmesh.new()
road_segs = 220
half_w = 0.058
left_verts, right_verts = [], []
for i in range(road_segs):
    p, tan, right, _ = loop_frame(i / road_segs)
    lv = bm_road.verts.new(p - right * half_w + Vector((0, 0, 0.002)))
    rv = bm_road.verts.new(p + right * half_w + Vector((0, 0, 0.002)))
    left_verts.append(lv)
    right_verts.append(rv)
for i in range(road_segs):
    ni = (i + 1) % road_segs
    bm_road.faces.new((left_verts[i], right_verts[i], right_verts[ni], left_verts[ni]))

road_mesh = bpy.data.meshes.new("Continuous_Circular_Road_Mesh")
bm_road.to_mesh(road_mesh)
bm_road.free()
road_obj = bpy.data.objects.new("Continuous_Circular_Road", road_mesh)
road_obj.data.materials.append(mat_asphalt)
solid = road_obj.modifiers.new("Road_Thickness", 'SOLIDIFY')
solid.thickness = 0.012
link_obj(road_obj, "04 — Circular Road")

# ---------------------------------------------------------------------------
# 5. EXHIBITION BASE & HIGH-RES JAGGED HIMALAYAN MOUNTAINS + BOULDERS
# ---------------------------------------------------------------------------
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))
base = bpy.context.active_object
base.name = "Exhibition_Base_180x120x8cm"
base.scale = (1.80, 1.20, 0.08)
bpy.ops.object.transform_apply(scale=True)
base.data.materials.append(mat_charcoal)
bev = base.modifiers.new("Base_Bevel", 'BEVEL')
bev.width = 0.012
bev.segments = 4
link_obj(base, "01 — Main Terrain")

for sx in (-0.88, 0.88):
    for sy in (-0.58, 0.58):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, sy, 0.0))
        br = bpy.context.active_object
        br.name = f"Base_Aluminum_Corner_{sx:.2f}_{sy:.2f}"
        br.scale = (0.065, 0.065, 0.084)
        bpy.ops.object.transform_apply(scale=True)
        br.data.materials.append(mat_metal)
        link_obj(br, "01 — Main Terrain")


def road_clearance(x, y):
    min_d = 99.0
    rz = 0.04
    for rs in loop_samples:
        d = math.hypot(x - rs.x, y - rs.y)
        if d < min_d:
            min_d = d
            rz = rs.z
    return min_d, rz


def ridged(x, y, scale=1.0, octaves=4):
    val = 0.0
    amp = 0.5
    freq = scale
    for _ in range(octaves):
        n = 1.0 - abs(noise.noise(Vector((x * freq, y * freq, 1.3))))
        val += amp * (n * n)
        freq *= 2.15
        amp *= 0.5
    return val


def valley_z(x, y):
    d_spur = math.hypot(x * 7.2, (y - 0.085) * 8.2)
    spur = 0.198 * math.exp(-d_spur * d_spur * 1.52)
    crag = ridged(x + 1.2, y - 0.7, scale=4.5, octaves=4)
    raw = 0.042 + spur + (crag - 0.35) * 0.055
    dist, rz = road_clearance(x, y)
    blend = max(0.0, min(1.0, (dist - 0.066) / 0.090))
    blend = blend * blend * (3.0 - 2.0 * blend)
    return (rz - 0.004) + (raw - (rz - 0.004)) * blend


def mountain1_z(x, y):
    dx, dy = x + 0.345, y - 0.135
    d_main = math.hypot(dx * 4.4, dy * 5.6)
    d_sub = math.hypot((dx + 0.09) * 5.5, (dy + 0.06) * 6.2)
    core = 0.575 * math.exp(-d_main * d_main * 1.15) + 0.22 * math.exp(-d_sub * d_sub * 1.45)
    crags = ridged(x + 2.1, y - 3.4, scale=10.5, octaves=5)
    strata = math.sin(core * 38.0 + crags * 2.2) * 0.009
    peak = core + (crags - 0.35) * (0.03 + core * 0.30) + strata
    dist, _ = road_clearance(x, y)
    safe = max(0.0, min(1.0, (dist - 0.074) / 0.062))
    return max(0.0, peak * safe)


def mountain2_z(x, y):
    dx, dy = x - 0.345, y - 0.135
    d_main = math.hypot(dx * 4.7, dy * 5.1)
    d_spur = math.hypot((dx - 0.09) * 5.8, (dy - 0.06) * 5.8)
    core = 0.535 * math.exp(-d_main * d_main * 1.18) + 0.24 * math.exp(-d_spur * d_spur * 1.35)
    crags = ridged(x - 4.3, y + 5.1, scale=11.2, octaves=5)
    strata = math.sin(core * 42.0 + crags * 2.4) * 0.011
    peak = core + (crags - 0.35) * (0.03 + core * 0.31) + strata
    dist, _ = road_clearance(x, y)
    safe = max(0.0, min(1.0, (dist - 0.074) / 0.062))
    return max(0.0, peak * safe)


def build_grid_mesh(name, col_name, x0, x1, y0, y1, nx, ny, z_fn):
    bm = bmesh.new()
    grid = []
    for iy in range(ny + 1):
        row = []
        yy = y0 + (y1 - y0) * (iy / ny)
        for ix in range(nx + 1):
            xx = x0 + (x1 - x0) * (ix / nx)
            row.append(bm.verts.new((xx, yy, z_fn(xx, yy))))
        grid.append(row)
    for iy in range(ny):
        for ix in range(nx):
            bm.faces.new((grid[iy][ix], grid[iy][ix + 1], grid[iy + 1][ix + 1], grid[iy + 1][ix]))
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_terrain)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    link_obj(obj, col_name)
    return obj


build_grid_mesh("Himalayan_Valley_Terrain", "01 — Main Terrain", -0.875, 0.875, -0.335, 0.575, 180, 120, valley_z)
build_grid_mesh("Mountain_1_Left_Himalayan_Peak", "02 — Mountain 1", -0.71, 0.02, -0.17, 0.43, 120, 100, lambda x, y: valley_z(x, y) + mountain1_z(x, y))
build_grid_mesh("Mountain_2_Right_Himalayan_Peak", "03 — Mountain 2", -0.02, 0.71, -0.17, 0.43, 120, 100, lambda x, y: valley_z(x, y) + mountain2_z(x, y))

# Scattered Fractured Boulders across Mountains 1 & 2
random.seed(2026)
rock_mats = [mat_rock_granite, mat_rock_charcoal, mat_rock_sediment]
for bi in range(48):
    bx = random.uniform(-0.66, 0.66)
    by = random.uniform(-0.22, 0.42)
    dist, _ = road_clearance(bx, by)
    if dist < 0.082:
        continue
    bz = valley_z(bx, by) + mountain1_z(bx, by) + mountain2_z(bx, by)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=random.uniform(0.012, 0.032), location=(bx, by, bz - 0.004))
    rock = bpy.context.active_object
    rock.name = f"Himalayan_Boulder_{bi+1:02d}"
    for v in rock.data.vertices:
        disp = 0.72 + 0.48 * ridged(v.co.x + bi, v.co.y - bi, scale=28.0, octaves=2)
        v.co.x *= disp
        v.co.y *= disp
        v.co.z *= disp * 0.65
    rock.data.materials.append(rock_mats[bi % len(rock_mats)])
    target_col = "02 — Mountain 1" if bx < 0 else "03 — Mountain 2"
    link_obj(rock, target_col)

# ---------------------------------------------------------------------------
# 6. ORGANIC NON-CONE MULTI-BOUGH FOREST (CHIR PINES, SILVER FIRS, SHRUBS)
# ---------------------------------------------------------------------------
def build_organic_tree(idx, tx, ty, tz, sc, species):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0038 * sc, depth=0.068 * sc, location=(tx, ty, tz + 0.034 * sc))
    tr = bpy.context.active_object
    tr.name = f"{species}_Trunk_{idx+1:03d}"
    tr.data.materials.append(mat_bark)
    link_obj(tr, "05 — Vegetation")

    tiers = 4 if species == "SilverFir" else 3
    for tier in range(tiers):
        lobes = 5 if species == "SilverFir" else 4
        t_rad = (0.022 - tier * 0.004) * sc
        t_z = tz + (0.036 + tier * 0.017) * sc
        for k in range(lobes):
            ang = (k / lobes) * math.pi * 2.0 + tier * 0.65
            lx = tx + math.cos(ang) * t_rad * 0.55
            ly = ty + math.sin(ang) * t_rad * 0.55
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=t_rad * 0.55, location=(lx, ly, t_z))
            bough = bpy.context.active_object
            bough.name = f"{species}_Bough_{idx+1:03d}_T{tier}_{k}"
            bough.scale = (1.15, 1.0, 0.55)
            bpy.ops.object.transform_apply(scale=True)
            bough.data.materials.append(mat_fir if species == "SilverFir" else mat_pine)
            link_obj(bough, "05 — Vegetation")


for idx in range(118):
    in_center = idx < 42
    tx = random.uniform(-0.22, 0.22) if in_center else random.uniform(-0.82, 0.82)
    ty = random.uniform(-0.02, 0.18) if in_center else random.uniform(-0.28, 0.52)
    dist, _ = road_clearance(tx, ty)
    if dist < 0.080:
        continue
    tz = valley_z(tx, ty) + mountain1_z(tx, ty) + mountain2_z(tx, ty)
    if tz > 0.50:
        continue
    sc = random.uniform(0.75, 1.25)
    build_organic_tree(idx, tx, ty, tz, sc, "SilverFir" if idx % 2 == 0 else "ChirPine")

# Dense Blind-Turn Shrubs
for si in range(72):
    sx = random.uniform(-0.24, 0.24)
    sy = random.uniform(-0.04, 0.19)
    dist, _ = road_clearance(sx, sy)
    if dist < 0.072:
        continue
    sz = valley_z(sx, sy) + mountain1_z(sx, sy) + mountain2_z(sx, sy)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.010, 0.018), location=(sx, sy, sz + 0.006))
    sh = bpy.context.active_object
    sh.name = f"BlindTurn_Shrub_{si+1:02d}"
    sh.scale = (1.2, 1.1, 0.72)
    bpy.ops.object.transform_apply(scale=True)
    sh.data.materials.append(mat_bush)
    link_obj(sh, "05 — Vegetation")

# ---------------------------------------------------------------------------
# 7. W-BEAM GUARDRAILS AND SIGNS
# ---------------------------------------------------------------------------
for i in range(32):
    t = 0.83 + (0.34 * (i / 31.0))
    p, tan, right, _ = loop_frame(t)
    post_pos = p + right * 0.062
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(post_pos.x, post_pos.y, post_pos.z + 0.011))
    post = bpy.context.active_object
    post.name = f"WBeam_Post_{i+1:02d}"
    post.scale = (0.003, 0.003, 0.022)
    bpy.ops.object.transform_apply(scale=True)
    post.data.materials.append(mat_metal)
    link_obj(post, "06 — Guardrails and Signs")

bt_p, _, bt_r, _ = loop_frame(0.0)
bpy.ops.mesh.primitive_cylinder_add(radius=0.002, depth=0.058, location=(bt_p.x, bt_p.y + 0.072, bt_p.z + 0.029))
sp = bpy.context.active_object
sp.name = "Blind_Turn_Warning_Post"
sp.data.materials.append(mat_metal)
link_obj(sp, "06 — Guardrails and Signs")

bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.022, depth=0.003, location=(bt_p.x, bt_p.y + 0.072, bt_p.z + 0.062), rotation=(math.pi / 2, 0, 0))
sf = bpy.context.active_object
sf.name = "Blind_Turn_Warning_Triangle"
sf.data.materials.append(mat_sign_red)
link_obj(sf, "06 — Guardrails and Signs")

# ---------------------------------------------------------------------------
# 8. DETAILED VEHICLES (BLUE SEDAN ROAD A, RED SEDAN ROAD B)
# ---------------------------------------------------------------------------
def build_vehicle(name, body_mat):
    parent = bpy.data.objects.new(name, None)
    link_obj(parent, "09 — Vehicles")

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.013))
    body = bpy.context.active_object
    body.name = f"{name}_Chassis_Body"
    body.scale = (0.066, 0.031, 0.013)
    bpy.ops.object.transform_apply(scale=True)
    body.data.materials.append(body_mat)
    body.modifiers.new("Body_Bevel", 'BEVEL').width = 0.003
    body.parent = parent
    link_obj(body, "09 — Vehicles")

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.004, 0.0, 0.023))
    cab = bpy.context.active_object
    cab.name = f"{name}_Cabin_Greenhouse"
    cab.scale = (0.035, 0.026, 0.010)
    bpy.ops.object.transform_apply(scale=True)
    cab.data.materials.append(mat_glass)
    cab.modifiers.new("Cabin_Bevel", 'BEVEL').width = 0.0025
    cab.parent = parent
    link_obj(cab, "09 — Vehicles")

    for wx in (-0.020, 0.020):
        for wy in (-0.0155, 0.0155):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.0056, depth=0.0042, location=(wx, wy, 0.0056), rotation=(math.pi / 2, 0, 0))
            wh = bpy.context.active_object
            wh.name = f"{name}_Tire"
            wh.data.materials.append(mat_rubber)
            wh.parent = parent
            link_obj(wh, "09 — Vehicles")

            bpy.ops.mesh.primitive_cylinder_add(radius=0.0036, depth=0.0046, location=(wx, wy, 0.0056), rotation=(math.pi / 2, 0, 0))
            rim = bpy.context.active_object
            rim.name = f"{name}_Alloy_Rim"
            rim.data.materials.append(mat_silver)
            rim.parent = parent
            link_obj(rim, "09 — Vehicles")

    for side in (-0.010, 0.010):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.034, side, 0.013))
        hl = bpy.context.active_object
        hl.name = f"{name}_Headlight"
        hl.scale = (0.003, 0.0055, 0.003)
        bpy.ops.object.transform_apply(scale=True)
        hl.data.materials.append(mat_headlight)
        hl.parent = parent
        link_obj(hl, "09 — Vehicles")

        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.034, side, 0.013))
        tl = bpy.context.active_object
        tl.name = f"{name}_Taillight"
        tl.scale = (0.003, 0.0055, 0.003)
        bpy.ops.object.transform_apply(scale=True)
        tl.data.materials.append(mat_taillight)
        tl.parent = parent
        link_obj(tl, "09 — Vehicles")

    return parent


car_blue = build_vehicle("Blue_Car_RoadA", mat_car_blue)
car_red = build_vehicle("Red_Car_RoadB", mat_car_red)


def place_vehicle_on_loop(car_obj, t, reverse=False, lane_offset=0.0):
    p, tan, right, _ = loop_frame(t)
    fwd = -tan if reverse else tan
    yaw = math.atan2(fwd.y, fwd.x)
    car_obj.location = p + right * lane_offset
    car_obj.rotation_euler = (0.0, 0.0, yaw)


# ---------------------------------------------------------------------------
# 9. ROAD A & ROAD B ELECTRONICS + ARDUINO UNOS + ULTRASONIC WAVES
# ---------------------------------------------------------------------------
def build_station(col_name, tag, t_station, side_sign, led_mat, display_x):
    p, tan, right, _ = loop_frame(t_station)
    st_loc = p + right * (side_sign * 0.072)

    bpy.ops.mesh.primitive_cylinder_add(radius=0.003, depth=0.052, location=(st_loc.x, st_loc.y, st_loc.z + 0.026))
    pole = bpy.context.active_object
    pole.name = f"{tag}_Sensor_Pole"
    pole.data.materials.append(mat_metal)
    link_obj(pole, col_name)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(st_loc.x, st_loc.y, st_loc.z + 0.044))
    pcb = bpy.context.active_object
    pcb.name = f"{tag}_HCSR04_Sensor"
    pcb.scale = (0.045, 0.004, 0.020)
    bpy.ops.object.transform_apply(scale=True)
    pcb.data.materials.append(mat_pcb_blue)
    link_obj(pcb, col_name)

    for dx in (-0.012, 0.012):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.0075, depth=0.011, location=(st_loc.x + dx, st_loc.y - 0.006, st_loc.z + 0.044), rotation=(math.pi / 2, 0, 0))
        tr = bpy.context.active_object
        tr.name = f"{tag}_Ultrasonic_Transducer"
        tr.data.materials.append(mat_silver)
        link_obj(tr, col_name)

    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0038, location=(st_loc.x - 0.018, st_loc.y, st_loc.z + 0.058))
    led = bpy.context.active_object
    led.name = f"{tag}_Warning_LED"
    led.data.materials.append(led_mat)
    link_obj(led, col_name)

    bpy.ops.mesh.primitive_cylinder_add(radius=0.006, depth=0.009, location=(st_loc.x + 0.018, st_loc.y, st_loc.z + 0.058))
    buz = bpy.context.active_object
    buz.name = f"{tag}_5V_Active_Buzzer"
    buz.data.materials.append(mat_ic_black)
    link_obj(buz, col_name)

    # Front Control Unit Electronics (11 — Electronics)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(display_x, -0.455, 0.043))
    uno = bpy.context.active_object
    uno.name = f"{tag}_Arduino_UNO"
    uno.scale = (0.095, 0.072, 0.003)
    bpy.ops.object.transform_apply(scale=True)
    uno.data.materials.append(mat_pcb_blue)
    link_obj(uno, "11 — Electronics")

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(display_x - 0.036, -0.468, 0.049))
    usb = bpy.context.active_object
    usb.name = f"{tag}_Arduino_USB"
    usb.scale = (0.016, 0.013, 0.010)
    bpy.ops.object.transform_apply(scale=True)
    usb.data.materials.append(mat_silver)
    link_obj(usb, "11 — Electronics")

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(display_x + 0.012, -0.452, 0.047))
    dip = bpy.context.active_object
    dip.name = f"{tag}_ATmega328P_DIP"
    dip.scale = (0.036, 0.010, 0.005)
    bpy.ops.object.transform_apply(scale=True)
    dip.data.materials.append(mat_ic_black)
    link_obj(dip, "11 — Electronics")

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(display_x + 0.08, -0.455, 0.044))
    res = bpy.context.active_object
    res.name = f"{tag}_220_Ohm_Resistor"
    res.scale = (0.018, 0.005, 0.005)
    bpy.ops.object.transform_apply(scale=True)
    res.data.materials.append(mat_resistor)
    link_obj(res, "11 — Electronics")

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(display_x, -0.455, 0.058))
    enc = bpy.context.active_object
    enc.name = f"{tag}_Protective_Enclosure"
    enc.scale = (0.24, 0.12, 0.032)
    bpy.ops.object.transform_apply(scale=True)
    enc.data.materials.append(mat_acrylic)
    link_obj(enc, "11 — Electronics")

    return st_loc


st_a_loc = build_station("07 — Road A System", "RoadA", 0.905, 1.0, mat_led_a, -0.575)
st_b_loc = build_station("08 — Road B System", "RoadB", 0.095, -1.0, mat_led_b, 0.575)

# Subtle Ultrasonic Waves (10 — Ultrasonic Waves)
waves_a, waves_b = [], []
for wi in range(3):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.024 + wi * 0.016,
        minor_radius=0.0010,
        location=(st_a_loc.x - 0.03 - wi * 0.02, st_a_loc.y - 0.03, st_a_loc.z + 0.042),
    )
    wa = bpy.context.active_object
    wa.name = f"RoadA_Wave_{wi+1}"
    wa.data.materials.append(mat_wave_cyan)
    link_obj(wa, "10 — Ultrasonic Waves")
    waves_a.append(wa)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.024 + wi * 0.016,
        minor_radius=0.0010,
        location=(st_b_loc.x + 0.03 + wi * 0.02, st_b_loc.y - 0.03, st_b_loc.z + 0.042),
    )
    wb = bpy.context.active_object
    wb.name = f"RoadB_Wave_{wi+1}"
    wb.data.materials.append(mat_wave_cyan)
    link_obj(wb, "10 — Ultrasonic Waves")
    waves_b.append(wb)

# ---------------------------------------------------------------------------
# 10. LIVE SIMULATION DASHBOARD & TITLE PLAQUE (12 — Dashboard)
# ---------------------------------------------------------------------------
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.19, -0.455, 0.068), rotation=(0.85, 0, 0))
dash_board = bpy.context.active_object
dash_board.name = "Live_Simulation_Dashboard_Panel"
dash_board.scale = (0.37, 0.008, 0.17)
bpy.ops.object.transform_apply(scale=True)
dash_board.data.materials.append(mat_dash_bg)
link_obj(dash_board, "12 — Dashboard")


def make_text_obj(name, body, size, loc, rot=(math.pi / 2, 0, 0), align='CENTER'):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    t = bpy.context.active_object
    t.name = name
    t.data.body = body
    t.data.size = size
    t.data.extrude = 0.0012
    t.data.align_x = align
    t.data.materials.append(mat_white)
    link_obj(t, "12 — Dashboard")
    return t


make_text_obj("Plaque_MOUNTAIN_GUARD", "MOUNTAIN GUARD — SEE AHEAD. STAY SAFE.", 0.032, (0.0, -0.605, 0.0))
dash_text_obj = make_text_obj(
    "Dashboard_Live_Telemetry_Text",
    "MOUNTAIN GUARD — LIVE SAFETY SIMULATION\\nRoad A: DETECTED | Road B: DETECTED",
    0.015,
    (0.19, -0.450, 0.088),
    rot=(0.68, 0, 0),
)

# ---------------------------------------------------------------------------
# 11. SEVEN PHOTOGRAPHY CAMERAS (13 — Cameras) & 3 LIGHTING PRESETS (14 — Lighting)
# ---------------------------------------------------------------------------
def create_cam(name, loc, target, lens=38.0):
    cdata = bpy.data.cameras.new(name=name)
    cdata.lens = lens
    cobj = bpy.data.objects.new(name=name, object_data=cdata)
    cobj.location = loc
    cobj.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    link_obj(cobj, "13 — Cameras")
    return cobj


cam_exhibition = create_cam("Camera_1_Main_View", (0.06, -1.62, 1.14), (0.0, -0.025, 0.135), 38.0)
cam_aerial = create_cam("Camera_2_Top_View", (0.0, -0.07, 2.18), (0.0, 0.03, 0.06), 38.0)
cam_blind = create_cam("Camera_3_Forest_View", (-0.15, -0.49, 0.41), (0.0, -0.025, 0.145), 42.0)
cam_road_a = create_cam("Camera_4_Road_A", (-0.68, -0.62, 0.38), (-0.38, -0.175, 0.112), 42.0)
cam_road_b = create_cam("Camera_5_Road_B", ( 0.68, -0.62, 0.38), ( 0.38, -0.175, 0.112), 42.0)
cam_electronics = create_cam("Camera_6_Electronics", (-0.26, -0.92, 0.33), (-0.39, -0.455, 0.068), 46.0)
cam_cinematic = create_cam("Camera_7_Cinematic", (-0.98, -0.86, 0.32), (0.04, 0.12, 0.25), 38.0)
scene.camera = cam_exhibition

world = bpy.data.worlds.new("Himalayan_Sky_World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs[0].default_value = (0.38, 0.50, 0.65, 1.0)
    bg.inputs[1].default_value = 0.80

sun_data = bpy.data.lights.new("Himalayan_Sun_Key", type='SUN')
sun_data.energy = 3.8
sun_data.color = (1.0, 0.95, 0.88)
sun_data.angle = math.radians(2.2)
sun_obj = bpy.data.objects.new("Himalayan_Sun_Key", sun_data)
sun_obj.location = (1.2, -1.1, 1.7)
sun_obj.rotation_euler = (Vector((0, 0, 0.1)) - sun_obj.location).to_track_quat('-Z', 'Y').to_euler()
link_obj(sun_obj, "14 — Lighting")

fill_data = bpy.data.lights.new("Sky_Fill_Area", type='AREA')
fill_data.energy = 90.0
fill_data.color = (0.76, 0.88, 1.0)
fill_data.size = 1.8
fill_obj = bpy.data.objects.new("Sky_Fill_Area", fill_data)
fill_obj.location = (-1.4, -1.0, 1.1)
fill_obj.rotation_euler = (Vector((0, 0, 0.1)) - fill_obj.location).to_track_quat('-Z', 'Y').to_euler()
link_obj(fill_obj, "14 — Lighting")

# ---------------------------------------------------------------------------
# 12. INTERACTIVE SIMULATION & "MOUNTAIN GUARD CONTROL CENTER" BLENDER UI
# ---------------------------------------------------------------------------
def update_simulation_state(context):
    sc = context.scene
    t_a = sc.mg_blue_t
    t_b = sc.mg_red_t

    place_vehicle_on_loop(car_blue, t_a, reverse=False, lane_offset=-0.026)
    place_vehicle_on_loop(car_red, t_b, reverse=True, lane_offset=0.026)

    dist_a_cm = int(round((car_blue.location - st_a_loc).length * 100.0))
    dist_b_cm = int(round((car_red.location - st_b_loc).length * 100.0))

    det_a = sc.mg_sensor_a_enabled and dist_a_cm <= sc.mg_detection_range_cm and (t_a >= 0.68 or t_a <= 0.02)
    det_b = sc.mg_sensor_b_enabled and dist_b_cm <= sc.mg_detection_range_cm and (t_b <= 0.32 or t_b >= 0.98)

    led_a_on = det_a or sc.mg_manual_led_a
    led_b_on = det_b or sc.mg_manual_led_b
    buz_a_on = det_a or sc.mg_manual_buzzer_a
    buz_b_on = det_b or sc.mg_manual_buzzer_b

    mat_led_a.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 6.5 if led_a_on else 0.08
    mat_led_b.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 6.5 if led_b_on else 0.08

    for w in waves_a:
        w.hide_viewport = not (det_a and sc.mg_show_waves)
        w.hide_render = not (det_a and sc.mg_show_waves)
    for w in waves_b:
        w.hide_viewport = not (det_b and sc.mg_show_waves)
        w.hide_render = not (det_b and sc.mg_show_waves)

    dash_text_obj.data.body = (
        f"MOUNTAIN GUARD — LIVE SAFETY SIMULATION\\n"
        f"Road A: {'YES' if det_a else 'NO'} ({dist_a_cm} cm) | LED:{'ON' if led_a_on else 'OFF'} | BUZ:{'ON' if buz_a_on else 'OFF'}\\n"
        f"Road B: {'YES' if det_b else 'NO'} ({dist_b_cm} cm) | LED:{'ON' if led_b_on else 'OFF'} | BUZ:{'ON' if buz_b_on else 'OFF'}"
    )


def on_prop_update(self, context):
    update_simulation_state(context)


def on_lighting_update(self, context):
    mode = context.scene.mg_lighting_preset
    if mode == 'OVERCAST':
        sun_data.energy = 1.4
        sun_data.color = (0.90, 0.92, 0.95)
        sun_data.angle = math.radians(12.0)
        fill_data.energy = 135.0
        fill_data.color = (0.84, 0.87, 0.92)
        if bg:
            bg.inputs[0].default_value = (0.45, 0.49, 0.54, 1.0)
            bg.inputs[1].default_value = 0.90
    elif mode == 'GOLDEN_HOUR':
        sun_data.energy = 4.2
        sun_data.color = (1.0, 0.68, 0.40)
        sun_data.angle = math.radians(3.5)
        sun_obj.location = (-1.6, -0.9, 0.62)
        sun_obj.rotation_euler = (Vector((0, 0, 0.1)) - sun_obj.location).to_track_quat('-Z', 'Y').to_euler()
        fill_data.energy = 68.0
        fill_data.color = (0.58, 0.72, 0.92)
        if bg:
            bg.inputs[0].default_value = (0.48, 0.34, 0.28, 1.0)
            bg.inputs[1].default_value = 0.62
    else:
        sun_data.energy = 3.8
        sun_data.color = (1.0, 0.95, 0.88)
        sun_data.angle = math.radians(2.2)
        sun_obj.location = (1.2, -1.1, 1.7)
        sun_obj.rotation_euler = (Vector((0, 0, 0.1)) - sun_obj.location).to_track_quat('-Z', 'Y').to_euler()
        fill_data.energy = 90.0
        fill_data.color = (0.76, 0.88, 1.0)
        if bg:
            bg.inputs[0].default_value = (0.38, 0.50, 0.65, 1.0)
            bg.inputs[1].default_value = 0.80


bpy.types.Scene.mg_blue_t = bpy.props.FloatProperty(name="Blue Car Loop T", default=0.84, min=0.0, max=1.0, update=on_prop_update)
bpy.types.Scene.mg_red_t = bpy.props.FloatProperty(name="Red Car Loop T", default=0.16, min=0.0, max=1.0, update=on_prop_update)
bpy.types.Scene.mg_sensor_a_enabled = bpy.props.BoolProperty(name="Road A Sensor", default=True, update=on_prop_update)
bpy.types.Scene.mg_sensor_b_enabled = bpy.props.BoolProperty(name="Road B Sensor", default=True, update=on_prop_update)
bpy.types.Scene.mg_detection_range_cm = bpy.props.IntProperty(name="Detection Distance (cm)", default=28, min=15, max=45, update=on_prop_update)
bpy.types.Scene.mg_show_waves = bpy.props.BoolProperty(name="Show Ultrasonic Waves", default=True, update=on_prop_update)
bpy.types.Scene.mg_manual_led_a = bpy.props.BoolProperty(name="Activate Road A LED", default=False, update=on_prop_update)
bpy.types.Scene.mg_manual_led_b = bpy.props.BoolProperty(name="Activate Road B LED", default=False, update=on_prop_update)
bpy.types.Scene.mg_manual_buzzer_a = bpy.props.BoolProperty(name="Activate Road A Buzzer Sim", default=False, update=on_prop_update)
bpy.types.Scene.mg_manual_buzzer_b = bpy.props.BoolProperty(name="Activate Road B Buzzer Sim", default=False, update=on_prop_update)
bpy.types.Scene.mg_lighting_preset = bpy.props.EnumProperty(
    name="Lighting Preset",
    items=[
        ('DAYLIGHT', "Daylight", "Crisp Himalayan midday alpine sunlight"),
        ('OVERCAST', "Overcast", "Soft overcast mountain mist illumination"),
        ('GOLDEN_HOUR', "Golden Hour", "Low warm Himalayan sunset light"),
    ],
    default='DAYLIGHT',
    update=on_lighting_update,
)


class MG_OT_StepVehicle(bpy.types.Operator):
    bl_idname = "mg.step_vehicle"
    bl_label = "Step Vehicle"
    target: bpy.props.StringProperty()
    delta: bpy.props.FloatProperty()

    def execute(self, context):
        sc = context.scene
        if self.target == "BLUE":
            sc.mg_blue_t = (sc.mg_blue_t + self.delta) % 1.0
        else:
            sc.mg_red_t = (sc.mg_red_t + self.delta) % 1.0
        update_simulation_state(context)
        return {'FINISHED'}


class MG_OT_ResetVehicles(bpy.types.Operator):
    bl_idname = "mg.reset_vehicles"
    bl_label = "Reset Both Vehicles"

    def execute(self, context):
        context.scene.mg_blue_t = 0.84
        context.scene.mg_red_t = 0.16
        update_simulation_state(context)
        return {'FINISHED'}


class MG_OT_ToggleAnimation(bpy.types.Operator):
    bl_idname = "mg.toggle_animation"
    bl_label = "Start / Pause Animation"
    action: bpy.props.StringProperty()

    def execute(self, context):
        if self.action == "PLAY" and not context.screen.is_animation_playing:
            bpy.ops.screen.animation_play()
        elif self.action == "PAUSE" and context.screen.is_animation_playing:
            bpy.ops.screen.animation_play()
        return {'FINISHED'}


class MG_OT_ResetWarnings(bpy.types.Operator):
    bl_idname = "mg.reset_warnings"
    bl_label = "Reset Warning System"

    def execute(self, context):
        sc = context.scene
        sc.mg_manual_led_a = False
        sc.mg_manual_led_b = False
        sc.mg_manual_buzzer_a = False
        sc.mg_manual_buzzer_b = False
        update_simulation_state(context)
        return {'FINISHED'}


class MG_OT_SetCamera(bpy.types.Operator):
    bl_idname = "mg.set_camera"
    bl_label = "Switch Camera View"
    cam_name: bpy.props.StringProperty()

    def execute(self, context):
        cam = bpy.data.objects.get(self.cam_name)
        if cam:
            context.scene.camera = cam
            for area in context.screen.areas:
                if area.type == 'VIEW_3D':
                    area.spaces.active.region_3d.view_perspective = 'CAMERA'
        return {'FINISHED'}


class MOUNTAIN_GUARD_PT_control_center(bpy.types.Panel):
    bl_label = "MOUNTAIN GUARD CONTROL CENTER"
    bl_idname = "MOUNTAIN_GUARD_PT_control_center"
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'Mountain Guard'

    def draw(self, context):
        layout = self.layout
        sc = context.scene

        box_v = layout.box()
        box_v.label(text="VEHICLE CONTROLS", icon='AUTO')
        row = box_v.row(align=True)
        op = row.operator("mg.step_vehicle", text="Blue Backward")
        op.target, op.delta = "BLUE", -0.025
        op = row.operator("mg.step_vehicle", text="Blue Forward")
        op.target, op.delta = "BLUE", 0.025

        row = box_v.row(align=True)
        op = row.operator("mg.step_vehicle", text="Red Backward")
        op.target, op.delta = "RED", 0.025
        op = row.operator("mg.step_vehicle", text="Red Forward")
        op.target, op.delta = "RED", -0.025

        box_v.operator("mg.reset_vehicles", icon='LOOP_BACK')
        row = box_v.row(align=True)
        row.operator("mg.toggle_animation", text="Start Vehicle Animation", icon='PLAY').action = "PLAY"
        row.operator("mg.toggle_animation", text="Pause Animation", icon='PAUSE').action = "PAUSE"

        box_s = layout.box()
        box_s.label(text="SENSOR CONTROLS", icon='MOD_WAVE')
        box_s.prop(sc, "mg_sensor_a_enabled")
        box_s.prop(sc, "mg_sensor_b_enabled")
        box_s.prop(sc, "mg_detection_range_cm")
        box_s.prop(sc, "mg_show_waves")

        box_w = layout.box()
        box_w.label(text="WARNING CONTROLS", icon='LIGHT')
        box_w.prop(sc, "mg_manual_led_a")
        box_w.prop(sc, "mg_manual_led_b")
        box_w.prop(sc, "mg_manual_buzzer_a")
        box_w.prop(sc, "mg_manual_buzzer_b")
        box_w.operator("mg.reset_warnings", icon='X')

        box_c = layout.box()
        box_c.label(text="VIEW & LIGHTING CONTROLS", icon='CAMERA_DATA')
        views = [
            ("Main View", "Camera_1_Main_View"),
            ("Top View", "Camera_2_Top_View"),
            ("Forest View", "Camera_3_Forest_View"),
            ("Road A View", "Camera_4_Road_A"),
            ("Road B View", "Camera_5_Road_B"),
            ("Electronics View", "Camera_6_Electronics"),
            ("Cinematic", "Camera_7_Cinematic"),
        ]
        for label, cname in views:
            box_c.operator("mg.set_camera", text=label).cam_name = cname
        box_c.prop(sc, "mg_lighting_preset")


classes = (
    MG_OT_StepVehicle,
    MG_OT_ResetVehicles,
    MG_OT_ToggleAnimation,
    MG_OT_ResetWarnings,
    MG_OT_SetCamera,
    MOUNTAIN_GUARD_PT_control_center,
)
for cls in classes:
    bpy.utils.register_class(cls)

for frame in range(1, 241, 10):
    frac = (frame - 1) / 240.0
    place_vehicle_on_loop(car_blue, 0.72 + frac, reverse=False, lane_offset=-0.026)
    car_blue.keyframe_insert(data_path="location", frame=frame)
    car_blue.keyframe_insert(data_path="rotation_euler", frame=frame)

    place_vehicle_on_loop(car_red, 0.28 - frac, reverse=True, lane_offset=0.026)
    car_red.keyframe_insert(data_path="location", frame=frame)
    car_red.keyframe_insert(data_path="rotation_euler", frame=frame)

update_simulation_state(bpy.context)
blend_path = os.path.join(bpy.path.abspath("//") or os.path.expanduser("~"), "mountain_guard_stream_fair_2026.blend")
try:
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"Saved editable Blender project to: {blend_path}")
except Exception as exc:
    print(f"Scene built; save manually via File -> Save As ({exc})")
`;
}
