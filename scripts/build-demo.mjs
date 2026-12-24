import {readFileSync,writeFileSync} from "node:fs";
const source=readFileSync("dist/geometry.js","utf8");
const template=readFileSync("scripts/demo.template.html","utf8");
writeFileSync("demo.html",template.replace("/* GEOMETRY */",()=>source.replace(/^export /gm,"")));
