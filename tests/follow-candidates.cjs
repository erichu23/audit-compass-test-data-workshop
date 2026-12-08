const fs=require('fs'),vm=require('vm'),assert=require('assert');global.window=global;for(const n of ['baseline','engine','registry','report'])vm.runInThisContext(fs.readFileSync('src/'+n+'.js','utf8'));const E=AuditEngine,K=E.KEYS,d=Object.fromEntries(Object.entries(BASELINE).map(([k,t])=>[k,{headers:t.headers,rows:[]}]));d[K.company].rows=[['甲',null,null,'母公司'],['乙',null,null,'子公司']];d[K.customer].rows=[['甲',null,'部分匹配企业']];
function add(own,name,input,output){const r=Array(d[K.flow].headers.length).fill(null);Object.assign(r,{0:own,1:'001',2:'银行',3:name,5:'2025-01-01',6:'12:00:00',7:'CNY',8:input,9:input,10:output,11:output,12:0,13:0});d[K.flow].rows.push(r);}
add('甲','单向收款企业',1000000,0);add('甲','单向付款企业',0,2000000);add('甲','重合边界企业',1000000,200000);add('甲','部分匹配企业',30000000,10000000);add('乙','部分匹配企业',1000000,200000);add('甲','零金额企业',0,0);add('甲','',9000000,0);add('甲','乙',99000000,0);
for(let i=0;i<37;i++)add(i%2?'甲':'乙',i%2?null:'  ',0,1000);
const before=JSON.stringify(d),settings={from:'2025-01-01',to:'2025-12-31',criteria:{overlapAmount:0,overlapPercent:0,unknownAmount:0}},m=AuditReport.compute(d,settings),s=m.sections.find(s=>s.id==='follow'),over=s.charts[0],unknown=s.charts[1];
assert.equal(over.rows[0][1],3);assert.equal(over.rows[0][2],10);assert.equal(over.rows[0][5],2.037);assert.equal(over.rows[0][6],38);assert.equal(over.rows[1][1],2);
const unknownList=s.tables.find(t=>t.name==='未识别客商关系明细'),partial=unknownList.rows.find(r=>r[0]==='部分匹配企业');assert.equal(partial[2],1);assert.equal(partial[3],1);assert.equal(partial[4],.2);assert.equal(partial[5],1);
assert.equal(unknown.rows.at(-1)[1],0);assert.equal(unknown.rows[0][1],5); assert.equal(unknown.rows[1][1],1); // blank aggregated into one object in 5-10m; internal excluded
const empty=unknownList.rows.find(r=>r[0]==='【对手方为空】');assert.equal(empty[2],9);assert.equal(empty[3],1);assert.equal(empty[4],.037);assert.equal(empty[5],37);
const hit=s.tables.find(t=>t.name==='收支重合明细');assert(hit.rows.some(r=>r[0]==='单向收款企业'&&r[1]===0));
const defaults=AuditReport.compute(d,{from:'2025-01-01',to:'2025-12-31'}).sections.find(s=>s.id==='follow');assert.equal(defaults.charts[0].rows[0][1],3);assert(!defaults.tables.find(t=>t.name==='收支重合明细').rows.some(r=>r[0]==='单向收款企业'));
const html=AuditReport.render(AuditReport.selectSections(m,['follow']),{allRows:true,forExport:true});assert(html.includes('包含单向交易')&&html.includes('组合匹配'));assert.equal(JSON.stringify(d),before);
console.log('PASS: one-way ratio zero in first band, blank names/null/spaces aggregated with all counts; zero-only/internal excluded from overlap, pair-matched flows excluded before unknown aggregation, independent filters, boundary 20%, raw rows unchanged, exported descriptions');
vm.runInThisContext(fs.readFileSync('src/report-v2.js','utf8'));
const v2=AuditReportV2.compute(d,settings).sections.find(section=>section.id==='follow');
assert.deepEqual(v2.charts[0].rows[0].filter((_,i)=>i!==4&&i!==7),['<20%',2,1,1,2,1]);
assert.deepEqual(v2.charts[1].rows[1].filter((_,i)=>i!==4&&i!==7),['5～<10百万',0,0,0,0,0]);
const v2Unknown=v2.tables.find(t=>t.name==='未识别客商关系明细');
const v2Overlap=v2.tables.find(t=>t.name==='收支重合明细');
for(const table of [v2Unknown,v2Overlap,v2.tables.at(-1)])assert(!table.rows.flat().includes('【对手方为空】'));
assert.equal(v2.tables[0].rows[0][1],4);
assert.equal(v2.tables[0].rows[1][1],5);
assert.equal(v2Unknown.rows.reduce((n,r)=>n+r[2],0),3);
assert.equal(v2.tables[0].rows[1][4],2.4);
assert.deepEqual(v2Unknown.rows.find(row=>row[0]==='部分匹配企业').slice(2,6),[1,1,.2,1]);
assert.equal(v2Unknown.rows[0][0],'单向付款企业');
const representative=v2.tables[0].rows[1].at(-1);
assert.equal(representative,'其中，单向付款企业交易总额最高，流入金额0.00百万元，流出金额2.00百万元。');
const blankOnly=AuditReportV2.compute(d,{...settings,criteria:{...settings.criteria,unknownAmount:3000000}}).sections.find(section=>section.id==='follow');
assert.equal(blankOnly.tables[0].rows[1].at(-1),'本期无符合筛选条件的对手方。');
assert.equal(JSON.stringify(d),before);

