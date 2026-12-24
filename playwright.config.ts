import {defineConfig} from "@playwright/test";
export default defineConfig({testDir:"./tests", use:{browserName:"chromium",viewport:{width:640,height:360},deviceScaleFactor:1,launchOptions:process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:undefined},workers:1,reporter:"list"});
