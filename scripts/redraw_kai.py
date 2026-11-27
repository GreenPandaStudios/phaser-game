"""Build Kai's pixel sprites from one appearance reference and explicit poses.

Pillow works on the native 64x64 grid: no rotated/resampled limbs or soft alpha.
The six run phases follow Dude Monster's contact/down/passing/opposite cycle.
Run: python scripts/redraw_kai.py
"""
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'artwork/kai-run-cycle-source.png'
DESTINATION = ROOT / 'public/gameAssets/Players/Kai_Wood'
FRAME = 64
NEAREST = Image.Resampling.NEAREST
INK = (17, 22, 37, 255)
HAIR = (40, 33, 33, 255)
SKIN = (247, 182, 129, 255)
SKIN_LIGHT = (255, 211, 163, 255)
SKIN_SHADE = (210, 130, 98, 255)
SHIRT = (67, 121, 205, 255)
SHIRT_LIGHT = (120, 171, 235, 255)
SHIRT_SHADE = (37, 72, 132, 255)
FAR = (23, 38, 75, 255)
NEAR = (43, 66, 108, 255)
PANTS_LIGHT = (66, 89, 135, 255)
SHOE = (28, 28, 39, 255)
SOLE = (77, 72, 81, 255)
WHITE = (255, 242, 226, 255)
COLORS = [INK, HAIR, (69, 49, 43, 255), SKIN_LIGHT, SKIN, SKIN_SHADE,
          SHIRT, SHIRT_LIGHT, SHIRT_SHADE, FAR, NEAR, PANTS_LIGHT,
          (56, 43, 37, 255), WHITE, (189, 60, 44, 255), SHOE, SOLE]

# Hip, knee, ankle and toe, all on the same native pixel grid. The second
# half exchanges near/far legs, with the arms swinging in opposition.
RUN = [
    dict(bob=0, near=((29,44),(34,49),(40,56),(45,55)), far=((32,44),(26,49),(20,54),(24,56)),
         arm=((25,35),(21,38),(19,40)), back=((36,35),(39,36),(43,35))),
    dict(bob=1, near=((29,45),(32,52),(32,59),(38,59)), far=((32,45),(25,50),(23,47),(27,48)),
         arm=((25,36),(22,40),(23,44)), back=((36,36),(39,39),(42,40))),
    dict(bob=-1, near=((29,43),(26,50),(22,56),(27,57)), far=((32,43),(37,47),(33,51),(38,51)),
         arm=((25,34),(29,40),(36,37)), back=((36,34),(32,38),(27,37))),
    dict(bob=0, near=((29,44),(24,49),(19,54),(23,56)), far=((32,44),(37,49),(41,56),(46,55)),
         arm=((25,35),(31,39),(40,35)), back=((36,35),(32,38),(27,39))),
    dict(bob=1, near=((29,45),(24,50),(24,47),(28,48)), far=((32,45),(33,52),(33,59),(39,59)),
         arm=((25,36),(28,41),(36,43)), back=((36,36),(33,40),(28,42))),
    dict(bob=-1, near=((29,43),(36,47),(32,51),(37,51)), far=((32,43),(27,50),(23,56),(28,57)),
         arm=((25,34),(22,38),(23,37)), back=((36,34),(39,36),(42,35))),
]
IDLE = [dict(bob=bob, near=((28,44+bob),(27,52),(26,60),(32,60)),
             far=((34,44+bob),(35,52),(35,60),(41,60)),
             arm=((25,35+bob),(23,40+bob),(23,45+bob)),
             back=((36,35+bob),(39,40+bob),(39,45+bob))) for bob in (0,-1,-1,0)]
JUMP = [
    dict(bob=1, near=((29,45),(35,50),(33,56),(39,56)), far=((32,45),(25,50),(24,56),(30,56)),
         arm=((25,36),(20,33),(18,29)), back=((36,36),(42,32),(45,28))),
    dict(bob=-1, near=((29,43),(30,50),(25,54),(30,55)), far=((32,43),(27,49),(22,52),(27,53)),
         arm=((25,34),(20,29),(18,25)), back=((36,34),(42,28),(45,24))),
    dict(bob=-1, near=((29,43),(37,46),(32,51),(38,51)), far=((32,43),(24,47),(27,52),(32,52)),
         arm=((25,34),(21,30),(18,27)), back=((36,34),(41,29),(45,25))),
    dict(bob=0, near=((29,44),(37,47),(33,52),(39,52)), far=((32,44),(24,47),(27,53),(32,53)),
         arm=((25,35),(20,34),(17,32)), back=((36,35),(42,34),(46,32))),
    dict(bob=0, near=((29,44),(33,51),(35,59),(41,59)), far=((32,44),(27,51),(25,58),(31,58)),
         arm=((25,35),(21,38),(18,36)), back=((36,35),(42,38),(46,36))),
    dict(bob=2, near=((29,46),(36,52),(33,60),(39,60)), far=((32,46),(24,52),(25,60),(31,60)),
         arm=((25,37),(26,42),(32,44)), back=((36,37),(40,41),(44,40))),
]


def clean_cell(cell):
    """Retain the connected character; discard generated halo/alpha islands."""
    alpha = cell.getchannel('A').point(lambda value: 255 if value >= 180 else 0)
    remaining = {(x,y) for y in range(cell.height) for x in range(cell.width) if alpha.getpixel((x,y))}
    largest = set()
    while remaining:
        point = remaining.pop(); component = {point}; queue = deque([point])
        while queue:
            x,y = queue.popleft()
            for neighbor in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                if neighbor in remaining:
                    remaining.remove(neighbor); component.add(neighbor); queue.append(neighbor)
        if len(component) > len(largest): largest = component
    assert largest
    mask = Image.new('L',cell.size)
    for point in largest: mask.putpixel(point,255)
    cell.putalpha(mask)
    return cell.resize((FRAME,FRAME),NEAREST)