d[K.employee].rows=[['甲',null,'王小明'],['甲',null,' 王小明 '],['甲',null,'林小红'],['甲',null,'赵小亮'],['甲',null,'五字符员工'],['甲',null,' ']];
d[K.related].rows=[['甲','王小明','董事'],['甲','刘小华','监事']];
add('甲','王小明',500,0);
add('乙','王小明',0,300);
add('甲','刘小华',200,0);
add('乙','陈小雨',0,100);
add('乙','赵小亮',0,50);
add('乙',' 欧阳小雨 ',0,50);
add('甲','五字符员工',1000,0);
add('甲','林小红',9000,0);
d[K.flow].rows.at(-1)[5]='2024-06-30';
const fiscal=AuditReportV2.fiscalPeriod(2025,'06-30');
const people=AuditReportV2.compute(d,{...settings,...fiscal,cut:'06-30'}).sections.find(section=>section.id==='people');
const [total,employee,officer,other]=people.tables[0].rows;
assert.deepEqual([total[1],employee[1],officer[1],other[1]],[5,1,1,3]);
assert.deepEqual(total.slice(2,8),[.0007,2,1,.0005,4,1]);
assert.deepEqual(employee.slice(2,8),[.0005,1,500/700,0,0,0]);
assert.equal(officer[5],.0003);
assert.equal(other[5],.0002);
assert(people.tables[1].rows.some(row=>row[0]==='赵小亮'&&row[1]==='其他个人'));
assert(!people.tables[1].rows.some(row=>row[0]==='林小红'||row[0]==='五字符员工'));
assert.equal(people.tables.at(-1).rows[0][1],'本类别合计');
console.log('PASS: V2 excludes blank-name inflow and outflow from both follow-up sections and assigns a name to one personal category');

function personalFlow(own,name,input,output,fields={}){
 add(own,name,input,output);
 Object.assign(d[K.flow].rows.at(-1),{20:'个人',...fields});
}
personalFlow('甲','阿尔贝托·陈',2000000,0,{23:'普通员工'});
personalFlow('乙','阿尔贝托·陈',0,3000000);
personalFlow('甲','林大成',1000000,0);
personalFlow('甲','陆经理',9000000,0,{23:'董事、总经理'});
personalFlow('甲','周先生',9000000,0,{18:'董监高'});
personalFlow('甲','刘小华',9000000,0);
personalFlow('甲','钟晓',9000000,0,{20:'其他'});
personalFlow('甲','董晓红',9000000,0,{5:'2024-12-31'});
personalFlow('甲','乙',9000000,0);
d[K.employee].rows.push(['甲',null,'沈先生','财务负责人']);
personalFlow('甲','沈先生',9000000,0);
const personalInput=JSON.stringify(d);
const personalReport=AuditReportV2.compute(d,settings);
const otherPeople=personalReport.sections.find(section=>section.id==='people');
assert.deepEqual(otherPeople.overview,[2,3,2,3,1,6,3,2,1]);
assert.deepEqual(otherPeople.overviewHighlight,{name:'阿尔贝托·陈',measure:5,inflow:2,outflow:3});
assert(otherPeople.tables[1].rows.some(row=>row[0]==='钟晓'));
assert(!otherPeople.tables[1].rows.some(row=>row[0]==='阿尔贝托·陈'));
assert.equal(JSON.stringify(d),personalInput);
console.log('PASS: executive other-person card matches typed personal flows, checks position and related-party roles, deduplicates and respects period');

// Keep both rankings on their own eligible transaction sets.
add('甲','示例保险公司',8000000,6000000);
const internalEntity=E.blacklist.find(name=>name.length>4);
d[K.company].rows.push([internalEntity]);
const splitSettings={...settings,criteria:{overlapPercent:20,overlapAmount:0,unknownAmount:0},
 registry:[{name:internalEntity,formed:'2024-10-01',insured:3,capital:10000,penalties:2,dishonest:'是'}]};
