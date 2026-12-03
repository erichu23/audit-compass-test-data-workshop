const fs=require('fs'),vm=require('vm'),assert=require('assert');global.window=global;for(const n of ['baseline','daily-fx','engine','registry','report','report-v2'])vm.runInThisContext(fs.readFileSync('src/'+n+'.js','utf8'));const E=AuditEngine,K=E.KEYS,F=AuditDailyFx,R=AuditRegistry,app=fs.readFileSync('src/app.js','utf8');
function harness(){const ctx={E,K,BASELINE,R,AuditDailyFx:F,data:E.copy(BASELINE),config:{fxMode:'daily',dailyFx:[{date:'2025-01-01',currency:'USD',rate:9}],dailyFxUnits:{USD:1},dailyFxRule:'original'},registryFilter:{},snapshot:()=>({}),resetFlowFilters(){},persist(){},render(){},toast(){},makeProjectCheckpoint(){return {};},recalc(opts){assert.equal(opts.preserveRows,true);},sourceLabel:'old',dailyRatesForConfig:c=>F.attach({USD:c.fx||E.DEFAULT_FX,...c.rates},c.dailyFx,{units:c.dailyFxUnits,match:c.dailyFxRule||'exact'})};vm.createContext(ctx);vm.runInContext(app.slice(app.indexOf('async function importFiles('),app.indexOf('function editRow(')),ctx);return ctx;}
const file=p=>({name:'项目.json',size:100,text:async()=>JSON.stringify(p)});
(async()=>{
 for(const version of [1,2]){const d=E.copy(BASELINE);d[K.flow].rows[0][9]=123.45;const saved={version,label:'旧项目',config:{fx:7,rates:{USD:7},registryRecords:[{name:'原始工商',days:456,start:'2020-01-01'}]},data:d,...(version===2?{template:E.copy(d)}:{})};const ctx=harness();await ctx.importFiles([file(saved)]);assert.equal(JSON.stringify(ctx.data),JSON.stringify(d));assert.equal(JSON.stringify(ctx.generationSource),JSON.stringify(d));assert.equal(JSON.stringify(ctx.config.registryRecords),JSON.stringify(saved.config.registryRecords));for(const k of ['fxMode','dailyFx','dailyFxUnits','dailyFxRule'])assert(!Object.hasOwn(ctx.config,k));assert.equal(ctx.config.fx,7);}
 const d=Object.fromEntries(Object.entries(BASELINE).map(([k,t])=>[k,{headers:t.headers,rows:[]}]));d[K.company].rows=[['本方',null,null,'母公司']];const r=Array(d[K.flow].headers.length).fill(null);Object.assign(r,{0:'本方',1:'001',3:'交易企业',5:'2025-12-31',6:'12:00:00',7:'JPY',8:100,9:999,10:0,11:888,12:1000,13:777});d[K.flow].rows.push(r);const saved={version:2,label:'每日项目',data:d,template:E.copy(d),config:{fx:7,fxMode:'daily',dailyFx:[{date:'2025-12-31',currency:'JPY',rate:4.47947}],dailyFxUnits:{JPY:100},dailyFxRule:'exact'}};
 const legacyBooks=E.copy(BASELINE);
 const own=new Set(legacyBooks[K.company].rows.map(row=>row[0]));
 const external=legacyBooks[K.flow].rows.find(row=>String(row[3]??'').trim().length>4&&!own.has(row[3]));
 const legacyRecord={name:external[3],capital:'200,000',currency:'CNY',formed:'未提供',insured:0,industry:'未提供',dishonest:'未提供',days:'未提供'};
 const legacyCtx=harness();
 await legacyCtx.importFiles([file({version:1,label:'旧项目工商资本',data:legacyBooks,config:{registryRecords:[legacyRecord]}})]);
 const legacyReport=AuditReportV2.compute(legacyCtx.data,{registry:legacyCtx.config.registryRecords});
 const legacyTable=AuditReportV2.workbook(legacyReport)['本期工商匹配明细'];
 const legacyRow=legacyTable.rows.find(row=>row[0]===legacyRecord.name);
 assert.equal(legacyRow[legacyTable.headers.indexOf('注册资本（万元）')],20);
 assert.equal(legacyRow[legacyTable.headers.indexOf('参保人数')],0);
 assert.equal(legacyRow[legacyTable.headers.indexOf('成立日期')],null);
 assert.equal(legacyRow[legacyTable.headers.indexOf('导入原经营天数')],null);
 assert(!AuditReportV2.render(legacyReport,{forExport:true}).includes('未提供'));
 assert.deepEqual(JSON.parse(JSON.stringify(legacyCtx.config.registryRecords)),[legacyRecord]);
 const ctx=harness();await ctx.importFiles([file(saved)]);assert.equal(JSON.stringify(ctx.data),JSON.stringify(d));assert.equal(JSON.stringify(ctx.config.dailyFx),JSON.stringify(saved.config.dailyFx));assert.equal(E.analysis(ctx.data,{first:2025,last:2025,rates:ctx.dailyRatesForConfig(ctx.config)}).in,4.48);
 const before=JSON.stringify(ctx.data),bad=E.copy(saved);bad.config.dailyFx[0].date='2025-12-30';await assert.rejects(ctx.importFiles([file(bad)]),/缺失/);assert.equal(JSON.stringify(ctx.data),before);
 ctx.rawRegistry=()=>ctx.config.registryRecords||[];ctx.generationSource=E.copy(ctx.data);ctx.reportPeriod={};ctx.registryAsOf='';ctx.bounds=()=>({});vm.runInContext(app.slice(app.indexOf('function snapshot(){'),app.indexOf('function renameCompanies(')),ctx);const snap=ctx.snapshot();ctx.config.dailyFxUnits.JPY=1;ctx.restoreRegistryDateState(snap);assert.equal(ctx.config.dailyFxUnits.JPY,100);
 console.log('PASS: actual JSON v1/v2 import clears inherited daily mode and preserves all raw rows/template/registry; daily project reopens unchanged; invalid rates rejected before mutation; undo restores daily options');
})().catch(e=>{console.error(e);process.exit(1)});
