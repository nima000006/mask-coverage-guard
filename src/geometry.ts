export type Rect = { x: number; y: number; width: number; height: number };
export type Coverage = {
  coveredArea: number; viewportArea: number; ratio: number;
  protectedOverlaps: { name: string; area: number }[];
};
export type ProtectedRect = { name: string; rect: Rect };

function validate(r: Rect): void {
  if (![r.x,r.y,r.width,r.height,r.x+r.width,r.y+r.height].every(Number.isFinite) || r.width < 0 || r.height < 0)
    throw new RangeError("Invalid rectangle");
}

export function intersect(a: Rect, b: Rect): Rect | null {
  validate(a); validate(b);
  const x = Math.max(a.x,b.x), y = Math.max(a.y,b.y);
  const right = Math.min(a.x+a.width,b.x+b.width), bottom = Math.min(a.y+a.height,b.y+b.height);
  return right > x && bottom > y ? {x,y,width:right-x,height:bottom-y} : null;
}

// Plane sweep: integrate union length along Y over consecutive X boundaries.
export function unionArea(rectangles: readonly Rect[]): number {
  rectangles.forEach(validate);
  const rects = rectangles.filter(r=>r.width>0&&r.height>0);
  const xs = [...new Set(rects.flatMap(r=>[r.x,r.x+r.width]))].sort((a,b)=>a-b);
  let area = 0;
  for(let i=1;i<xs.length;i++) {
    const left=xs[i-1]!, right=xs[i]!;
    const intervals=rects.filter(r=>r.x<right&&r.x+r.width>left).map(r=>[r.y,r.y+r.height] as const).sort((a,b)=>a[0]-b[0]);
    let length=0, start: number | undefined, end=0;
    for(const [lo,hi] of intervals){
      if(start===undefined){start=lo;end=hi;}
      else if(lo>end){length+=end-start;start=lo;end=hi;}
      else if(hi>end){end=hi;}
    }
    if(start!==undefined) length+=end-start;
    area+=(right-left)*length;
  }
  return area;
}

export function measureCoverage(viewport: Rect, masks: readonly Rect[], protectedRects: readonly ProtectedRect[] = []): Coverage {
  validate(viewport);
  const viewportArea=viewport.width*viewport.height;
  if(!Number.isFinite(viewportArea)||viewportArea<=0) throw new RangeError("Viewport must have a finite positive area");
  const clipped = masks.flatMap(r=>{const box=intersect(r,viewport);return box?[box]:[]});
  const coveredArea=unionArea(clipped);
  return {
    coveredArea, viewportArea, ratio:coveredArea/viewportArea,
    protectedOverlaps: protectedRects.map(({name,rect})=>({name,area:unionArea(clipped.flatMap(m=>{const overlap=intersect(m,rect);return overlap?[overlap]:[]}))})).filter(overlap=>overlap.area>0)
  };
}