const eligibleModel=AuditReportV2.compute(d,splitSettings);
personalFlow('甲',' 乙 ',900000000,900000000);
add('甲',' '+internalEntity+' ',900000000,900000000);
add('甲','   ',900000000,900000000);
const splitModel=AuditReportV2.compute(d,splitSettings);
const focusIds=new Set(['compliance-checks','registry','people','follow']);
const focusSections=model=>model.sections.filter(section=>focusIds.has(section.id));
assert.deepEqual(focusSections(splitModel),focusSections(eligibleModel));
const split=splitModel.sections.find(s=>s.id==='follow');
const union=split.tables.find(t=>t.focusRanking);
assert.equal(split.tables.filter(t=>t.focusRanking).length,1);
const turnoverIndex=union.headers.indexOf('交易总额（百万）');
const partialRow=union.rows.find(r=>r[1]==='部分匹配企业');
assert.equal(partialRow[turnoverIndex],41.2);
assert.equal(partialRow[union.headers.indexOf('收支重合')],'是');
assert.equal(partialRow[union.headers.indexOf('未识别客商关系')],'未识别');
const oneWay=union.rows.find(r=>r[1]==='单向付款企业');
assert.equal(oneWay[union.headers.indexOf('收支重合')],'');
assert.equal(oneWay[union.headers.indexOf('未识别客商关系')],'未识别');
assert(union.rows.some(r=>r[0]==='银行／基金／保险／理财／大学／社保／公积金／金库（1个）'&&r[turnoverIndex]===14));
assert(union.rows.some(r=>r[1]==='示例保险公司'));
assert(!union.rows.some(r=>['乙','【对手方为空】'].includes(r[1])));
const workbook=AuditReportV2.workbook(splitModel);
assert(workbook[union.name]);
assert.equal(split.overviewHighlights[1].name,'示例保险公司');
assert.equal(split.overviewHighlights[1].measure,14);
assert.equal(split.overviewHighlights[0].name,'示例保险公司');
assert.equal(split.overviewHighlights[0].measure,.75);
assert(split.tables[0].rows[0].at(-1).includes('75.00%，示例保险公司'));
const onlyInstitutions=AuditReportV2.compute(d,{...splitSettings,criteria:{...splitSettings.criteria,overlapPercent:70}});
const institutionOverlap=onlyInstitutions.sections.find(s=>s.id==='follow');
assert.equal(institutionOverlap.overviewHighlights[0].name,'示例保险公司');
assert.equal(institutionOverlap.overviewMetrics[0][0],1);
assert(split.tables[0].rows[1].at(-1).includes('示例保险公司交易总额最高'));
for(const label of ['理财','社保','公积金'])personalFlow('甲','示例'+label,50000000,50000000);
const allKeywords=AuditReportV2.compute(d,splitSettings);
const personalGroup=allKeywords.sections.find(s=>s.id==='people');
assert.equal(personalGroup.overview[0],5); // two named people and three classified institutions
assert(['示例理财','示例社保','示例公积金'].includes(personalGroup.overviewHighlight.name));
assert.equal(personalGroup.overviewHighlight.measure,100);
const features=allKeywords.sections.find(s=>s.id==='features');
assert(features.externalTop20.table.rows.some(r=>String(r[0]).startsWith('银行／基金／保险／理财／大学／社保／公积金／金库（4笔）')));
console.log('PASS: 2.3.4 merges the two ranking populations, omits internal/empty names, and groups insurers with institutions');

const unionData=Object.fromEntries(Object.entries(BASELINE).map(([name,t])=>[name,{headers:t.headers,rows:[]}]));
unionData[K.company].rows=[['甲']];
function addRankingParty(name,inflow,outflow,knownCustomer){
 if(knownCustomer)unionData[K.customer].rows.push(['甲',null,name]);
 const row=Array(unionData[K.flow].headers.length).fill(null);
 Object.assign(row,{0:'甲',1:'001',3:name,5:'2025-01-01',6:'12:00:00',7:'CNY',8:inflow,10:outflow});
 unionData[K.flow].rows.push(row);
}
addRankingParty('两项共同命中企业',900000,900000,false);
for(let i=0;i<21;i++){
 addRankingParty('收支样本企业'+i,100000-i*1000,100000-i*1000,true);
 addRankingParty('未识别样本企业'+i,200000-i*1000,0,false);
}
const unionOnly=AuditReportV2.compute(unionData,{...settings,criteria:{overlapPercent:20,overlapAmount:0,unknownAmount:0}})
 .sections.find(s=>s.id==='follow').tables.find(t=>t.focusRanking);
const listedNames=unionOnly.rows.filter(row=>typeof row[0]==='number').map(row=>row[1]);
assert.equal(listedNames.length,39);
assert.equal(new Set(listedNames).size,39);
assert(listedNames.includes('两项共同命中企业'));
for(const prefix of ['收支样本企业','未识别样本企业']){
 assert(listedNames.includes(prefix+'18'));
 assert(!listedNames.includes(prefix+'19'));
}
