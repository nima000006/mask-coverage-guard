import {test,expect} from "@playwright/test";
import {assertMaskCoverage,inspectMasks,measureCoverage,unionArea} from "../src/index.js";

test("union avoids double-counting, including negative coordinates",()=>{
  expect(unionArea([{x:-5,y:-5,width:10,height:10},{x:0,y:0,width:10,height:10}])).toBe(175);
  expect(unionArea([])).toBe(0);
});
test("clips to viewport and sums mask-protected intersections once",()=>{
  const r=measureCoverage({x:0,y:0,width:100,height:100},
    [{x:-10,y:0,width:50,height:25},{x:20,y:10,width:20,height:30}],
    [{name:"Save",rect:{x:20,y:10,width:20,height:15}}]);
  expect(r.coveredArea).toBe(1300);
  expect(r.ratio).toBe(.13);
  expect(r.protectedOverlaps).toEqual([{name:"Save",area:300}]);
});
test("rejects malformed or empty viewport",()=>{
  expect(()=>measureCoverage({x:0,y:0,width:0,height:100},[])).toThrow();
  expect(()=>unionArea([{x:0,y:0,width:NaN,height:1}])).toThrow();
});
const fixture=`<!DOCTYPE html><style>*{box-sizing:border-box}body{margin:0;background:#f8fafc;color:#17233a;font:16px Arial}s{display:block}.card{position:absolute;left:40px;top:40px;width:560px;height:280px;background:white;border:1px solid #c8d6e5;padding:30px;border-radius:12px}#timestamp{position:absolute;top:24px;right:24px;width:120px;height:24px}#save{position:absolute;bottom:25px;right:25px;width:112px;height:42px;border:0;border-radius:8px;background:#1a705c;color:white;font:16px Arial}</style><main class="card"><h1>Account settings</h1><p>Changes apply to your account.</p><span id="timestamp">10:00:00</span><button id="save">Save</button></main>`;
test("real screenshot: masked Save regression passes visual equality but guard detects it",async({page,browser})=>{
  await page.setContent(fixture);
  const timestamp=page.locator("#timestamp"), save=page.getByRole("button",{name:"Save"});
  const masks=[timestamp,save];
  const before=await page.screenshot();
  const maskedBefore=await page.screenshot({mask:masks});
  await save.evaluate(el=>el.style.background="#B32831");
  const after=await page.screenshot();
  const maskedAfter=await page.screenshot({mask:masks});
  expect(after.equals(before)).toBe(false);
  expect(maskedAfter.equals(maskedBefore)).toBe(true);
  await expect(assertMaskCoverage(page,{masks,maxRatio:.1,protectedControls:[{name:"Save",locator:save}]})).rejects.toThrow('Mask overlaps "Save"');
  const r=await inspectMasks(page,{masks,protectedControls:[{name:"Save",locator:save}]});
  expect(r.ratio).toBeLessThan(.1);
  expect(r.protectedOverlaps).toEqual([{name:"Save",area:4704}]);
  console.log("Chromium",browser.version(),"masked screenshot equal:",maskedAfter.equals(maskedBefore),"unmasked equal:",after.equals(before),"ratio:",r.ratio);
});
test("timestamp-only mask passes guard and catches changed Save in screenshots",async({page})=>{
  await page.setContent(fixture);
  const timestamp=page.locator("#timestamp"),save=page.getByRole("button",{name:"Save"});
  const options={masks:[timestamp],protectedControls:[{name:"Save",locator:save}],maxRatio:.05};
  const r=await assertMaskCoverage(page,options);
  expect(r.ratio).toBe(.0125);
  const before=await page.screenshot({mask:[timestamp]});
  await timestamp.evaluate(el=>el.textContent="11:00:00");
  expect((await page.screenshot({mask:[timestamp]})).equals(before)).toBe(true);
  await save.evaluate(el=>el.style.background="#B32831");
  expect((await page.screenshot({mask:[timestamp]})).equals(before)).toBe(false);
});
test("oversized mask fails; repeated masks do not double count",async({page})=>{
  await page.setContent(fixture);
  const mask=page.locator(".card");
  const first=await inspectMasks(page,{masks:[mask],maxRatio:1});
  const repeated=await inspectMasks(page,{masks:[mask,mask],maxRatio:1});
  expect(repeated.coveredArea).toBe(first.coveredArea);
  await expect(assertMaskCoverage(page,{masks:[mask],maxRatio:.1})).rejects.toThrow("exceeds");
});
test("missing selectors fail closed",async({page})=>{
  await page.setContent(fixture);
  const report=await inspectMasks(page,{masks:[page.locator("#missing")],protectedControls:[{name:"Missing",locator:page.locator("#missing")}]});
  expect(report.violations).toHaveLength(2);
});