def appearance():
    image = Image.open(SOURCE).convert('RGBA')
    cell = image.width // 3
    assert image.size == (cell*3,cell*2)
    source = clean_cell(image.crop((0,0,cell,cell)))
    palette = Image.new('P',(1,1))
    palette.putpalette([v for c in COLORS + [INK]*(256-len(COLORS)) for v in c[:3]])
    native = source.convert('RGB').quantize(palette=palette,dither=Image.Dither.NONE).convert('RGBA')
    native.putalpha(source.getchannel('A'))
    for y in range(FRAME):
        for x in range(FRAME):
            r,g,b,a = source.getpixel((x,y))
            if not a: native.putpixel((x,y),(0,0,0,0))
            elif r>235 and g>225 and b>210: native.putpixel((x,y),WHITE)
    return native


def limb(draw, points, color, width):
    draw.line(points,fill=INK,width=width+2,joint='curve')
    for x,y in points[1:-1]: draw.ellipse((x-width//2-1,y-width//2-1,x+width//2+1,y+width//2+1),fill=INK)
    draw.line(points,fill=color,width=width,joint='curve')
    for x,y in points[1:-1]: draw.ellipse((x-width//2,y-width//2,x+width//2,y+width//2),fill=color)


def leg(draw, points, near):
    hip,knee,ankle,toe = points
    limb(draw,(hip,knee,ankle),NEAR if near else FAR,5)
    if near:
        draw.line((hip,knee),fill=PANTS_LIGHT,width=2)
    # Both shoes keep a right-facing toe, including when the leg reaches back.
    limb(draw,(ankle,toe),SHOE,4)
    draw.line(((ankle[0],ankle[1]+2),(toe[0],toe[1]+2)),fill=SOLE if near else FAR,width=1)


def arm(draw, points, near):
    shoulder,elbow,hand = points
    limb(draw,(shoulder,elbow,hand),SKIN if near else SKIN_SHADE,3)
    end=(round(shoulder[0]*.45+elbow[0]*.55),round(shoulder[1]*.45+elbow[1]*.55))
    limb(draw,(shoulder,end),SHIRT if near else SHIRT_SHADE,5)
    x,y=hand
    draw.rectangle((x-2,y-2,x+2,y+2),fill=INK)
    draw.rectangle((x-1,y-1,x+1,y+1),fill=SKIN if near else SKIN_SHADE)
    draw.point((x,y-1),fill=SKIN_LIGHT if near else SKIN)


def pose(master, data, blink=False):
    result=Image.new('RGBA',(FRAME,FRAME)); draw=ImageDraw.Draw(result)
    arm(draw,data['back'],False)
    leg(draw,data['far'],False)
    leg(draw,data['near'],True)
    # Reuse one head and shirt core, so facial pixels cannot swim between poses.
    result.alpha_composite(master.crop((23,31,40,44)),(23,31+data['bob']))
    result.alpha_composite(master.crop((0,0,64,33)),(0,data['bob']))
    arm(draw,data['arm'],True)
    if blink:
        draw=ImageDraw.Draw(result)
        # One-frame blink inside the existing glasses, preserving their rims.
        for left,right in ((33,35),(42,44)):
            draw.rectangle((left,24+data['bob'],right,26+data['bob']),fill=SKIN_LIGHT)
            draw.line((left,26+data['bob'],right,26+data['bob']),fill=INK,width=1)
    return result


def main():
    master=appearance(); DESTINATION.mkdir(parents=True,exist_ok=True)
    animations={'idle':[pose(master,p,blink=i==2) for i,p in enumerate(IDLE)],
                'run':[pose(master,p) for p in RUN], 'jump':[pose(master,p) for p in JUMP]}
    preview=Image.new('RGBA',(64*6,64*3))
    for row,(name,frames) in enumerate(animations.items()):
        sheet=Image.new('RGBA',(64*len(frames),64))
        for index,frame in enumerate(frames):
            assert set(frame.getchannel('A').tobytes()) <= {0,255}
            assert len({c for _,c in frame.getcolors(4096) if c[3]}) <= len(COLORS)
            sheet.paste(frame,(64*index,0)); preview.paste(frame,(64*index,64*row))
        assert len({f.tobytes() for f in frames}) >= (3 if name=='idle' else 6)
        sheet.save(DESTINATION/f'kai-{name}.png')
        # A real animated proof uses the exact exported frame order and timing.
        backgrounds=[]
        for frame in frames:
            canvas=Image.new('RGBA',(64,64),(20,30,40,255)); canvas.alpha_composite(frame)
            backgrounds.append(canvas.convert('RGB').resize((256,256),NEAREST))
        duration=[700,180,100,180] if name=='idle' else 100
        backgrounds[0].save(ROOT/f'artwork/kai-{name}-animation.gif',save_all=True,append_images=backgrounds[1:],duration=duration,loop=0,disposal=2)
    animations['idle'][0].save(DESTINATION/'portrait.png')
    animations['idle'][0].resize((256,256),NEAREST).save(ROOT/'artwork/kai-no-hat-preview.png')
    preview.resize((1152,576),NEAREST).save(ROOT/'artwork/kai-sprite-preview.png')
    print('Exported 4 idle, 6 alternating run, and 6 jump poses: native 64px, binary alpha, shared palette.')


if __name__=='__main__': main()
