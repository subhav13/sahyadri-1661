from pathlib import Path
import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0,str(Path(__file__).resolve().parent))
from smith import *
hero=save_model(True)
guard=save_model(False)
for group in [guard,save_model(False,variant='Captain'),save_model(False,variant='Scout')]:
 for ob in group:ob.hide_render=True
bpy.ops.wm.save_as_mainfile(filepath=str(D/'actors.blend'))
