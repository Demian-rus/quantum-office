"""Original PS03 still life; Blender 4.x. Run in background with output directory after --.
No remote assets, no input files, no installation of add-ons."""
import bpy, math, sys, os, random
from mathutils import Vector
out=sys.argv[sys.argv.index('--')+1];os.makedirs(out,exist_ok=True)
b=bpy
def mat(n,c,rough=.52,metal=0,wood=False):
 m=b.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;t=m.node_tree;v=t.nodes.get('Principled BSDF');v.inputs['Base Color'].default_value=(*c,1);v.inputs['Roughness'].default_value=rough;v.inputs['Metallic'].default_value=metal
 if wood:
  tex=t.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=4.5;tex.inputs['Detail'].default_value=2.7
  tc=t.nodes.new('ShaderNodeTexCoord');vec=t.nodes.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.inputs[1].default_value=(1,3.8,11);t.links.new(tc.outputs['Generated'],vec.inputs[0]);t.links.new(vec.outputs[0],tex.inputs['Vector']);r=t.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(*[x*.57 for x in c],1);r.color_ramp.elements[1].color=(*[min(1,x*1.23) for x in c],1);t.links.new(tex.outputs['Fac'],r.inputs[0]);t.links.new(r.outputs['Color'],v.inputs['Base Color']);bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.1;bp.inputs['Distance'].default_value=.015;t.links.new(tex.outputs['Fac'],bp.inputs['Height']);t.links.new(bp.outputs[0],v.inputs['Normal'])
 return m
def cube(n,p,sc,m,r=.04):
 b.ops.mesh.primitive_cube_add(size=1,location=p);o=b.context.object;o.name=n;o.dimensions=sc;b.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m);bev=o.modifiers.new('Softened edges','BEVEL');bev.width=r;bev.segments=4;o.modifiers.new('Face normals','WEIGHTED_NORMAL');return o
def light(n,pos,power,sz,c,target=(0,0,1.3)):
 d=b.data.lights.new(n,'AREA');d.energy=power;d.shape='DISK';d.size=sz;d.color=c;o=b.data.objects.new(n,d);b.context.collection.objects.link(o);o.location=pos;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(p,t,scale):
 b.ops.object.camera_add(location=p);cam=b.context.object;cam.rotation_euler=(Vector(t)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=scale;b.context.scene.camera=cam
def render(n,x,y):
 s=b.context.scene;s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.use_denoising=True;s.render.resolution_x=x;s.render.resolution_y=y;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93;s.render.filepath=os.path.join(out,n+'.jpg');b.ops.render.render(write_still=True)
b.ops.wm.read_factory_settings(use_empty=True);s=b.context.scene;world=b.data.worlds.new('Studio');world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.55,.65,.78,1);world.node_tree.nodes.get('Background').inputs[1].default_value=.33;s.world=world
ochre=mat('End grain maple',(.63,.30,.095),wood=True);red=mat('Vermilion enamel',(.75,.075,.025),.30);ink=mat('Prussian blue',(.026,.085,.16),.32);cream=mat('Cotton paper',(.82,.72,.53),.8);gold=mat('Brushed brass',(.65,.40,.13),.34,.66)
cube('Seamless paper', (0,0,-.17),(200,200,.33),cream,0)
for i in range(5):
 for z in range(i+1):
  o=cube('Counting block %d.%d'%(i+1,z+1),(i-2,0,z+.49),(.965,.965,.965), [ochre,ochre,red,ochre,ink][i] if z==i else ochre,.047)
light('Key paper softbox',(-5,-6,9),820,3.0,(1,.79,.60));light('Cool fill',(5,2,7),700,5,(.63,.8,1))
camera((8.5,-11.5,8.5),(.1,0,2.1),7.4);render('stairs',1200,1280)
# A different material study; self-authored swept paper ribbon, no external textures.
for o in list(s.objects):
 if o.type=='MESH' and not o.name.startswith('Seamless'): b.data.objects.remove(o,do_unlink=True)
paper=mat('Card stock oxide',(.64,.075,.025),.57);soft=mat('Sage paper',(.25,.42,.29),.66);night=mat('Midnight paper',(.028,.075,.12),.55)
for j,(offset,radius,m) in enumerate([(-.92,1.62,paper),(.00,1.52,soft),(.96,1.29,night)]):
 pts=[];faces=[]
 for i in range(171):
  a=i/170*2*math.pi;cx=2.1*math.cos(a);cy=offset+.45*math.sin(2*a);cz=radius+radius*math.sin(a);twist=.5*math.sin(a+.7)
  for sign in (-1,1):pts.append((cx+sign*.46*math.sin(twist),cy+sign*.46*math.cos(twist),cz+.07*sign*math.sin(a)))
  if i:faces.append((2*i-2,2*i-1,2*i+1,2*i))
 mesh=b.data.meshes.new('Paper mesh');mesh.from_pydata(pts,[],faces);mesh.update();o=b.data.objects.new('Swept paper %d'%j,mesh);b.context.collection.objects.link(o);o.data.materials.append(m)
 for p in mesh.polygons:p.use_smooth=True
 mod=o.modifiers.new('Paper edge','SOLIDIFY');mod.thickness=.035;bev=o.modifiers.new('Cut edge','BEVEL');bev.width=.014;bev.segments=2
camera((5.5,-7.2,5.7),(0,0,1.48),6.2);render('paper',1500,1240)
