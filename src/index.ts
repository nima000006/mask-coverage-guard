import type { Locator, Page } from "@playwright/test";
import { measureCoverage, type Rect, type ProtectedRect, type Coverage } from "./geometry.js";
export * from "./geometry.js";

export type GuardOptions = {
  masks: readonly Locator[];
  protectedControls?: readonly {name: string; locator: Locator}[];
  /** Allowed fraction of viewport area, from 0 to 1 (default 0.1). */
  maxRatio?: number;
};

export type GuardReport = Coverage & { violations: string[]; maskBoxes: Rect[] };

export async function inspectMasks(page: Page, options: GuardOptions): Promise<GuardReport> {
  const maxRatio=options.maxRatio??0.1;
  if (!Number.isFinite(maxRatio) || maxRatio<0 || maxRatio>1) throw new RangeError("maxRatio must be between 0 and 1");
  const {width,height}=await page.evaluate(()=>({width:window.innerWidth,height:window.innerHeight}));
  const maskBoxes:Rect[]=[];
  const violations:string[]=[];
  for(const [index,locator] of options.masks.entries()){
    if(locator.page()!==page) throw new Error("All masks must belong to this page");
    const matches=await locator.all();
    if(matches.length===0) violations.push(`Mask ${index+1} has no matches`);
    for(const match of matches){
      const box=await match.boundingBox();
      if(box) maskBoxes.push(box);
    }
  }
  const protectedRects:ProtectedRect[]=[];
  for(const control of options.protectedControls??[]){
    if(control.locator.page()!==page) throw new Error("All protected controls must belong to this page");
    let visible=0;
    for(const match of await control.locator.all()){
      const box=await match.boundingBox();
      if(box){protectedRects.push({name:control.name,rect:box});visible++}
    }
    if(!visible) violations.push(`Protected control "${control.name}" has no visible matches`);
  }
  const coverage=measureCoverage({x:0,y:0,width,height},maskBoxes,protectedRects);
  if(coverage.ratio>maxRatio) violations.push(`Mask coverage ${(coverage.ratio*100).toFixed(2)}% exceeds ${(maxRatio*100).toFixed(2)}%`);
  for(const overlap of coverage.protectedOverlaps) violations.push(`Mask overlaps "${overlap.name}" by ${overlap.area.toFixed(2)} CSS px²`);
  return {...coverage,maskBoxes,violations};
}

export async function assertMaskCoverage(page:Page, options:GuardOptions):Promise<GuardReport>{
  const report=await inspectMasks(page,options);
  if(report.violations.length) throw new Error("Mask coverage guard failed:\n"+report.violations.join("\n"));
  return report;
}
