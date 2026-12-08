// Independent baseline for the second report template.
(function(g){
'use strict';
const E=g.AuditEngine,K=E.KEYS;
const day=v=>String(v??'').slice(0,10);
const clean=v=>String(v??'').trim();
function isShortCounterpartyName(value){
 const name=clean(value);
 return name!==''&&[...name].length<=4;
}
const key=(a,b)=>JSON.stringify([String(a??'').trim(),String(b??'').trim()]);
const missingAppendixTitle='附录1 缺失资金记录的被审计单位及账号明细';
const defaultLargeThreshold=1000000;
const accountSectionTitle='1.1.1 已上传资金账户分析';
const institutionKeywords=['银行','基金','保险','理财','大学','社保','公积金','金库'];
const institutionName=name=>institutionKeywords.some(keyword=>name.includes(keyword));
const institutionGroup=institutionKeywords.join('／');
const focusScopeNote='以下数据分析已剔除被审计单位合并范围内各单位之间的交易往来，同时剔除交易对手方为空的数据';
const followTitleNote='（收支重合和未识别客商关系）';
const largeExternalDetailTitle='1.2.1.1 重点关注：合并范围外大额单笔交易明细（不包括对手方为空）';
const blankMemoTitle='1.2.1.2 摘要信息为空的交易分析';
const internalEntitySummaryTitle='1.3.1 合并范围内交易按被审计单位汇总';
const blankPartyTitle='1.3.2 交易对手方信息为空的交易分析（一般银行交易，通过批量支付）';
const thirdPartyConcentrationTitle='1.3.3 第三方资金流水集中度分析（第三方按对手方交易详情见2.3）（百万）';
const largeExternalScope='合并范围外（不包括对手方为空）';
const largeDetailColumns=[2,3,4,5,15,14,6,7,8,9,10,11,12,13];
const amount=v=>v/100000000;
const capitalHeader='注册资本（万元）';
const capitalCnyHeader='注册资本（折合人民币万元）';
const capitalInWan=value=>typeof value==='number'?value/10000:value;
const ratio=(a,b)=>b?a/b:0;
const categories=['客户','供应商','客商一体','非客商'];
const black=new Set(E.blacklist);
const missingValue='未提供';
const containsOfficerRole=value=>clean(value).split(/[、，,；;／/]/).some(E.isOfficerRole);
const theme=Object.freeze({
 ink:'172438',navy:'153763',accent:'1673FF',fill:'E8F0FA',heading:'203B5D',link:'263A55',muted:'617793',border:'BAC9DA',total:'EEF5FC',
 statuses:{'已上传':{fill:'E5F4E9',text:'236341'},'部分缺失':{fill:'FFF0D7',text:'834C00'},'未上传':{fill:'FBE7E7',text:'972F37'}}
});
const value=(r,i,fx)=>E.rmbCents(r,i,fx);
const aggregate=()=>({in:0,out:0,ins:0,outs:0,n:0});
const turnover=a=>a.in+a.out;
function add(a,r,fx){
 const incoming=value(r,8,fx),outgoing=value(r,10,fx);
 a.in+=incoming;a.out+=outgoing;a.ins+=Number(incoming>0);a.outs+=Number(outgoing>0);a.n++;
 return a;
}
function group(map,k,props,r,fx){
 if(!map.has(k))map.set(k,{...aggregate(),...props});
 return add(map.get(k),r,fx);
}
const sortBy=(items,metric)=>[...items].sort((a,b)=>metric(b)-metric(a)||a.name.localeCompare(b.name,'zh-CN'));
function overviewHighlight(item,measure){
 if(!item)return null;
 return {name:item.name,measure:measure??amount(turnover(item)),inflow:amount(item.in),outflow:amount(item.out)};
}
const highestTurnoverHighlight=items=>overviewHighlight(sortBy(items,turnover)[0]);
const financial=a=>[amount(a.in),a.ins,amount(a.out),a.outs,amount(turnover(a)),a.n];
const totalHeaders=['交易总额（百万）','交易笔数','交易占比'];
const moneyHeaders=['流入金额（百万元）','流入笔数','流出金额（百万元）','流出笔数',...totalHeaders.slice(0,2)];
const rangeLabel=(a,b)=>a&&b?a+' ～ '+b:'无流水';
function fiscalPeriod(year,cut){
 const end=year+'-'+cut;
 const start=new Date(Date.parse((year-1)+'-'+cut+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 return {from:start,to:end};
}
const overlaps=(start,end,from,to)=>(!start||day(start)<=to)&&(!end||day(end)>=from);
function scopeData(data,rows,own,from,to,cut){
 const years=[];
 for(let y=Number(from.slice(0,4));y<=Number(to.slice(0,4))+1;y++){
  const period=fiscalPeriod(y,cut);
  if(overlaps(period.from,period.to,from,to))years.push(y);
 }
 const fiscalYears=new Set(years);
 const periods=r=>Array.from({length:10},(_,i)=>[r[5+i*4],r[6+i*4]]).filter(([a,b])=>a||b);
 const filterDates=(k,a,b)=>data[K[k]].rows.filter(r=>overlaps(r[a],r[b],from,to));
 const sources={
  company:data[K.company].rows.filter(r=>{const p=periods(r);return !p.length||p.some(([a,b])=>overlaps(a,b,from,to));}),
  bank:filterDates('bank',6,8),flow:rows,related:data[K.related].rows,
  customer:filterDates('customer',7,8),supplier:filterDates('supplier',7,8),employee:filterDates('employee',4,5),
  balance:data[K.balance].rows.filter(r=>fiscalYears.has(Number(r[3]))),
  gl:data[K.gl].rows.filter(r=>fiscalYears.has(Number(r[1])))
 };
 const expectedAccounts=new Set(sources.bank.filter(r=>own.has(r[2])&&r[0]).map(r=>key(r[2],clean(r[0]))));
 const actualAccounts=new Set(rows.filter(r=>own.has(r[0])&&r[1]).map(r=>key(r[0],clean(r[1]))));
 const absent=(expected,actual)=>[...expected].filter(k=>!actual.has(k)).length;
 const currency=v=>{const code=E.currencyCode(v);return code==='RMB'?'CNY':code;};
 const balanceKey=(company,account,year,code)=>JSON.stringify([clean(company),clean(account),Number(year),currency(code)]);
 const uploadedBank=new Set(sources.bank.map(r=>key(r[2],r[0])));
 const detectedAccounts=new Set(actualAccounts);
 for(const r of sources.balance)if(own.has(r[0])&&r[1])detectedAccounts.add(key(r[0],r[1]));
 for(const r of rows)if(own.has(r[3])&&r[4])detectedAccounts.add(key(r[3],r[4]));
 const requiredBalance=new Set();
 for(const year of years){
  const period=fiscalPeriod(year,cut),start=period.from>from?period.from:from,end=period.to<to?period.to:to;
  for(const r of sources.bank)if(own.has(r[2])&&r[0]&&overlaps(r[6],r[8],start,end))requiredBalance.add(balanceKey(r[2],r[0],year,r[4]));
  for(const r of rows)if(own.has(r[0])&&r[1]&&day(r[5])>=start&&day(r[5])<=end)requiredBalance.add(balanceKey(r[0],r[1],year,r[7]));
 }
 const status=Object.entries(sources).map(([k,list])=>{
  const col=k==='bank'?2:0,valid=list.filter(r=>own.has(r[col]));
  const uploaded=data[K[k]].rows.length>0;
  if(k==='company'){
   const masterCompanies=new Set(data[K.company].rows.map(r=>clean(r[0])).filter(Boolean));
   const flowCompanies=new Set(rows.map(r=>clean(r[0])).filter(Boolean));
   const missingCompanies=[...flowCompanies].filter(n=>!masterCompanies.has(n));
   return [k,!uploaded?'未上传':missingCompanies.length?'部分缺失':'已上传',masterCompanies.size,missingCompanies.length?'所选期间流水中 '+missingCompanies.length+' 家本方单位未在被审计单位主档：'+missingCompanies.join('、'):'被审计单位主档已覆盖所选期间流水的全部本方单位。'];
  }
  if(['related','customer','supplier','employee'].includes(k)){
   return [k,uploaded?'已上传':'未上传',valid.length,uploaded?'已上传；本期有效记录 '+valid.length+' 条。':'当前无已上传记录。'];
  }
  const covered=new Set(valid.map(r=>r[col])),gaps=[];
  const missing=absent(own,covered);
  if(missing)gaps.push(missing+' 家本期无记录');
  const requiredColumns=data[K[k]].headers.map((h,i)=>h.includes('*')?i:-1).filter(i=>i>=0);
  const invalid=list.filter(r=>requiredColumns.some(i=>!clean(r[i]))).length;
  if(invalid)gaps.push(invalid+' 条记录缺少必填字段');
  if(k==='flow'&&absent(expectedAccounts,actualAccounts))gaps.push(absent(expectedAccounts,actualAccounts)+' 个主档账号本期无流水');
  if(k==='bank'&&absent(detectedAccounts,uploadedBank))gaps.push(absent(detectedAccounts,uploadedBank)+' 个本期流水或余额表识别账号未匹配主档');
  if(k==='balance'){
   const booked=new Set(valid.map(r=>balanceKey(r[0],r[1],r[3],r[4])));
   const unbooked=absent(requiredBalance,booked);
   if(unbooked)gaps.push(unbooked+' 个账号对账年份及币种组合缺余额表');
  }
  if(k==='gl'||k==='balance'){
   const companyYears=new Set(valid.map(r=>key(r[0],Number(r[k==='gl'?1:3]))));
   const missingYears=years.reduce((n,y)=>n+[...own].filter(name=>!companyYears.has(key(name,y))).length,0);
   if(missingYears)gaps.push(missingYears+' 个公司财年缺记录');
  }
  const state=!uploaded?'未上传':gaps.length?'部分缺失':'已上传';
  if(k==='gl'||k==='balance')gaps.push('对账年份 '+years.join('、'));
  return [k,state,valid.length,gaps.join('；')||'本期资料完整。'];
 });
 return {sources,status};
}
const criteriaDefaults={daysMin:0,daysMax:365,insuredMax:50,capitalMinWan:0,capitalMaxWan:10,paidMin:20,paidMax:50,overlapAmount:0,overlapPercent:20,unknownAmount:0};
const optionalFollowAmounts=new Set(['overlapAmount','unknownAmount']);
const criteriaFields={
 registryDays:[['daysMin','经营天数下限'],['daysMax','经营天数上限']],
 registryInsured:[['insuredMax','参保人数上限']],
 registryCapital:[['capitalMinWan','注册资本下限（万元）'],['capitalMaxWan','注册资本上限（万元）']],
 registryPaid:[['paidMin','实缴比例下限（%）'],['paidMax','实缴比例上限（%）']],
 registry:[['daysMin','经营天数下限'],['daysMax','经营天数上限'],['insuredMax','参保人数上限'],['capitalMinWan','注册资本下限（万元）'],['capitalMaxWan','注册资本上限（万元）'],['paidMin','实缴比例下限（%）'],['paidMax','实缴比例上限（%）']],
 overlap:[['overlapAmount','交易总额下限（元／原币）'],['overlapPercent','收支重合比例下限（%）']],
 unknown:[['unknownAmount','交易总额下限（元／原币）']]
};
function parseCriteria(input,current={}){
 const next={...criteriaDefaults,...current};
 for(const [key,value]of Object.entries(input)){
  if(!Object.hasOwn(criteriaDefaults,key))continue;
  const n=Number(value);
  const percent=key==='paidMin'||key==='paidMax'||key==='overlapPercent';
  if(!optionalFollowAmounts.has(key)&&String(value).trim()===''||!Number.isFinite(n)||n<0||percent&&n>100||['daysMin','daysMax','insuredMax'].includes(key)&&!Number.isInteger(n))throw Error('请输入有效的非负筛选数值，比例须在 0–100 之间。');
  next[key]=n;
 }
 if(next.daysMin>next.daysMax||next.paidMin>next.paidMax||next.capitalMinWan>next.capitalMaxWan)throw Error('筛选下限不能大于上限。');
 return next;
}
// The report template shows disjoint rank bands; the engine exposes cumulative ranks.
function rankBands(rows,labels=['合计','前五大','第6–10大','第11–20大','非前20大']){
 return labels.map((label,i)=>[label,...rows[i].map((v,j)=>i===2||i===3?v-rows[i-1][j]:v)]);
}
function compute(data,settings={}){
 const source=data[K.flow],all=source.rows;
 const dates=all.map(r=>day(r[5])).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
 const minimum=dates[0],maximum=dates.at(-1);
 const from=settings.from||minimum||'2023-01-01',to=settings.to||maximum||'2025-12-31';
 const criteria=parseCriteria({},settings.criteria);
 const threshold=settings.threshold??defaultLargeThreshold,rates=settings.rates??{USD:settings.fx??E.DEFAULT_FX};
 const currencies=[...new Set(all.map(r=>E.currencyCode(r[7])).filter(code=>/^[A-Z]{3}$/.test(code)).map(code=>code==='RMB'?'CNY':code))].sort();
 const originalCurrency=currencies.includes(settings.originalCurrency)?settings.originalCurrency:'';
 const fx=originalCurrency?{...rates,original:true}:rates;
 const fixedFxLabel=Object.entries(rates).map(([code,rate])=>'1 '+code+' = '+formatRate(rate)+' CNY').join('；');
 const fxLabel=rates.importedRmb?'使用流水文件的等值人民币流入、流出和余额':rates.dailyFx?g.AuditDailyFx.describe(rates):fixedFxLabel;
 const sum=rows=>rows.reduce((a,r)=>add(a,r,fx),aggregate());
 const cut=settings.cut||'12-31';
 const periodRows=all.filter(r=>day(r[5])>=from&&day(r[5])<=to);
 const matchesCurrency=r=>!originalCurrency||(E.currencyCode(r[7])==='RMB'?'CNY':E.currencyCode(r[7]))===originalCurrency;
 const rows=periodRows.filter(matchesCurrency);
 if(!originalCurrency&&rates.dailyFx)g.AuditDailyFx.assertCoverage(rows,rates);
 if(rates.importedRmb)E.assertImportedRmb(rows);
 const selectedDates=rows.map(r=>day(r[5])).sort();
 const unknown=[...new Set(periodRows.map(r=>E.currencyCode(r[7])).filter(code=>!rates.dailyFx&&!rates.importedRmb&&code&&!['CNY','RMB'].includes(code)&&!rates[code]))];
 const yearStart=Number(from.slice(0,4)),yearEnd=Number(to.slice(0,4));
 const originalIndex=new Map(all.map((r,i)=>[r,i+2]));
 const a=E.analysis({...data,[K.flow]:{...source,rows}},{cut:'12-31',first:yearStart,last:yearEnd,threshold,fx,excludeBlankConcentration:true,
  concentrationRelatedByPair:true,accountRankDetail:true,sourceRowNumbers:rows.map(r=>originalIndex.get(r))});
 const model={from,to,minimum,maximum,threshold,criteria,registryBounds:settings.registryBounds,rates,fxLabel,originalCurrency,currencies,cut,sections:[],flow:{headers:source.headers,rows:rows.map(r=>E.convertRow([...r],rates))}};
 if(rates.dailyFx){model.fxTables={'每日汇率主档':g.AuditDailyFx.table(rates.dailyFx.records),'逐笔汇率换算明细':g.AuditDailyFx.trace(rows,rates,all)};model.mixedFx=!originalCurrency&&rows.some(r=>g.AuditDailyFx.resolve(rates,r[5],r[7]).source.includes('未折算'));}
 const section=(id,title,note='')=>{
  const item={id,title,note,tables:[],charts:[]};
  model.sections.push(item);return item;
 };
 const table=(s,name,headers,rows,limit)=>s.tables.push({name,headers:headers.map((h,i)=>reportHeader(i===0&&h==='区间'&&/比例|重合/.test(name)?h+'（%）':h)),rows,limit});
 const auditSheets={};
 const addAudit=(section,name,headers,rows,note)=>{
  auditSheets[name]={section,headers,rows,note};
 };
 model.auditSheets=auditSheets;
 const directionHeaders=['流入金额（百万元）','流入笔数','流入占比','流出金额（百万元）','流出笔数','流出占比'];
 const directions=(x,total)=>[amount(x.in),x.ins,ratio(x.in,total.in),amount(x.out),x.outs,ratio(x.out,total.out)];
 const stacked=(section,name,items,{detail=true,first='区间',countLabel='对手方数量',denominator}={})=>{
  const total=denominator||totals(items.map(x=>x[2]));
  const rows=items.map(([label,n,x])=>[label,n,...directions(x,total)]);
  section.charts.push({name,kind:'stacked',rows});
  if(detail){
   table(section,name,[first,countLabel,...directionHeaders],rows);
   section.tables.at(-1).grouped=true;
  }
 };
 const relatedByName=E.counterpartyRelationships(data),categoryByName=E.counterpartyCategories(data);
 const relatedPairTypes=new Map();
 for(const row of data[K.related].rows){if(!clean(row[0])||!clean(row[1]))continue;const pair=key(row[0],row[1]);if(!relatedPairTypes.has(pair))relatedPairTypes.set(pair,new Set());for(const role of (clean(row[2])||'其他').split('、').map(clean).filter(Boolean))relatedPairTypes.get(pair).add(role);}
 const masterSets=Object.fromEntries(['customer','supplier'].map(k=>[k,new Set(data[K[k]].rows.map(r=>key(r[0],r[2])))]));
 const employeePairs=new Set(data[K.employee].rows.filter(r=>clean(r[0])&&clean(r[2])).map(r=>key(r[0],r[2])));
 const employeeOfficerPairs=new Set(data[K.employee].rows.filter(r=>clean(r[0])&&clean(r[2])&&containsOfficerRole(r[3])).map(r=>key(r[0],r[2])));
 const own=new Set(data[K.company].rows.map(r=>r[0]).filter(Boolean));
 const present=new Set(periodRows.map(r=>r[0]));
 const external=rows.filter(r=>!own.has(r[3]));
 const focusOwnNames=new Set([...own].map(clean));
 const isFocusCounterparty=name=>!!name&&!focusOwnNames.has(name);
 const transactionNature=r=>{
  const name=clean(r[3]);
  return !name?'blank':focusOwnNames.has(name)?'internal':relatedPairTypes.has(key(r[0],name))?'related':'thirdParty';
 };
 const {sources:periodSources,status:sourceStatus}=scopeData(data,periodRows,own,from,to,cut);
 const cover=section('cover','综合分析报告（年审适用）','本页为模拟数据的核验预期值。'+(originalCurrency?'金额只使用 '+originalCurrency+' 原币。资料状态仍基于本期全币种数据。':(rates.importedRmb?'使用流水文件中的等值人民币金额汇总。':'金额折算为人民币后汇总。')+(unknown.length?'未设置汇率的币种 '+unknown.join('、')+' 使用导入表已有的等值人民币列，缺值按 0。':''))+' 最后更新时间为本次报告生成时的北京时间（模拟）。');
 const companyAmounts=new Map([...own].map(name=>[name,0]));
 for(const r of rows){
  if(companyAmounts.has(r[0]))companyAmounts.set(r[0],companyAmounts.get(r[0])+value(r,8,fx)+value(r,10,fx));
 }
 cover.companyNamesByAmount=[...own].sort((a,b)=>companyAmounts.get(b)-companyAmounts.get(a)||a.localeCompare(b,'zh-CN'));
 const timestampParts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
 table(cover,'封面',['项目','当前结果'],[['被审计单位',[...own].join('、')],['系统已有数据期间',rangeLabel(minimum,maximum)],['财务报表期间',rangeLabel(from,to)],['本期首末交易日期',rangeLabel(selectedDates[0],selectedDates.at(-1))],['金额口径',originalCurrency?'原币 '+originalCurrency:rates.importedRmb?'使用流水文件的等值人民币':'折算人民币'],['测试汇率',fxLabel],['报告版本','V1.0 '+timestampParts.year+'年'+Number(timestampParts.month)+'月'+Number(timestampParts.day)+'日']]);
 const simulatedUpdatedAt=timestampParts.year+'-'+timestampParts.month+'-'+timestampParts.day+' '+timestampParts.hour+':'+timestampParts.minute+':'+timestampParts.second;
 const masterList=[['company','被审计单位主档'],['bank','银行账号主档'],['flow','资金交易明细'],['related','关联方主档'],['customer','客户主档'],['supplier','供应商主档'],['employee','员工主档'],['balance','银行科余主档'],['gl','总账科目余额表']];
 table(cover,'分析数据范围',['主档名称','状态','本期记录数','最后更新时间','本期核验说明'],masterList.map(([k,label])=>{
  const [,status,count,note]=sourceStatus.find(r=>r[0]===k);
  return [label,status,count,simulatedUpdatedAt,note];
 }));

 const background=section('background','1 被审计单位企业背景','工商、诉讼、执行和董监高变更资料需另行核验。当前预览可查看主档中的单位、上级公司和行业。');
 table(background,'1.1 被审计单位合并范围分析',['公司名称','上级公司名称','公司职能','所属行业','天眼查清单','被审计单位主档'],periodSources.company.map(r=>[r[0],r[2],r[3],r[4],missingValue,'已上传']));
 for(const [name,label] of [['1.2 重大法律诉讼清单','法律诉讼'],['1.3 失信被执行案件清单','失信被执行案件']])table(background,name,['项目','状态'],[[label,missingValue]]);
 const coverage=section('scope','1.1 资金流水 – 企业及账号范围分析','已上传账号个数为本期已上传流水中，本方名称属于被审计单位主档的公司及账号去重数，包含未列入银行账号清单的流水账号；不按公司家数或账号主档行数计算，也不因原币筛选减少。银行账号清单、科目余额表来源仅检查本期资料中已有的账号是否缺少所选期间的本方流水；其他期间有流水不能代替本期，不将流水有而清单或余额表没有的账号计入这两类。流水中识别的缺失同名账户仍检查同一工作簿全部日期是否已上传该账号本方流水。各来源分别按公司及账号去重，一个账号可命中多类，总数只计一次，因此分类个数之和可能大于总数。');
 const accountKey=(company,account)=>key(clean(company),clean(account));
 const uploaded=new Set(all.filter(r=>clean(r[0])&&clean(r[1])).map(r=>accountKey(r[0],r[1])));
 const periodUploaded=new Set(periodRows.filter(r=>own.has(r[0])&&clean(r[1])).map(r=>accountKey(r[0],r[1])));
 const uploadedAccountCount=periodUploaded.size;
 const missingSources=['流水中识别的缺失同名账户','银行账号清单','科目余额表'];
 const absent=new Map();
 function candidate(company,account,sourceName){
  account=clean(account);
  const k=accountKey(company,account);
  const actual=sourceName==='流水中识别的缺失同名账户'?uploaded:periodUploaded;
  if(!own.has(company)||!account||actual.has(k))return null;
  const reason=sourceName==='流水中识别的缺失同名账户'?'同名付款识别账号，整个工作簿未上传该账号本方流水':sourceName+'有该账号，所选期间未上传该账号本方流水';
  if(!absent.has(k))absent.set(k,{company,account,sources:new Set(),reasons:new Set(),pay:aggregate(),ids:[]});
  const item=absent.get(k);item.sources.add(sourceName);item.reasons.add(reason);return item;
 }
 for(const r of periodRows){
  if(clean(r[0])===clean(r[3])&&clean(r[1])!==clean(r[4])&&E.cents(r[10])>0){
   const item=candidate(r[0],r[4],'流水中识别的缺失同名账户');
   if(item&&matchesCurrency(r)){add(item.pay,r,fx);item.ids.push(r[15]);}
  }
 }
 for(const r of periodSources.bank)candidate(r[2],r[0],'银行账号清单');
 for(const r of periodSources.balance)candidate(r[0],r[1],'科目余额表');
 const missing=[...absent.values()].map(m=>({...m,primary:missingSources.filter(s=>m.sources.has(s)).join('、')})),missingCompanies=[...own].filter(n=>!present.has(n));
 table(coverage,'企业及账号总览',['指标','数量'],[['主档被审计单位',own.size],['本期有流水的被审计单位',[...own].filter(n=>present.has(n)).length],['本期无流水的被审计单位',missingCompanies.length],['已上传账号个数',uploadedAccountCount],['本期流水本方账号',uploadedAccountCount],['整个工作簿本方账号',uploaded.size],['缺失银行账号（去重）',missing.length],...missingSources.map(s=>[s,missing.filter(m=>m.sources.has(s)).length])]);
 table(coverage,'缺失公司',['被审计单位','核验结果'],missingCompanies.map(n=>[n,all.some(r=>r[0]===n)?'本期无流水，工作簿其他日期有流水':'整个工作簿无流水']));
 table(coverage,missingAppendixTitle,['被审计单位','缺失银行账号','归属来源','同名付款笔数','同名付款金额（百万元）','流水号','全部命中来源','说明'],missing.map(m=>[m.company,m.account,m.primary,m.pay.n,amount(m.pay.out),m.ids.join('、'),[...m.sources].join('、'),[...m.reasons].join('；')]));
 for(const metric of ['交易额','期末余额']){
  const ranks=a.ranking.filter(r=>r[0]==='所选合计'&&r[1]===metric);
  const headers=metric==='交易额'?totalHeaders:['期末余额（百万）','交易笔数','期末余额占比'];
  table(coverage,'2.1.2 账户'+metric+'分析',['分布',...headers],rankBands(ranks.map(r=>[r[3]/1e6,r[4],r[5]])));
 }

 const rankBand=rank=>rank<=5?'前五大':rank<=10?'第6–10大':rank<=20?'第11–20大':'非前20大';
 for(const metric of ['交易额','期末余额']){
  addAudit('scope',metric==='期末余额'?'按账户余额分析明细':'按账户交易额分析明细',
   ['排名','排名区间','本方名称','本方账号','核验金额（元）','本期交易笔数','金额占比','余额取数源Excel行','余额取数流水号','余额取数日期','余额取数时间','币种','原币交易后余额'],
   a.accountRankDetail.filter(r=>r[0]===metric).map(([,rank,...detail])=>[rank,rankBand(rank),...detail]),
   '本方名称＋本方账号去重。余额取本期最后一笔交易后余额；同日期、同时间时取源表中靠后的流水。交易额按本期流入与流出相加。先按未换算为百万的金额降序，金额相同按账号排序。');
 }
 addAudit('scope','余额不连续流水明细',['源Excel行','流水号','本方名称','本方账号','交易日期','交易时间','核验结果','原币余额差额'],
  a.exceptions.map(([row,...detail])=>[originalIndex.get(rows[row-2]),...detail]),'用于核对流水余额是否连续；差额按原币计算。发现不连续时，账户余额排名仍取本期最后一笔交易后余额。');
 addAudit('scope','企业账号范围明细',['被审计单位','本方账号','本期流水笔数','是否在银行账号清单','是否在科余主档'],(()=>{
  const tally=new Map();
  const bank=new Set(periodSources.bank.map(r=>accountKey(r[2],r[0])));
  const balance=new Set(periodSources.balance.map(r=>accountKey(r[0],r[1])));
  for(const r of periodRows){
   const k=accountKey(r[0],r[1]);
   if(periodUploaded.has(k))tally.set(k,(tally.get(k)||0)+1);
  }
  return [...tally].map(([k,n])=>[...JSON.parse(k),n,bank.has(k)?'是':'否',balance.has(k)?'是':'否']);
 })(),'本期流水中本方属于被审计单位且账号非空，以公司＋账号去重。此表按本期全币种统计。');

 const thresholdLabel='大额单笔交易人民币'+thresholdNumber.format(threshold/10000)+'万元以上'+(threshold===defaultLargeThreshold?'【系统默认】':'【用户自定义】');
 const features=section('features','1.2 资金流水-大额单笔交易分析',thresholdLabel+'（含阈值）。大额单笔汇总及明细按该阈值筛选。单笔交易图表分别按本期合并范围外（不包括对手方为空）、合并范围内、对手方名称为空的全量流水分组，金额占比分母为各自范围的交易总额，方向占比分母为各自范围的同方向金额。对手方为空仅判断对手方名称为空（含纯空格），账号有值仍计入。1.2.1.1 合并范围外大额明细排除空白对手方，先取全体交易金额前20大，再按对手方名称是否包含'+institutionGroup+'拆分。前20大以外汇总列为非前20大合计。1.2.1.2 摘要信息为空和 1.3.2 交易对手方信息为空分别先取各自交易金额前20大，再分组汇总。交易类型取项目组上传的银行资金流水原始记录，识别理财、贷款和工资，空白单列，其余归为其他。摘要为空的交易按对手方名称归组，名称为空单列。两表的流入、流出占比分别以各自全量交易的同方向金额为分母，按换算成百万前的金额计算。');
 const tradeAmount=r=>value(r,8,fx)+value(r,10,fx);
 const big=rows.filter(r=>value(r,8,rates)+value(r,10,rates)>=E.cents(threshold));
 const blank=rows.filter(r=>!clean(r[3]));
 const blankSummary=rows.filter(r=>!clean(r[16]));
 const internalScope='合并范围内';
 const isInternal=r=>clean(r[3])&&own.has(r[3]);
 const internalRows=rows.filter(isInternal);
 const largeInternal=big.filter(isInternal);
 const largeExternal=big.filter(r=>clean(r[3])&&!own.has(r[3]));
 const detailGroups=[
  {name:'2.2.1 合并范围内大额',rows:largeInternal,scope:internalScope},
  {name:'1.2.1.1 合并范围外大额',rows:largeExternal,scope:largeExternalScope},
  {name:'1.3.2 对手方信息为空',rows:blank,top20By:'交易类型'},
  {name:'1.2.1.2 摘要信息为空',rows:blankSummary,top20By:'对手方名称'}
 ];
 const largeScopes=[[internalScope,largeInternal],[largeExternalScope,largeExternal]];
 const overview=[['大额单笔交易',big],...largeScopes,...detailGroups.slice(-2).map(({name,rows})=>[name,rows])];
 const involved=(rs,column)=>new Set(rs.map(r=>clean(r[column])).filter(n=>column===3||n)).size;
 const metrics=rs=>[involved(rs,0),involved(rs,3),...financial(sum(rs))];
 table(features,'流水性质概览',['项目','本方公司数量','对手方数量（空白计1个）',...moneyHeaders],overview.map(([name,rs])=>[name,...metrics(rs)]));
 const scopeSummary=(scope,rs,total)=>scope+thresholdLabel+'对手方个数 /交易总额/交易笔数： '+
  integer(involved(rs,3))+'家 /'+currency.format(amount(turnover(total)))+'百万/'+integer(rs.length)+'笔';
 features.largeExternalSummary=scopeSummary('',largeExternal,sum(largeExternal));
 const internalByPair=new Map();
 for(const row of internalRows){
  const name=clean(row[0]),counterparty=clean(row[3]);
  group(internalByPair,key(name,counterparty),{name,counterparty},row,fx);
 }
 const entityRows=[...internalByPair.values()].sort((a,b)=>turnover(b)-turnover(a)||
  a.name.localeCompare(b.name,'zh-CN')||a.counterparty.localeCompare(b.counterparty,'zh-CN')).map((item,i)=>
  [i+1,item.name||'未填写本方单位',item.counterparty,...financial(item)]);
 table(features,internalEntitySummaryTitle,['序号','被审计单位','对手方名称',...moneyHeaders.slice(0,-1),'交易笔数'],[
  ['','合计','',...financial(sum(internalRows))],...entityRows
 ]);
 features.internalEntitySummary=features.tables.at(-1);
 features.internalEntitySummary.note='按本方被审计单位和对手方名称的有向组合汇总本期全部合并范围内交易。';

 const cardTotals=rs=>({amount:amount(turnover(sum(rs))),count:rs.length});
 const cardStats=rs=>({...cardTotals(rs),companies:involved(rs,0)});
 const namedSummary=blankSummary.filter(r=>clean(r[3]));
 const unnamedSummary=blankSummary.filter(r=>!clean(r[3]));
 const blankWithMemo=blank.filter(r=>clean(r[16]));
 features.cards=[
  {name:'大额单笔交易',...cardStats(big),condition:thresholdLabel,section:'1.2.1',
   breakdown:largeScopes.map(([scope,rs])=>[scope,involved(rs,3),amount(turnover(sum(rs))),rs.length]),
   blankCounterparty:cardTotals(big.filter(r=>!clean(r[3])))},
  {name:'摘要信息为空的交易',...cardStats(blankSummary),section:'1.2.1.2',
   partyGroups:[['有交易对手方',{...cardTotals(namedSummary),parties:involved(namedSummary,3)}],['无交易对手方',cardTotals(unnamedSummary)]]},
  {name:'交易对手方信息为空的交易',...cardStats(blank),section:'1.3.2',
   partyGroups:[['有摘要的交易对手方',cardTotals(blankWithMemo)],['无摘要的交易对手方',cardTotals(unnamedSummary)]]}
 ];
 const buckets=['<1百万','1～<5百万','5～<10百万','10～<20百万','≥20百万'];
 const amountBucket=r=>{const m=amount(tradeAmount(r));return m<1?0:m<5?1:m<10?2:m<20?3:4;};
 const externalChartName='合并范围外交易情况（不包括对手方为空）';
 const chartGroups=[
  [externalChartName,external.filter(r=>clean(r[3]))],
  ['合并范围内交易情况',internalRows],
  ['交易对手方信息为空',blank]
 ];
 for(const [name,rs] of chartGroups){
  const parts=buckets.map(()=>aggregate());
  for(const r of rs)add(parts[amountBucket(r)],r,fx);
  stacked(features,name,buckets.map((label,i)=>[label,parts[i].n,parts[i]]),{first:'单笔金额（百万元）',countLabel:'交易笔数'});
  const groupTotal=parts.reduce((total,part)=>total+turnover(part),0);
  features.charts.at(-1).amountBands=parts.map((part,i)=>{
   const bandTotal=turnover(part);
   return [buckets[i],amount(bandTotal),part.n,ratio(bandTotal,groupTotal)];
  });
  if(name===externalChartName){
   const included=new Set(rs),unit=originalCurrency||'元';
   addAudit('features','范围外取数及逐笔分档',
    ['源Excel行','流水号','本方名称','本方账号','对手方名称','交易日期','币种','是否纳入','取数判断','原币流入金额','原币流出金额',
     '核验流入金额（'+unit+'）','核验流出金额（'+unit+'）','核验单笔总额（'+unit+'）','分档使用单笔金额（百万）','单笔金额分组'],
    rows.map(r=>{
     const use=included.has(r),hasName=!!clean(r[3]);
     return [originalIndex.get(r),r[15],r[0],String(r[1]??''),r[3],day(r[5]),r[7],use?'是':'否',
      use?'合并范围外且对手方名称非空':hasName?'合并范围内':'对手方名称为空',
      r[8],r[10],E.money(value(r,8,fx)),E.money(value(r,10,fx)),E.money(tradeAmount(r)),amount(tradeAmount(r)),
      use?buckets[amountBucket(r)]:''];
    }),'步骤1：按所选期间及币种从本期流水取数，判断纳入或排除。步骤2：核验流入＋核验流出，按百万分档。保留排除行用于核对差异。');
   const calculations=parts.map((part,i)=>{
    const numerator=turnover(part),fraction=ratio(numerator,groupTotal);
    return [buckets[i],part.n,E.money(part.in),E.money(part.out),E.money(numerator),E.money(groupTotal),
     amount(numerator),fraction,Number((100*fraction).toFixed(2))/100];
   });
   const rawTotal=calculations.reduce((n,row)=>n+row[7],0);
   const displayedTotal=calculations.reduce((n,row)=>n+Math.round(row[8]*10000),0)/10000;
   const target=groupTotal?1:0;
   addAudit('features','范围外各区间占比计算',
    ['单笔金额分组','交易笔数','区间流入金额（'+unit+'）','区间流出金额（'+unit+'）','区间分子金额（'+unit+'）','全范围分母金额（'+unit+'）',
     '报告交易总额（百万）','未舍入占比（%）','报告显示占比（%）','显示尾差（百分点）'],
    [...calculations,['合计',rs.length,E.money(parts.reduce((n,p)=>n+p.in,0)),E.money(parts.reduce((n,p)=>n+p.out,0)),
     E.money(groupTotal),E.money(groupTotal),amount(groupTotal),rawTotal,displayedTotal,Number(((displayedTotal-target)*100).toFixed(2))]],
    '步骤3：审核同档流入＋流出为分子，五档交易总额为共同分母。步骤4：计算占比并与报告两位小数对照。合计行分别列示原始占比和已舍入占比之和，尾差为显示合计减目标。');
  }
 }
 const detailHeaders=['源Excel行','流水号','本方名称','本方账号','本方银行','对手方名称','对手方账号','交易日期','交易时间','币种','等值人民币流入金额（元）','等值人民币流出金额（元）','交易类型','摘要','关联关系','对手方类型'];
 for(const {name,rows:rs,scope,top20By} of detailGroups){
  const total=sum(rs);
  const ranked=[...rs].sort((x,y)=>tradeAmount(y)-tradeAmount(x)||String(x[15]).localeCompare(String(y[15])));
  const headers=scope?detailHeaders.map((label,i)=>i===10||i===11?label.replace('（元）','（百万）'):label):detailHeaders;
  const detailAmount=scope?amount:E.money;
  const transactions=ranked.map(r=>[originalIndex.get(r),r[15],...r.slice(0,5),day(r[5]),r[6],r[7],detailAmount(value(r,8,fx)),detailAmount(value(r,10,fx)),r[14],r[16],relatedByName.get(clean(r[3]))||'第三方',categoryByName.get(clean(r[3]))||'非客商']);
  const totalRow=stats=>['','合计',...Array(8).fill(''),detailAmount(stats.in),detailAmount(stats.out)];
  const detail=transactions.length?[totalRow(total),...transactions]:transactions;
  table(features,name,headers,detail,21);
  const t=features.tables.at(-1);
  const remaining=sum(ranked.slice(20));
  t.remainingAmounts=[detailAmount(remaining.in),detailAmount(remaining.out)];
  const top20=ranked.slice(0,20),top20Total=sum(top20),top20Amount=currency.format(amount(turnover(top20Total)));
  const summary=scope?scopeSummary(scope===internalScope?'':scope,rs,total):
   (name.includes('对手方')?'对手方为空':'摘要信息为空')+'的交易总额/交易笔数： '+currency.format(amount(turnover(total)))+'百万/'+integer(rs.length)+'笔';
  t.note=summary+'\n其中：交易金额前20大：交易金额合计 '+top20Amount+'百万。';
  if(top20By){
   const byType=top20By==='交易类型';
   const typeLabels=['理财','贷款','工资','交易类型为空白','其他'];
   const groups=new Map(byType?typeLabels.map(label=>[label,aggregate()]):[]);
   const keyword=/理财|贷款|工资/;
   for(const r of top20){
    const type=clean(r[14]);
    const label=byType?(type.match(keyword)?.[0]||(type?'其他':'交易类型为空白')):clean(r[3]);
    if(!groups.has(label))groups.set(label,aggregate());
    add(groups.get(label),r,fx);
   }
   const rows=byType?[...groups]:[
    ...[...groups].filter(([label])=>label).sort((a,b)=>turnover(b[1])-turnover(a[1])||a[0].localeCompare(b[0],'zh-CN')),
    ['对手方为空',groups.get('')||aggregate()]
   ];
   t.top20Summary={
    headers:[top20By,...directionHeaders,totalHeaders[0]],
    flowSummary:true,
    rows:[...rows,['前20大小计',top20Total],['非前20大合计',remaining],['合计',total]].map(([label,x])=>
     [label,...directions(x,total),amount(turnover(x))])
   };
  }
  if(scope===largeExternalScope){
   const groups=new Map([institutionGroup,'其他对手方'].map(label=>[label,{totals:aggregate(),details:[]}]));
   top20.forEach((r,i)=>{
    const category=institutionName(clean(r[3]))?institutionGroup:'其他对手方';
    const group=groups.get(category);
    add(group.totals,r,fx);
    group.details.push(largeDetailColumns.map(j=>transactions[i][j]));
   });
   const rows=[],categoryBands=new Set();
   const subtotal=(label,stats)=>{
    const values=totalRow(stats);
    return [label,...largeDetailColumns.map(j=>values[j]??'')];
   };
   let serial=0;
   for(const [category,group] of groups){
    const label=category+'（'+integer(group.totals.n)+'笔）';
    categoryBands.add(label);
    rows.push(subtotal(label,group.totals),...group.details.map(detail=>[++serial,...detail]));
   }
   rows.push(
    subtotal('前20大小计',top20Total),
    subtotal('非前20大合计（'+integer(remaining.n)+'笔，交易金额合计 '+currency.format(amount(turnover(remaining)))+'百万）',remaining)
   );
   features.externalTop20={
    table:{hideTitle:true,headers:['序号',...largeDetailColumns.map(i=>headers[i])],rows,largeDetail:true,categoryBands},
    note:'其中：交易金额前20大，交易金额合计 '+top20Amount+'百万。按对手方名称是否包含'+institutionGroup+'分组。'
   };
  }
 }



 const concentration=section('concentration','1.3 资金流水集中度分析（以下数据分析已剔除被审计单位合并范围内各单位之间的交易往来，同时剔除交易对手方为空的数据）','剔除合并范围内单位之间的往来和交易对手方名称为空的流水。先按对手方名称汇总，流入和流出分别在全体剩余外部对手方中统一排名，再拆客商分类及关联方、第三方。统一排名后，逐笔按本方被审计单位＋对手方组合匹配客商分类：同一组合同时命中客户及供应商时，其流水同时计入客户、供应商、客商一体三列，各列不可直接相加。统一排名按对手方真实金额计算一次，不因分类交叉而重复。占比的分母是该方向、该客商分类的总金额。关联性质按本期流水逐笔匹配本方单位＋对手方组合；只有本笔命中关联组合的流水归关联方，其余范围外非空对手方的流水归第三方。交易性质汇总的四组互斥，流入、流出分别与本期合计核对。');
 const months=new Map(),counterparties=new Map(),related=new Map(),relations=new Map(),people=new Map(),byCategory=new Map(),byNameCategory=new Map(),unidentifiedByName=new Map();
 const relationshipNames=new Map();
 const personalTypes=['员工','董监高','其他个人'];
 const personalTransactions=new Map(personalTypes.map(type=>[type,aggregate()]));
 const knownPersonalNames=new Set(),otherPersonalParties=new Map();
 for(const r of external){
  const k=key(r[0],r[3]),named=!!clean(r[3]),focusEligible=isFocusCounterparty(clean(r[3]));
  const category=categoryByName.get(clean(r[3]))||'非客商';
  const customerMatch=named&&masterSets.customer.has(k),supplierMatch=named&&masterSets.supplier.has(k);
  const concentrationCategory=customerMatch&&supplierMatch?'客商一体':customerMatch?'客户':supplierMatch?'供应商':'非客商';
  const relationship=named?relatedByName.get(clean(r[3])):undefined;
  const name=clean(r[3])||'【对手方为空】';
  if(focusEligible){
   for(const cat of concentrationCategory==='客商一体'?['客户','供应商','客商一体']:[concentrationCategory]){
    if(transactionNature(r)==='thirdParty')group(months,key(day(r[5]).slice(0,7),cat),{},r,fx);
    group(byCategory,cat,{},r,fx);
    group(byNameCategory,key(name,cat),{name,category:cat},r,fx);
   }
  }
  const record=group(counterparties,name,{name,named,categories:new Set(),pairCategories:new Set(),relationships:new Set(),black:black.has(name)},r,fx);
  record.categories.add(category);record.pairCategories.add(concentrationCategory);
  if(focusEligible&&!customerMatch&&!supplierMatch)group(unidentifiedByName,name,{name},r,fx);
  if(named&&relationship)record.relationships.add(relationship);
  const pairTypes=named?relatedPairTypes.get(k):undefined;
  if(focusEligible&&pairTypes){
   const rel=group(related,name,{name,categories:new Set(),relationships:new Set(),black:black.has(name)},r,fx);
   rel.categories.add(category);
   for(const role of pairTypes){
    rel.relationships.add(role);group(relations,role,{},r,fx);
    if(!relationshipNames.has(role))relationshipNames.set(role,new Set());
    relationshipNames.get(role).add(name);
   }
  }
  if(focusEligible&&clean(r[20])==='个人'&&!containsOfficerRole(r[23])&&!containsOfficerRole(r[18])&&
   !employeeOfficerPairs.has(k)&&![...(pairTypes||[])].some(containsOfficerRole)){
   group(otherPersonalParties,name,{name},r,fx);
  }
  const employeeMatch=employeePairs.has(k);
  const officerMatch=String(relationship||'').split('、').some(role=>E.isRelatedOfficer(name,role));
  if(named&&(employeeMatch||officerMatch))knownPersonalNames.add(name);
  if(focusEligible&&isShortCounterpartyName(r[3])){
   const personType=employeeMatch?'员工':officerMatch?'董监高':'其他个人';
   add(personalTransactions.get(personType),r,fx);
   const person=group(people,name,{name,personType},r,fx);
   if(personalTypes.indexOf(personType)<personalTypes.indexOf(person.personType))person.personType=personType;
  }
 }
 const monthKeys=[];
 for(let y=yearStart,m=Number(from.slice(5,7));y*12+m<=yearEnd*12+Number(to.slice(5,7));){
  monthKeys.push(y+'-'+String(m).padStart(2,'0'));if(++m===13){m=1;y++;}
 }
 const trendRows=monthKeys.map(m=>[m,...categories.flatMap(c=>{const a=months.get(key(m,c))||aggregate();return [amount(a.in),amount(a.out)];})]);
 concentration.trend={headers:['月份',...categories.flatMap(c=>[c+'流入金额（百万元）',c+'流出金额（百万元）'])],rows:trendRows};
 table(concentration,'第三方资金交易月度分析',concentration.trend.headers,trendRows);
 const reportBands=a.concentration.filter(r=>r[0]==='所选合计');
 for(const nature of ['关联方','第三方']){
  const directionRows=['流入','流出'].flatMap(direction=>{
   const bands=rankBands(['合计','前5','前10','前20','其他'].map(rank=>categories.flatMap(cat=>{
    const r=reportBands.find(x=>x[1]===direction&&x[2]===cat&&x[3]===nature&&x[4]===rank);
    return [r[5]/1e6,r[6],r[7]];
   })));
   return bands.map(([label,...values])=>[direction,label,nature,...values]);
  });
  table(concentration,nature+'资金流水集中度',['方向','分布','性质',...categories.flatMap(c=>[c+'金额（百万）',c+'笔数',c+'占比'])],directionRows);
 }

 table(concentration,'集中度排名明细',['方向','客商分类','对手方名称','全体对手方排名','关联性质','等值人民币金额（百万元）','交易笔数','金额占比','排名区间'],
  a.concentrationDetail.filter(r=>r[0]==='所选合计').map(r=>[...r.slice(1,6),r[6]/1e6,r[7],r[8],rankBand(r[4])]));

 const flowGroups={internal:aggregate(),related:aggregate(),blank:aggregate(),thirdParty:aggregate()};
 for(const r of rows){
  const name=clean(r[3]);
  const bucket=transactionNature(r);
  add(flowGroups[bucket],r,fx);
 }
 const breakdown=Object.values(flowGroups);
 const overall=totals(breakdown);
 const flowHeader='本期流水（百万'+(originalCurrency?' '+originalCurrency:'')+'）';
 table(concentration,'本期流入流出汇总',[flowHeader,'合计','合并范围内','关联方','对手方为空','第三方'],
  [['流入','in'],['流出','out']].map(([label,metric])=>[label,...[overall,...breakdown].map(stats=>amount(stats[metric]))]));
 concentration.flowOverview=concentration.tables.at(-1);
 const relatedFlowDetails=[],relatedNatureByName=new Map();
 const unmatchedNature=aggregate();
 const relatedUnit=originalCurrency||'元';
 const institutionMatches=name=>institutionKeywords.filter(keyword=>name.includes(keyword)).join('、');
 for(const r of rows){
  const name=clean(r[3]);
  const nature=transactionNature(r);
  if(!isFocusCounterparty(name)||!related.has(name))continue;
  if(!relatedNatureByName.has(name))relatedNatureByName.set(name,{name,matched:aggregate(),unmatched:aggregate()});
  const item=relatedNatureByName.get(name);
  if(nature==='thirdParty'){
   add(item.unmatched,r,fx);
   add(unmatchedNature,r,fx);
   continue;
  }
  add(item.matched,r,fx);
  const roles=relatedPairTypes.get(key(r[0],name));
  relatedFlowDetails.push([originalIndex.get(r),r[15],r[0],String(r[1]??''),name,institutionMatches(name),day(r[5]),r[6],r[7],
   '是',[...roles].join('、'),'本笔命中关联组合',E.money(value(r,8,fx)),E.money(value(r,10,fx))]);
 }
 addAudit('concentration','1.3关联方流水清单',
  ['源Excel行','流水号','本方名称','本方账号','对手方名称','机构关键词','交易日期','交易时间','币种','本笔命中关联组合','关联组合类型','纳入关联方的原因',
   '核验流入金额（'+relatedUnit+'）','核验流出金额（'+relatedUnit+'）'],
  relatedFlowDetails,'仅列入本笔命中关联组合的流水。可筛选机构关键词中的“基金”并按流水号回查。');
 const flowAmounts=a=>[E.money(a.in),E.money(a.out),a.n];
 const flowHeaders=prefix=>[prefix+'流入金额（'+relatedUnit+'）',prefix+'流出金额（'+relatedUnit+'）',prefix+'交易笔数'];
 addAudit('concentration','1.3关联方对手方汇总',
  ['对手方名称','机构关键词',...flowHeaders('1.3关联方'),...flowHeaders('本笔命中'),...flowHeaders('同名未命中（归第三方）')],
  [['合计','',...flowAmounts(flowGroups.related),...flowAmounts(flowGroups.related),...flowAmounts(unmatchedNature)],
   ...[...relatedNatureByName.values()].sort((a,b)=>turnover(b.matched)-turnover(a.matched)||a.name.localeCompare(b.name,'zh-CN'))
    .map(item=>[item.name,institutionMatches(item.name),...flowAmounts(item.matched),...flowAmounts(item.matched),...flowAmounts(item.unmatched)])],
  '按对手方名称汇总；1.3关联方金额等于本笔命中金额。同一对手方的未命中流水归第三方，单列供核对。');


 const R=g.AuditRegistry;
 const registryEnd=settings.registryAsOf||to;
 const registryValue=value=>typeof value==='string'&&(!clean(value)||clean(value)===missingValue)?null:value;
 const profiles=new Map((settings.registry||[]).map(record=>{
  // Older projects may store missing fields as display strings and capital as numeric text.
  const profile=Object.fromEntries(Object.entries(record).map(([key,value])=>[key,registryValue(value)]));
  if(typeof profile.capital==='string'){
   const text=clean(profile.capital);
   const capital=Number(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)?text.replaceAll(',',''):text);
   profile.capital=Number.isFinite(capital)?capital:null;
  }
  return [clean(record.name),profile];
 }));
 const registryMetric=(profile,id)=>{
  // The report treats a populated capital amount with no currency as CNY.
  const source=id==='capital'&&profile&&!clean(profile.currency)?{...profile,currency:'CNY'}:profile;
  return R.value(source,id,registryEnd,rates);
 };
 const isPersonal=name=>isShortCounterpartyName(name)||knownPersonalNames.has(name);
 const registryIdentityHeaders=['成立日期','社保人数',capitalHeader];
 const registryIdentityFields=row=>{
  const profile=typeof row[0]==='number'&&!isPersonal(row[1])?profiles.get(row[1]):undefined;
  return [profile?.formed??'',R.value(profile,'insured',registryEnd,rates)??'',capitalInWan(registryMetric(profile,'capital'))??''];
 };
 const cpSection=section('counterparties','2.1 资金流水按交易对手方类型分析','剔除合并范围内往来。按对手方名称汇总；客商类型按本方单位＋对手方组合匹配；同一组合两表都有为客商一体，仅客户为客户，仅供应商为供应商，两表都没有为非客商。流入、流出前20大先将本期流水按本方单位＋对手方组合匹配关联方主档。对手方本期任一笔流水命中关联组合时，该对手方本期全部流水均不计入第三方清单及占比分母；本期完全未命中的对手方按名称汇总并排名；分类标签合并展示本期实际交易组合命中的类型，不把不同本方的客户和供应商身份自动合成客商一体；左侧分类表和柱图按本方单位＋对手方组合匹配客商主档；同一组合同时命中两表时，该组合流水交叉计入客户、供应商及客商一体。分类汇总与第三方前20大使用同一本期关联方判定。分类占比分母为本性质同方向金额，关联方和第三方小计均按流水去重。本节流入、流出均剔除对手方名称为空的流水。');
 const cp=[...counterparties.values()];
 const cpForTypes=cp.filter(x=>x.named&&isFocusCounterparty(x.name)).map(x=>({...x,categories:new Set(categories.filter(c=>x.pairCategories.has(c)))}));
 const namedExternalTotals=totals(cpForTypes);
 const cpHeaders=['排名','对手方名称','客商分类','关联关系','黑名单',...directionHeaders,...totalHeaders];
 function totals(items){return items.reduce((acc,x)=>{for(const k of ['in','out','ins','outs','n'])acc[k]+=x[k];return acc;},aggregate());}
 const cpAmounts=(x,den)=>[amount(x.in),x.ins,ratio(x.in,den.in),amount(x.out),x.outs,ratio(x.out,den.out),amount(turnover(x)),x.n,ratio(turnover(x),turnover(den))];
 function rankingSummary(name,items,den){
  return ['',name,'','',items.filter(x=>x.black).length+' 家',...cpAmounts(totals(items),den)];
 }
 const rankedRow=(x,rank,den)=>[rank,x.name,[...x.categories].join('、'),[...x.relationships].join('、')||'第三方',x.black?'是':'否',...cpAmounts(x,den)];
 function ranking(items,den,limit=20,unranked=[]){
  const summary=(name,rs)=>rankingSummary(name,rs,den);
  return [summary('合计',[...items,...unranked]),...items.slice(0,limit).map((x,i)=>rankedRow(x,i+1,den)),...(limit===20?[summary('前20小计',items.slice(0,20)),summary('其他',[...items.slice(20),...unranked])]:[])];
 }
 function rankGroups(items,den,ranks=new Map(items.map((item,i)=>[item.name,i+1])),extraGroups=[]){
  const groups=[
   [institutionGroup,items.filter(item=>institutionName(item.name))],
   ['其他对手方',items.filter(item=>!institutionName(item.name))],
   ...extraGroups
  ];
  const rows=[],categoryBands=new Set();
  for(const [category,members] of groups){
   const label=category+'（'+integer(members.length)+'个）';
   const subtotal=rankingSummary('',members,den);
   subtotal[0]=label;
   categoryBands.add(label);
   rows.push(subtotal,...members.map(item=>rankedRow(item,ranks.get(item.name),den)));
  }
  return {rows,categoryBands};
 }
 const thirdParties=cpForTypes.filter(x=>!related.has(x.name)).map(x=>({...x,relationships:new Set()}));
 const rankingThirdPartyTotals=totals(thirdParties);
 const relatedPartyTotals=totals(cpForTypes.filter(x=>related.has(x.name)));
 const natureTotals=[rankingThirdPartyTotals,relatedPartyTotals];
 const byCategoryRelated=new Map(categories.map(cat=>[cat,aggregate()]));
 for(const item of byNameCategory.values()){
  if(!related.has(item.name))continue;
  const total=byCategoryRelated.get(item.category);
  for(const field of ['in','out','ins','outs','n'])total[field]+=item[field];
 }
 stacked(cpSection,'对手方类型流入流出分布',categories.map(cat=>[cat,'',byCategory.get(cat)||aggregate()]),{detail:false});
 table(cpSection,'对手方类型及关联方汇总',['对手方类型','统计范围',...directionHeaders],categories.flatMap(cat=>[
  [cat,'交易总量',...directions(byCategory.get(cat)||aggregate(),namedExternalTotals)],
  [cat,'其中：关联方',...directions(byCategoryRelated.get(cat)||aggregate(),namedExternalTotals)]
 ]));
 cpSection.tables.at(-1).grouped=true;
 cpSection.categoryNatureRows=categories.flatMap(cat=>{
  const all=byCategory.get(cat)||aggregate();
  const related=byCategoryRelated.get(cat)||aggregate();
  const thirdParty={in:all.in-related.in,out:all.out-related.out,ins:all.ins-related.ins,outs:all.outs-related.outs};
  return [[cat,'第三方',...directions(thirdParty,rankingThirdPartyTotals)],['','关联方',...directions(related,relatedPartyTotals)]];
 });
 cpSection.categorySummaries=['流入','流出'].map((direction,i)=>{
  const offset=i*3;
  const rows=[1,0].flatMap(nature=>{
   const categoryRows=categories.map((category,index)=>{
    const row=cpSection.categoryNatureRows[index*2+nature];
    return [row[1],category,...row.slice(2+offset,5+offset)];
   });
   return [...categoryRows,[categoryRows[0][0],'小计',...directions(natureTotals[nature],natureTotals[nature]).slice(offset,offset+3)]];
  });
  rows.push(['合计','',...directions(namedExternalTotals,namedExternalTotals).slice(offset,offset+3)]);
  return {name:direction+'分类汇总',headers:['性质','对手方类型',direction+'金额（百万）',direction+'笔数',direction+'占比'],rows,
   mergeFirstColumn:categories.length+1,columnWidths:[14,23,26,18,19]};
 });
 cpSection.note+=' 关联方、第三方小计及合计均按流水去重汇总。第三方按对应方向金额取前20大后，按名称是否含'+institutionGroup+'分组。前20大中的其他对手方不足20家时，从第21名起按原排名补足，跳过机构组对手方。清单小计包括原前20大和顺位补充，所有占比仍以第三方全量金额为分母。';

 const thirdPartyShareHeaders={
  流入占比:'流入占第三方流入合计',
  流出占比:'流出占第三方流出合计',
  交易占比:'交易总额占第三方交易合计'
 };
 const thirdPartyHeaders=cpHeaders.map(h=>thirdPartyShareHeaders[h]||h)
  .concat(registryIdentityHeaders);
 for(const [dir,metric] of [['流入','in'],['流出','out']]){
  const ranked=sortBy(thirdParties.filter(x=>x[metric]>0),x=>x[metric]);
  const top20=ranked.slice(0,20);
  const missing=20-top20.filter(x=>!institutionName(x.name)).length;
  const supplement=ranked.slice(20).filter(x=>!institutionName(x.name)).slice(0,missing);
  const listed=[...top20,...supplement];
  const listedNames=new Set(listed.map(x=>x.name));
  const remaining=thirdParties.filter(x=>!listedNames.has(x.name));
  const ranks=new Map(ranked.map((x,i)=>[x.name,i+1]));
  const summary=(label,items)=>rankingSummary(label,items,rankingThirdPartyTotals);
  const extraGroups=supplement.length?[['其他对手方（顺位补充）',supplement]]:[];
  const {rows,categoryBands}=rankGroups(top20,rankingThirdPartyTotals,ranks,extraGroups);
  const rankedRows=[summary('合计',thirdParties),...rows,summary('清单小计',listed),summary('其他',remaining)]
   .map(row=>[...row,...registryIdentityFields(row)]);
  table(cpSection,dir+'第三方前20大对手方',thirdPartyHeaders,rankedRows);
  cpSection.tables.at(-1).categoryBands=categoryBands;
  const unranked=thirdParties.filter(x=>x[metric]<=0);
  addAudit('counterparties',dir+'第三方全量排名明细',['是否列入报告清单',...thirdPartyHeaders],
   [...ranked,...unranked].map(item=>{
    const row=rankedRow(item,ranks.get(item.name)??'',rankingThirdPartyTotals);
    return [listedNames.has(item.name)?'是':'否',...row,...registryIdentityFields(row)];
   }),
   '本期有任何一笔流水命中关联方组合的对手方整体剔除。按方向金额排序，前20家分组后顺位补足其他对手方至20家。方向金额为零的对手方保留在占比分母和其他小计内。');
 }
 const relatedSection=section('related','2.2 关联方资金流水分析（以下数据分析是依据系统中关联方主档名单进行汇总）','关联组合按被审计单位公司名称＋关联方名称去重，不按关联关系类型或重复主档行重复计数。在已有主档组合基础上，自动补齐不同被审计单位之间的有向关联组合（X→Y和Y→X分别计一组），不自动增加自身组合，也不扩展第三方关系。组合数量使用“组”，不同关联方名称数量使用“个”。本节交易按本方被审计单位名称＋对手方名称匹配主档，未命中的本方交易不计入。先筛选命中流水，再按对手方汇总并取前20大。类型为空为其他；同一组合多种类型分别计入对应类型，交易合计和排名不重复。2.2.1 流入、流出占比分母为本期合并范围外且对手方名称非空的同方向流水金额。');
 const rels=[...related.values()];
 const masterRelatedNames=new Set(data[K.related].rows.map(r=>clean(r[1])).filter(Boolean));
 const relationPairs=new Map();
 for(const r of data[K.related].rows){
  const company=clean(r[0]),party=clean(r[1]);
  if(company&&party)relationPairs.set(key(company,party),[company,party,'关联方主档']);
 }
 const masterPairCount=relationPairs.size;
 const auditedNames=[...new Set([...own].map(clean).filter(Boolean))];
 for(const company of auditedNames)for(const party of auditedNames){
  const pair=key(company,party);
  if(company!==party&&!relationPairs.has(pair))relationPairs.set(pair,[company,party,'被审计单位之间自动补齐']);
 }
 relatedSection.relationStats={masterNames:masterRelatedNames.size,masterPairs:masterPairCount,addedPairs:relationPairs.size-masterPairCount,effectivePairs:relationPairs.size};
 table(relatedSection,'3.2.1 关联方交易汇总',['有效关联组合数量（组）','本期交易关联方数量',...cpHeaders.slice(5)],[[relationPairs.size,rels.length,...cpAmounts(totals(rels),totals([flowGroups.related,flowGroups.thirdParty]))]]);
 stacked(relatedSection,'关联关系类型流入流出分布',[...relations].sort(([a],[b])=>a.localeCompare(b,'zh-CN')).map(([n,x])=>[n,relationshipNames.get(n).size,x]),{first:'关联方类型',denominator:totals(rels)});
 relatedSection.charts.at(-1).boundaryNote='本节仅统计本方单位与对手方组合命中的流水。关联类型分别展示，不拼接；同一组合有多种类型，其交易分别计入各类型，分类金额和笔数存在交叉，不可相加作为去重交易总额；各类型金额占比分母为本节同方向去重关联交易总额。';
 table(relatedSection,'3.2.2 已知关联方交易清单',cpHeaders,ranking(sortBy(rels,turnover),totals(rels)));
 table(relatedSection,'关联组合数量核验',['指标','数量'],[['主档不同关联方名称数量（个）',masterRelatedNames.size],['主档去重关联组合数量（组）',masterPairCount],['自动补齐被审计单位间组合（组）',relationPairs.size-masterPairCount],['有效关联组合数量（组）',relationPairs.size]]);
 table(relatedSection,'关联组合明细',['被审计单位公司名称','关联方名称','组合来源'],[...relationPairs.values()]);

 const compliance=section('compliance-checks','2.3.1 交易对手方合规事项分析','汇总本期合并范围外对手方的黑名单、失信被执行人及行政处罚命中情况。失信和行政处罚按对手方全称关联企业工商档案。');
 const registrySection=section('registry','2.3.2 交易对手方工商信息分析','按对手方全称关联工商档案，只统计本期有交易的范围外企业。名称去掉首尾空格后不超过4个字符的非空对手方，以及识别为员工或董监高的对手方，即使有工商档案也不计入工商分类和工商合规指标。经营天数＝报告结束日期－导入的经营开始时间，按自然日日期差计算，不额外加一天；不读取导入原经营天数作为计算结果，不反推或修改经营开始时间，也不按经营结束时间截断。原经营天数仅保留供对照。经营日期独立于报告导出期间；所有区间统一包含下限、不包含上限，最后一档为大于等于最后分界值。经营时长按365天折算1年；恰好3年、100人和注册资本1百万分别归入最后一档。注册资本按人民币归档。工商区间图表仅统计对应字段有有效数值的本期范围外对手方，缺失或无效字段不参与该图的金额及占比计算。');
 registrySection.note+=' 注册资本有值但币种为空时，按人民币核验；明确为外币且缺少可用汇率时不分档。';
 const capitalBounds=R.boundsFor('capital',settings.registryBounds);
 const capitalBands=R.intervalLabels(capitalBounds,'capital');
 const registryHitGroups=[];
 registrySection.overviewHighlights={};
 registrySection.overviewMetrics={};
 const executiveMetrics=items=>[items.length,...financial(totals(items)),
  items.filter(x=>x.ins>0).length,items.filter(x=>x.outs>0).length];
 const originalProfiles=new Map((settings.registryOriginal||settings.registry||[]).map(r=>[clean(r.name),r]));
 const focusParties=cp.filter(x=>x.named&&isFocusCounterparty(x.name));
 const enterprise=focusParties.filter(x=>!isPersonal(x.name));
 const matched=enterprise.filter(x=>profiles.has(x.name));
 const flagged=focusParties.filter(x=>x.black);
 const blacklistTotals=totals(flagged);
 const knownDishonest=matched.filter(x=>profiles.get(x.name).dishonest!=null);
 const knownCases=matched.filter(x=>profiles.get(x.name).cases!=null);
 const knownPenalties=matched.filter(x=>profiles.get(x.name).penalties!=null);
 const penalties=knownPenalties.filter(x=>profiles.get(x.name).penalties>0);
 const dishonest=knownDishonest.filter(x=>profiles.get(x.name).dishonest==='是');
 const lawsuits=knownCases.filter(x=>profiles.get(x.name).cases>0);
 compliance.results={
  黑名单:executiveMetrics(flagged),
  失信被执行人:executiveMetrics(dishonest),
  行政处罚:executiveMetrics(penalties)
 };
 const complianceHits={黑名单:flagged,失信被执行人:dishonest,行政处罚:penalties};
 compliance.overviewHighlights=Object.fromEntries(Object.entries(complianceHits).map(([label,hits])=>[label,highestTurnoverHighlight(hits)]));
 const lawsuitCaseCount=knownCases.length?lawsuits.reduce((n,x)=>n+profiles.get(x.name).cases,0):'';
 compliance.lawsuitCaseCount=lawsuitCaseCount;
 const profileSummary=(name,items,known,note)=>[name,known.length?items.length:'',known.length?amount(turnover(totals(items))):'',note+'；有数据 '+known.length+' 家'];
 table(compliance,'合规事项汇总',['指标','对手方数量',totalHeaders[0],'说明','诉讼案件数量（个）'],[
  ['黑名单',flagged.length,amount(turnover(blacklistTotals)),'按本期有交易的对手方名称去重'],
  profileSummary('失信被执行人',dishonest,knownDishonest,'命中为是'),
  profileSummary('诉讼对手方及案件数',lawsuits,knownCases,'已知案件 '+knownCases.reduce((n,x)=>n+profiles.get(x.name).cases,0)+' 件'),
  ['行政处罚',penalties.length,amount(turnover(totals(penalties))),'处罚 '+knownPenalties.reduce((n,x)=>n+profiles.get(x.name).penalties,0)+' 件；有数据 '+knownPenalties.length+' 家']
 ].map(row=>[...row,row[0]==='诉讼对手方及案件数'?lawsuitCaseCount:null]));
 table(compliance,'黑名单命中明细',cpHeaders,ranking(sortBy(flagged,turnover),totals(focusParties),Infinity));
 addAudit('compliance-checks','合规指标核验明细',['对手方名称','工商统计状态','黑名单','失信被执行人','行政处罚数量','诉讼案件数量',...moneyHeaders],
  focusParties.map(x=>{
   const personal=isPersonal(x.name);
   const profile=personal?null:profiles.get(x.name);
   return [x.name,personal?'排除个人':profile?'已匹配工商档案':'未匹配工商档案',x.black?'是':'否',
    profile?.dishonest??'',profile?.penalties??'',profile?.cases??'',...financial(x)];
  }),'黑名单按名称判断；失信、行政处罚及诉讼只统计符合工商范围且匹配到档案的对手方。');

 const registryScreens={
  days:[v=>v>=criteria.daysMin&&v<=criteria.daysMax,'经营天数 '+criteria.daysMin+'–'+criteria.daysMax+' 天（含边界）'],
  insured:[v=>v<=criteria.insuredMax,'参保人数 ≤ '+criteria.insuredMax+' 人'],
  capital:[v=>v>=criteria.capitalMinWan*10000&&v<=criteria.capitalMaxWan*10000,'注册资本 ['+criteria.capitalMinWan+'–'+criteria.capitalMaxWan+'] 万元（含边界）'],
  paidRatio:[v=>v>=criteria.paidMin&&v<=criteria.paidMax,'实缴占注册资本 '+criteria.paidMin+'%–'+criteria.paidMax+'%（含边界）']
 };
 for(const [id,label,unit]of R.metrics){
  const bounds=R.boundsFor(id,settings.registryBounds);
  const labels=R.intervalLabels(bounds,id).slice(0,-1).map(x=>id==='paidRatio'?x.replace(/\d+(?:\.\d+)?/g,n=>n+'%'):x);
  const groups=labels.map(()=>[]);
  for(const x of enterprise){
   const bucket=R.bucket(registryMetric(profiles.get(x.name),id),bounds,id);
   if(bucket<groups.length)groups[bucket].push(x);
  }
  const name=label+'区间（'+(id==='capital'?'百万':unit)+'）';
  stacked(registrySection,name,labels.map((l,i)=>[l,groups[i].length,totals(groups[i])]));
  registrySection.charts.at(-1).boundaryNote='区间口径：'+labels.join('；')+'。每个有效数值只计入一档，缺失值不参与分布。'+(id==='days'?'1年按365天计算；经营天数＝工商计算截止日期－经营开始时间，不额外加一天。':id==='capital'?'按折合人民币后的金额归档：100万元＝1百万元。注册资本有值但币种为空时按人民币核验；已明确币种的外币缺少可用汇率时不归档。':'');
  if(registryScreens[id]){
   const [predicate,description]=registryScreens[id];
   const hits=enterprise.filter(x=>{const v=registryMetric(profiles.get(x.name),id);return v!=null&&predicate(v);});
   if(['days','insured','capital'].includes(id)){
    registryHitGroups.push(hits);
    registrySection.overviewHighlights[id]=highestTurnoverHighlight(hits);
    registrySection.overviewMetrics[id]=executiveMetrics(hits);
   }
   table(registrySection,name+'筛选结果',['筛选条件','识别对手方数量',...moneyHeaders],[[description,hits.length,...financial(totals(hits))]]);
  }
 }
 table(registrySection,'工商档案匹配汇总',['指标','对手方数量',totalHeaders[0],'说明'],[
  ['工商档案匹配',matched.length,amount(turnover(totals(matched))),'本期企业 '+enterprise.length+' 家，未匹配 '+(enterprise.length-matched.length)+' 家']
 ]);
 const fieldTable=R.table(matched.map(x=>{const profile=profiles.get(x.name);return {...profile,capital:capitalInWan(profile.capital),days:R.value(profile,'days',registryEnd,rates)};}),registryEnd,rates);
 const fieldHeaders=fieldTable.headers.map(h=>h==='注册资本'?capitalHeader:h);
 const capitalIndex=fieldHeaders.indexOf(capitalHeader)+1;
 fieldHeaders.splice(capitalIndex,0,capitalCnyHeader,'注册资本分组（百万）');
 const matchedRows=fieldTable.rows.map((r,i)=>{
  const profile=profiles.get(matched[i].name),days=R.value(profile,'days',registryEnd,rates);
  const raw=registryValue(originalProfiles.get(matched[i].name)?.days);
  const capital=registryMetric(profile,'capital');
  const fields=[...r];
  fields.splice(capitalIndex,0,capitalInWan(capital),capitalBands[R.bucket(capital,capitalBounds,'capital')]);
  return [...fields,raw??null,registryEnd,days,days!=null&&raw!=null&&String(raw).trim()!==''&&Number.isFinite(Number(raw))?days-Number(raw):null,...financial(matched[i])];
 });
 table(registrySection,'本期工商匹配明细',[...fieldHeaders,'导入原经营天数','报告结束日期','按日期计算经营天数','计算值－原天数',...moneyHeaders],matchedRows);
 addAudit('registry','工商指标分组及筛选明细',['对手方名称','工商统计状态','工商计算截止日','经营开始时间','经营天数','经营天数分组','经营筛选命中','社保人数','社保人数分组','社保筛选命中',capitalCnyHeader,'注册资本分组（百万）','资本筛选命中',...moneyHeaders],
  focusParties.map(x=>{
   const profile=profiles.get(x.name);
   const eligible=!!profile&&!isPersonal(x.name);
   const columns=['days','insured','capital'].flatMap(id=>{
    const v=eligible?registryMetric(profile,id):null,bounds=R.boundsFor(id,settings.registryBounds);
    return [id==='capital'?capitalInWan(v):v,eligible?R.intervalLabels(bounds,id)[R.bucket(v,bounds,id)]:'',eligible&&v!=null?(registryScreens[id][0](v)?'是':'否'):''];
   });
   return [x.name,isPersonal(x.name)?'排除个人':profile?'已匹配工商档案':'未匹配工商档案',registryEnd,profile?.start??'',...columns,...financial(x)];
  }),'按本期外部对手方名称精确匹配；显示进入工商统计的范围、档案匹配和各指标的分档／筛选结果。');


 const persons=section('people','2.3.3 交易对手方为个人或疑似个人的分析','合计包括所选期间合并范围外、对手方名称去掉首尾空格后非空且不超过4个字符的全部流水。金额和笔数逐笔分类，按本方单位＋姓名匹配员工主档，其次按关联方主档识别董监高，剩余流水归为其他个人。人数按姓名去重，依员工、董监高、其他个人的顺序归入一类。');
 const individuals=[...people.values()];
 const personalTotal=totals(individuals);
 const otherIndividuals=[...otherPersonalParties.values()];
 persons.overview=executiveMetrics(otherIndividuals);
 persons.overviewHighlight=highestTurnoverHighlight(otherIndividuals);
 const personalGroups=[['合计',individuals.length,personalTotal],...personalTypes.map(type=>
  [type,individuals.filter(x=>x.personType===type).length,personalTransactions.get(type)])];
 table(persons,'个人交易汇总',['类型','人数（人）',...directionHeaders,...totalHeaders.slice(0,2)],personalGroups.map(([label,count,stats])=>
  [label,count,...directions(stats,personalTotal),amount(turnover(stats)),stats.n]));
 Object.assign(persons.tables.at(-1),{grouped:true,totalColumns:2});
 persons.note+=' 流入和流出占比分别以本节同方向金额为分母，按换算成百万前的金额计算。';
 table(persons,'个人交易明细',['姓名','个人类型',...moneyHeaders],sortBy(individuals,turnover).map(x=>[x.name,x.personType,...financial(x)]));

 const follow=section('follow','2.3.4 已识别有待进一步分析的交易对手方的分析'+followTitleNote,'收支重合和未识别客商关系的全部统计、区间及筛选结果均已剔除集团合并单位内的交易，同时剔除交易对手方名称为空（含纯空格）的数据。柱图与区间表展示完整候选分布。下方筛选结果仅统计符合所设条件的对手方。收支重合比例＝较小方向金额 ÷ 较大方向金额，包含单向交易并按0归第一档。未识别客商逐笔按本方单位＋对手方匹配，汇总客户、供应商主档均未命中的流水。代表性结果来自筛选命中项；重合比例并列时取交易总额较高者，总额仍并列时按名称排序。');
 const overlap=x=>ratio(Math.min(x.in,x.out),Math.max(x.in,x.out));
 const overlapCandidates=focusParties.filter(x=>x.in>0||x.out>0);
 const overlapList=overlapCandidates.filter(x=>turnover(x)>=E.cents(criteria.overlapAmount)&&overlap(x)>=criteria.overlapPercent/100);
 const unidentified=[...unidentifiedByName.values()];
 const unknownList=unidentified.filter(x=>turnover(x)>=E.cents(criteria.unknownAmount));
 const rules=[['收支重合',overlapList],['未识别客商关系',unknownList]];
 follow.overviewMetrics=rules.map(([,items])=>executiveMetrics(items));
  const unitCode=originalCurrency||'CNY';
 const followConditions=[
  '含单向往来（重合比例为0）；交易总额 ≥ '+currency.format(criteria.overlapAmount)+' '+unitCode+'；重合比例 ≥ '+criteria.overlapPercent+'%',
  '统计本方单位＋对手方组合在客户、供应商主档均未命中的流水；交易总额 ≥ '+currency.format(criteria.unknownAmount)+' '+unitCode
 ];
 const byOverlap=[...overlapList].sort((a,b)=>overlap(b)-overlap(a)||turnover(b)-turnover(a)||a.name.localeCompare(b.name,'zh-CN'));
 const highestOverlap=byOverlap[0];
 const highestUnknown=sortBy(unknownList,turnover)[0];
 follow.overviewHighlights=[
  highestOverlap?overviewHighlight(highestOverlap,overlap(highestOverlap)):null,
  highestTurnoverHighlight(unknownList)
 ];
 const representatives=[highestOverlap,highestUnknown].map((x,i)=>{
  if(!x)return '本期无符合筛选条件的对手方。';
  const lead=i?'其中，'+x.name+'交易总额最高':'其中，收支重合比例最高'+(overlap(x)*100).toFixed(2)+'%，'+x.name;
  return lead+'，流入金额'+currency.format(amount(x.in))+'百万元，流出金额'+currency.format(amount(x.out))+'百万元。';
 });
 table(follow,'待分析对手方汇总',['识别规则','对手方数量',...moneyHeaders,'筛选条件','筛选代表性结果'],rules.map(([n,rs],i)=>[n,rs.length,...financial(totals(rs)),followConditions[i],representatives[i]]));
 for(const [n,rs] of rules)table(follow,n+'明细',['对手方名称','收支重合比例',...moneyHeaders],sortBy(rs,turnover).map(x=>[x.name,overlap(x),...financial(x)]));
 function distribution(name,rs,labels,classify){
  const sets=labels.map(()=>[]);
  rs.forEach(x=>sets[classify(x)].push(x));
  stacked(follow,name,labels.map((n,i)=>[n,sets[i].length,totals(sets[i])]));
 }
 distribution('收支重合比例区间',overlapCandidates,['<20%','20%～<50%','50%～<80%','≥80%'],x=>overlap(x)<.2?0:overlap(x)<.5?1:overlap(x)<.8?2:3);
 const unknownBand=x=>{const m=amount(turnover(x));return m<5?0:m<10?1:m<20?2:3;};
 distribution('未识别客商的交易金额区间',unidentified,['<5百万','5～<10百万','10～<20百万','≥20百万'],unknownBand);
 for(const [i,items] of [overlapCandidates,unidentified].entries()){
  const [label,hits]=rules[i];
  const hitNames=new Set(hits.map(x=>x.name));
  addAudit('follow',label+'分档明细',['对手方名称','统计区间','收支重合比例','是否命中筛选',...moneyHeaders],items.map(x=>{
   const ratio=overlap(x),index=i?unknownBand(x):ratio<.2?0:ratio<.5?1:ratio<.8?2:3;
   return [x.name,follow.charts[i].rows[index][0],ratio,hitNames.has(x.name)?'是':'否',...financial(x)];
  }),i?'只保留客户和供应商主档均未命中的本方＋对手方流水，然后按名称汇总。':'包含单向交易，重合比例按较小方向金额÷较大方向金额计算。');
 }

 const overlapNames=new Set(overlapList.map(x=>x.name)),unknownNames=new Set(unknownList.map(x=>x.name));
 const commonRanking=[0,1,2,3],moneyRanking=[5,6,7,8,9,10,11,12,13];
 const rankingHeaders=[...cpHeaders,'个人类型','收支重合','未识别客商关系','失信被执行人','行政处罚数量','经营天数','所属行业'];
 function registryFields(name){
  if(isPersonal(name))return Array(4).fill('');
  const p=profiles.get(name);
  return [p?.dishonest,p?.penalties,R.value(p,'days',registryEnd,rates),p?.industry].map(x=>x??'');
 }
 function sectionRanking(owner,title,candidates,columns,selectedNames){
  const unique=new Map(candidates.map(item=>[item.name,item]));
  const ranked=sortBy([...unique.values()].map(item=>({...counterparties.get(item.name),...item})),turnover);
  const listedParties=selectedNames?ranked.filter(item=>selectedNames.has(item.name)):ranked.slice(0,20);
  const remaining=selectedNames?ranked.filter(item=>!selectedNames.has(item.name)):ranked.slice(20);
  const categoryTotal=totals(ranked);
  const summary=(label,items)=>rankingSummary(label,items,categoryTotal);
  const grouped=rankGroups(listedParties,categoryTotal);
  const rows=[summary('本类别合计',ranked),...grouped.rows,summary(selectedNames?'入选小计':'前20小计',listedParties),summary('其他',remaining)];
  const identityHeaders=owner.id==='people'?[]:owner.id==='registry'?['经营天数',...registryIdentityHeaders.slice(1)]:registryIdentityHeaders;
  const listed=rows.map(row=>{
   const name=row[1],detail=typeof row[0]==='number';
   const values=detail
    ?[...row,people.get(name)?.personType||'',overlapNames.has(name)?'是':'',unknownNames.has(name)?'未识别':'',...(['compliance-checks','registry'].includes(owner.id)?registryFields(name):[])]
    :row;
   const identity=identityHeaders.length?registryIdentityFields(row):[];
   if(owner.id==='registry')identity[0]=values[19]??'';
   return [...columns.map(i=>values[i]??''),...identity,''];
  });
  table(owner,title,[...columns.map(i=>rankingHeaders[i]),...identityHeaders,'说明'],listed);
  Object.assign(owner.tables.at(-1),{categoryBands:grouped.categoryBands,focusRanking:true});
 }
 sectionRanking(compliance,'2.3.1 合规事项前20大对手方',[...flagged,...dishonest,...penalties],
  [...commonRanking,4,17,18,19,20,...moneyRanking]);
 const registryTopNames=new Set(registryHitGroups.flatMap(hits=>sortBy(hits,turnover).slice(0,20).map(item=>item.name)));
 sectionRanking(registrySection,'2.3.2 工商信息前20大对手方',registryHitGroups.flat(),
  [...commonRanking,4,...moneyRanking],registryTopNames);
 sectionRanking(persons,'2.3.3 个人及疑似个人前20大对手方',individuals,
  [0,1,2,14,3,...moneyRanking]);
 const followTopNames=new Set([...sortBy(overlapList,turnover).slice(0,20),...sortBy(unknownList,turnover).slice(0,20)].map(item=>item.name));
 sectionRanking(follow,'2.3.4 待进一步分析的前20大对手方',[...unknownList,...overlapList],
  [...commonRanking,4,15,16,...moneyRanking],followTopNames);
 for(const section of [compliance,registrySection,persons,follow]){
  section.note=focusScopeNote+'。'+section.note+' 前20大按各自筛选结果的交易总额排序，按名称是否含'+institutionGroup+'分组，组内保留原排名。本类别合计包括'+([registrySection,follow].includes(section)?'入选小计':'前20小计')+'和其他，占比分母为本类别所有入选对手方的对应金额。';
 }
 follow.note+=' 收支重合与未识别客商关系分别按交易总额取前20大，再按名称取并集。同一对手方同时符合两个条件时，合并清单采用收支重合口径的流水金额；仅符合未识别客商关系时，金额只含本方单位＋对手方组合未命中客户及供应商主档的流水。';
 const bigRows=new Set(big);
 addAudit('','本期流水归类明细',['源Excel行','流水号','本方名称','本方账号','对手方名称','交易日期','交易时间','币种','核验流入金额（元）','核验流出金额（元）','交易范围','单笔金额分组','大额阈值命中','摘要为空','交易类型','本方组合客商分类','名称关联性质','关联组合命中类型','2.1第三方清单流水范围','未识别客商候选','个人分类','1.3交易性质'],
  rows.map(r=>{
   const name=clean(r[3]),k=key(r[0],r[3]),eligible=isFocusCounterparty(name)&&!own.has(r[3]);
   const customer=!!name&&masterSets.customer.has(k),supplier=!!name&&masterSets.supplier.has(k);
   const partyType=customer&&supplier?'客商一体':customer?'客户':supplier?'供应商':'非客商';
   const person=eligible&&isShortCounterpartyName(name)?employeePairs.has(k)?'员工':String(relatedByName.get(name)||'').split('、').some(role=>E.isRelatedOfficer(name,role))?'董监高':'其他个人':'';
   return [originalIndex.get(r),r[15],r[0],String(r[1]??''),name,day(r[5]),r[6],r[7],E.money(value(r,8,fx)),E.money(value(r,10,fx)),
    !name?'对手方为空':isInternal(r)?'合并范围内':'合并范围外',buckets[amountBucket(r)],bigRows.has(r)?'是':'否',clean(r[16])?'否':'是',r[14],partyType,
    relatedByName.has(name)?'关联方':'第三方',[...(relatedPairTypes.get(k)||[])].join('、'),eligible&&!related.has(name)?'纳入':'排除',
    eligible&&!customer&&!supplier?'是':'否',person,{blank:'对手方为空',internal:'合并范围内',related:'关联方',thirdParty:'第三方'}[transactionNature(r)]];
  }),'以源Excel行和流水号回查。本方组合与名称匹配分别列示，供核对不同章节的统计口径。');
 const numbering={scope:['2.1','1.1'],features:['2.2','1.2'],concentration:['2.3','1.3'],counterparties:['3.1','2.1'],related:['3.2','2.2']};
 for(const s of model.sections){
  const pair=numbering[s.id];
  if(pair){
   const [old,next]=pair;
   const rename=v=>v.startsWith(old)?next+v.slice(old.length):v;
   s.title=rename(s.title);for(const t of s.tables)t.name=rename(t.name);
  }
 }
 const appendix=model.sections.splice(model.sections.findIndex(s=>s.id==='background'),1)[0];
 appendix.title='附录 被审计单位企业背景';
 appendix.tables.forEach(t=>t.name=t.name.replace(/^1\./,'附录 '));
 model.sections.push(appendix);
 return model;
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const currency=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const capitalNumber=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:4});
const integer=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:0});
const formatRate=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:20});
const thresholdNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:6});
const display=(v,header)=>typeof v!=='number'?esc(v):/占比|比例|占第三方/.test(header)?(100*v).toFixed(2)+'%':/金额|余额|交易总额/.test(header)?currency.format(v):/笔数|总交易行数/.test(header)?integer(v):String(v);
const palette=['#24569e','#5283c5','#83a9dc','#abc6eb','#a92226','#cc4c50','#df8588','#efb9bb'];
function natureCardHTML(card){
 const total=stats=>currency.format(stats.amount)+'百万/'+integer(stats.count)+'笔';
 if(card.partyGroups){
  const groups=card.partyGroups.map(([label,stats])=>esc(label)+'：<strong class="report-nature-group-total">'+
   (stats.parties===undefined?'':integer(stats.parties)+'家/')+total(stats)+'</strong>').join('　');
  return '<article class="report-nature-inline"><p class="report-detail-summary">交易总额/交易笔数：<strong>'+total(card)+
   '</strong>　涉及被审计单位：<strong>'+integer(card.companies)+'家</strong>　'+groups+'</p></article>';
 }
 const largeGroups=[...card.breakdown].reverse().map(([label,parties,amount,count])=>
  '<p class="report-large-line report-large-group">涉及<span class="report-large-scope">'+esc(label)+
  '</span>对手方个数/交易总额/交易笔数：<strong class="report-large-red">'+
  integer(parties)+'家/'+total({amount,count})+'</strong></p>'
 ).join('')+
  '<p class="report-large-line report-large-group">涉及<span class="report-large-scope">对手方为空</span>'+
  '交易总额/交易笔数：<strong class="report-large-red">'+total(card.blankCounterparty)+'</strong></p>';
 const overview='<div class="report-large-card"><p class="report-large-line report-large-condition">'+esc(card.condition)+'</p>'+
  '<p class="report-large-line report-large-overview-metrics">交易总额/交易笔数：<strong class="report-large-value">'+total(card)+'</strong></p>'+
  '<p class="report-large-line">涉及被审计单位：<strong class="report-large-company">'+integer(card.companies)+' 家</strong></p></div>';
 return sideBySide([overview,'<div class="report-large-card report-large-scopes">'+largeGroups+'</div>'],
  'report-nature-cards report-stat-rule report-large-overview');
}
function tableCell(value,header){
 if(header==='未识别客商关系'&&value==='未识别')return '<span class="report-unidentified">未识别</span>';
 if(header==='状态'&&['已上传','部分缺失','未上传'].includes(value))return '<span class="report-status" data-status="'+esc(value)+'">'+esc(value)+'</span>';
 if(typeof value==='number'&&[capitalHeader,capitalCnyHeader].includes(header))return capitalNumber.format(value);
 if(typeof value==='number'&&/占比|比例|占第三方/.test(header))return (100*value).toFixed(2);
 if(typeof value==='string'&&header.includes('%')&&/区间|占比|比例|占第三方/.test(header))return esc(value.replace(/(\d)%/g,'$1'));
 return display(value,header);
}
let reportPagerTables=[],reportInteractiveTables=[],renderAllRows=false,renderForExport=false;
function detailRowsHTML(t,rows){
 return rows.map((r,index)=>{
  const category=t.categoryBands?.has(r[0]);
  const muted=t.personalRanks&&typeof r[0]==='number'&&institutionName(r[1]);
  const subtotal=category||t.largeDetail&&/^(前20大小计|非前\s*20\s*大合计)/.test(r[0]);
  const amountColumn=subtotal?t.headers.findIndex(h=>h.includes('流入金额')):0;
  const total=subtotal||r.some((v,i)=>i<2&&typeof v==='string'&&/^(合计|小计|本类别合计|前20小计|清单小计|入选小计|前20大[小合]计|非前20大合计)/.test(v));
  const cells=t.headers.slice(amountColumn).map((h,j)=>{
   const value=r[amountColumn+j];
   const groupSize=j===0?t.mergeFirstColumn:0;
   if(groupSize&&index%groupSize!==0)return '';
   const rowspan=groupSize?' rowspan="'+Math.min(groupSize,rows.length-index)+'"':'';
   const numeric=typeof value==='number';
   const countOrShare=value!==''&&value!=null&&(
    /笔数|占比|占第三方/.test(h)||t.rightAlignCount&&/^(对手方数量|人数（人）|社保人数)$/.test(h)||
    h==='本期结果'&&r[0]==='识别对手方数'
   );
   const monetary=numeric&&(t.amountMatrix||/金额|余额|交易总额|^(注册资本|实缴资本)/.test(h)&&!/占比|笔数|占第三方/.test(h))||h==='本期结果'&&/金额/.test(r[0]);
   return '<td'+rowspan+' class="'+[numeric?'report-num':'',monetary?'report-amount':'',countOrShare?'report-count-share':''].filter(Boolean).join(' ')+'">'+(t.amountMatrix&&numeric?currency.format(value):tableCell(value,h))+'</td>';
  });
  if(subtotal)cells.unshift('<td colspan="'+amountColumn+'">'+esc(r[0])+'</td>');
  return '<tr'+(category?' class="report-category-band"':total?' class="report-total"':muted?' class="report-person-muted"':'')+'>'+cells.join('')+'</tr>';
 }).join('')||'<tr><td colspan="'+t.headers.length+'">'+esc(t.emptyMessage||'本期无记录')+'</td></tr>';
}
function detailSummaryHTML(note){
 return '<p class="muted report-detail-summary">'+
  esc(note).replace(/\d[\d,]*(?:\.\d+)?/g,n=>'<strong class="report-stat-value">'+n+'</strong>').replaceAll('\n','<br>')+'</p>';
}
function tableHTML(t){
 const interactiveId=renderForExport?null:reportInteractiveTables.push(t)-1;
 const pageable=false,id=null;
 const visible=t.rows.slice(0,t.limit??(pageable?20:t.rows.length));
 const heading=h=>'<th>'+esc(reportHeader(h))+'</th>';
 const spanning=h=>'<th rowspan="2">'+esc(reportHeader(h))+'</th>';
 const directionHead=(prefix,metrics,suffix='',totals=[])=>'<tr>'+prefix+
  '<th colspan="'+metrics.length/2+'">流入</th><th colspan="'+metrics.length/2+'">流出</th>'+suffix+
  (totals.length?'<th colspan="'+totals.length+'">交易金额合计</th>':'')+'</tr><tr>'+
  metrics.map(h=>heading(h.slice(2))).join('')+totals.map(heading).join('')+'</tr>';
 const totalStart=t.headers.length-(t.totalColumns||0);
 const groupedLabels=t.groupedLabelColumns??2;
 const head=t.flowSummary?directionHead(spanning(t.headers[0]),t.headers.slice(1,-1),spanning(t.headers.at(-1))):
  t.grouped?directionHead(t.headers.slice(0,groupedLabels).map(spanning).join(''),t.headers.slice(groupedLabels,totalStart),'',t.headers.slice(totalStart)):
  '<tr>'+t.headers.map(heading).join('')+'</tr>';
 const summaryRow=t.summaryHTML?'<tr><td class="report-nature-summary-cell" colspan="'+t.headers.length+'">'+t.summaryHTML+'</td></tr>':'';
 const colgroup=t.columnWidths?'<colgroup>'+t.columnWidths.map(width=>'<col style="width:'+width+'%">').join('')+'</colgroup>':'';
 return '<div class="report-table">'+(t.hideTitle?'':'<h4'+(t.sectionRanks?' class="report-section-rank-title"':'')+'>'+headingTitleHTML(t.name)+'</h4>')+(t.note?detailSummaryHTML(t.note):'')+
  '<div class="table-scroll"><table class="table'+(t.largeDetail?' report-large-detail-table':t.flowSummary?' report-flow-summary-table':t.counterpartyRanks?' report-counterparty-rank-table':t.sectionRanks?' report-section-rank-table':'')+(t.uniformRankRows?' report-uniform-rank-table':'')+'"'+(interactiveId==null?'':' data-report-table="'+interactiveId+'"')+'>'+colgroup+(t.hideHeader?'':'<thead>'+summaryRow+head+(t.filterHeaders?'<tr class="report-filter-header">'+t.filterHeaders.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr>':'')+'</thead>')+'<tbody>'+detailRowsHTML(t,visible)+'</tbody></table></div>'+
  (pageable?'<div class="pagination" data-report-pager="'+id+'" aria-label="'+esc(t.name)+'分页"></div>':visible.length<t.rows.length?'<p class="muted">页面显示前 '+visible.length+' 行，共 '+t.rows.length+' 行。完整明细见本期核验 Excel。</p>':'')+'</div>';
}
const printPagers=[];
function mountPagers(){
 printPagers.length=0;
 for(const el of document.querySelectorAll('[data-report-pager]')){
  const t=reportPagerTables[Number(el.dataset.reportPager)],tbody=el.previousElementSibling.querySelector('tbody');
  let page=1,pageSize=20;
  const draw=()=>{
   tbody.innerHTML=detailRowsHTML(t,t.rows.slice((page-1)*pageSize,page*pageSize));
   g.renderAuditPager(el,{total:t.rows.length,page,pageSize,onPage:n=>{page=n;draw();},onPageSize:n=>{pageSize=n;page=1;draw();}});
  };
  draw();
  printPagers.push({showAll:()=>{tbody.innerHTML=detailRowsHTML(t,t.rows);},restore:draw});
 }
}
g.addEventListener?.('beforeprint',()=>printPagers.forEach(p=>p.showAll()));
g.addEventListener?.('afterprint',()=>printPagers.forEach(p=>p.restore()));
function stackedHTML(c,onlyDirection,{highlightTitle=false,showEmptyNote=true,summaryTarget,captionClass=''}={}){
 const total=[2,5].map(j=>c.rows.reduce((n,r)=>n+r[j],0));
 const peak=onlyDirection===undefined?Math.max(...total):total[onlyDirection];
 const stepBase=peak?10**Math.floor(Math.log10(peak/4)):1;
 const step=Math.ceil(peak/(4*stepBase))*stepBase||1, max=4*step;
 const fill=(i,d)=>'hsl('+(d?2:214)+' '+(d?58:67)+'% '+(26+60*i/Math.max(1,c.rows.length-1))+'%)';
 const ticks=Array.from({length:5},(_,i)=>{
  const y=142-i*29;
  return '<path d="M54 '+y+'H318" stroke="#e7edf5"/><text x="49" y="'+(y+3)+'" text-anchor="end">'+esc((step*i).toLocaleString('zh-CN',{maximumFractionDigits:6}))+'</text>';
 }).join('');
 const bars=[2,5].map((j,d)=>{
  if(onlyDirection!==undefined&&d!==onlyDirection)return '';
  let y=142;
  const x=onlyDirection===undefined?86+d*133:139,dir=d?'流出':'流入';
  const segments=c.rows.map((r,i)=>{
   const h=r[j]/max*116;y-=h;
   return h?'<rect x="'+x+'" y="'+y+'" width="62" height="'+h+'" fill="'+fill(i,d)+'"><title>'+esc(dir+' · '+r[0]+'：'+currency.format(r[j])+' 百万元 / '+integer(r[j+1])+' 笔')+'</title></rect>':'';
  }).join('');
  return segments+'<text x="'+(x+31)+'" y="158" text-anchor="middle">'+dir+'</text><text x="'+(x+31)+'" y="173" text-anchor="middle">'+esc(currency.format(total[d])+' 百万')+'</text>';
 }).join('');
 const legendDirections=onlyDirection===undefined?[0,1]:[onlyDirection];
 return '<figure class="report-chart report-stacked"><figcaption'+(summaryTarget?' id="'+esc(summaryTarget)+'" data-summary-target':'')+(highlightTitle||captionClass?' class="'+(highlightTitle?'report-large-chart-title':captionClass)+'"':'')+'>'+headingTitleHTML(c.name)+'</figcaption><ul class="report-stack-legend">'+c.rows.map((r,i)=>'<li>'+legendDirections.map(d=>'<i style="background:'+fill(i,d)+'"></i>').join('')+esc(r[0])+'</li>').join('')+'</ul><svg role="img" aria-label="'+esc(c.name+(onlyDirection===undefined?'，左为流入，右为流出':onlyDirection?'，流出':'，流入'))+'" viewBox="0 0 330 181"><text x="54" y="15">金额（百万元）</text>'+ticks+bars+'</svg>'+(peak||!showEmptyNote?'':'<p class="muted">本期无命中金额</p>')+'</figure>';
}
const filterValue=n=>'<strong>['+esc(n)+']</strong>';
const defaultCriteriaFor=(group,c)=>criteriaFields[group].every(([key])=>c[key]===criteriaDefaults[key]);
function criteriaConditionHTML(group,c,description){
 const isDefault=defaultCriteriaFor(group,c);
 return '<p class="report-registry-condition">'+description+
  ' <span>（'+(isDefault?'系统默认':'用户自定义')+'）</span></p>';
}
function registryConditionHTML(group,c){
 const ranges={
  registryDays:c.daysMin===0?'经营天数 ≤ '+filterValue(c.daysMax)+' 天':
   filterValue(c.daysMin)+' 天 ≤ 经营天数 ≤ '+filterValue(c.daysMax)+' 天',
  registryInsured:'社保人数 ≤ '+filterValue(c.insuredMax)+' 人',
  registryCapital:'注册资本 '+filterValue(c.capitalMinWan)+'–'+filterValue(c.capitalMaxWan)+' 万元'
 };
 return criteriaConditionHTML(group,c,ranges[group]);
}
function followConditionHTML(group,c,code){
 const limit=group==='overlap'?c.overlapAmount:c.unknownAmount;
 const unit=code&&code!=='CNY'?' '+esc(code):'元';
 const amountLimit='与对手方交易总额'+filterValue(thresholdNumber.format(limit))+unit+'及以上';
 const ratioLimit=group==='overlap'?'，且流入总额与流出总额重合比例'+filterValue(c.overlapPercent+'%')+'及以上':'';
 return criteriaConditionHTML(group,c,amountLimit+ratioLimit);
}
function screenResultHTML(r){
 const moneyAndCount=(value,count)=>currency.format(value)+'百万/'+integer(count)+'笔';
 return tableHTML({name:'',hideTitle:true,hideHeader:true,headers:['指标','本期结果'],rows:[
  ['识别对手方数',integer(r[1])],
  ['识别流入金额/笔数',moneyAndCount(r[2],r[3])],
  ['识别流出金额/笔数',moneyAndCount(r[4],r[5])]
 ]});
}
function chartAndTable(chart,tables,criteria,{chartTitle,showTableCaption=true,showBoundaryNote=true,registryDimension,summaryTarget,captionClass,
 columnWidths=registryDimension?[21,12,15,8,10.5,15,8,10.5]:undefined}={}){
 const table=tables.find(t=>t.name===chart.name);
 const screen=tables.find(t=>t.name===chart.name+'筛选结果');
 const filterGroup=chart.name.startsWith('经营天数')?'registryDays':chart.name.startsWith('参保人数')?'registryInsured':chart.name.startsWith('注册资本')?'registryCapital':'registryPaid';
 let results='';
 if(screen){
  const r=screen.rows[0];
  const condition=registryDimension
   ?registryConditionHTML(filterGroup,criteria)
   :'<p class="report-note">'+esc(r[0])+'</p>';
  results='<div class="report-registry-screen"><h4>系统设定筛选条件</h4>'+
   (criteria?criteriaForm(filterGroup,criteria):'')+condition+screenResultHTML(r)+'</div>';
 }
 const headers=registryDimension?[registryDimension,...table.headers.slice(1)]:table?.headers;
 return stackedHTML(chartTitle?{...chart,name:chartTitle}:chart,undefined,{summaryTarget,captionClass})+(table?tableHTML({...table,headers,columnWidths,rightAlignCount:true,hideTitle:!showTableCaption}):'')+
  (showBoundaryNote&&chart.boundaryNote?'<p class="report-boundary-note">'+esc(chart.boundaryNote)+'</p>':'')+results;
}
// Distinguish customer, supplier, dual-role and non-merchant series within each direction.
const monthlyTrendColors=[
 ['#0B2B55','#1D5C9E','#599BD8','#C4E0F9'],
 ['#540D20','#992636','#D96773','#F8CDD3']
];
function monthlyTrendGuide(month,inMask,outMask){
 const masks=[inMask,outMask];
 const rows=categories.map((_,position)=>{
  const category=categories.length-1-position,y=56+position*22;
  const bars=masks.map((mask,direction)=>{
   const color=monthlyTrendColors[direction][category],left=direction===0;
   const x=left?13:149,edge=left?31:149,anchor=left?61:119;
   const opacity=mask[category]==='1'?1:.27;
   return '<rect x="'+x+'" y="'+y+'" width="18" height="22" fill="'+color+'" fill-opacity="'+opacity+'" stroke="#fff" stroke-width=".7"/>'+
    '<path d="M'+edge+' '+(y+11)+'H'+anchor+'" fill="none" stroke="'+color+'" stroke-opacity="'+opacity+'" stroke-width="1.15"/>';
  }).join('');
  return bars+'<text x="90" y="'+(y+14)+'" text-anchor="middle" style="font-size:10px">'+categories[category]+'</text>';
 }).join('');
 return '<rect x="0" y="20" width="180" height="149" rx="4" fill="#f7fafd" stroke="#cbd9e7"/>'+
  '<text x="90" y="38" text-anchor="middle" style="font-size:10px;font-weight:700">色块分类 · '+esc(month||'本期')+'</text>'+
  '<text x="22" y="51" text-anchor="middle">流入</text><text x="158" y="51" text-anchor="middle">流出</text>'+
  rows+'<text x="90" y="159" text-anchor="middle" style="font-size:8px">淡化色块表示该类别无交易</text>';
}
function trendHTML(t){
 const annual=t.rows.length<=12;
 const plotWidth=annual?920:Math.max(520,t.rows.length*30),height=185;
 const guideOffset=plotWidth+12,width=renderForExport?plotWidth:guideOffset+183;
 const directionTotal=(r,d)=>categories.reduce((s,_,i)=>s+r[1+i*2+d],0);
 const rawMax=Math.max(1,...t.rows.map(r=>Math.max(directionTotal(r,0),directionTotal(r,1))));
 const magnitude=10**Math.floor(Math.log10(rawMax/5)),tickStep=Math.ceil(rawMax/5/magnitude)*magnitude,max=tickStep*5;
 const ticks=Array.from({length:6},(_,i)=>{const y=158-i*26;return '<line x1="52" y1="'+y+'" x2="'+(plotWidth-4)+'" y2="'+y+'" stroke="#e1e7ef"/><text x="48" y="'+(y+3)+'" text-anchor="end">'+esc(currency.format(tickStep*i))+'</text>';}).join('');
 const step=(plotWidth-64)/Math.max(1,t.rows.length),labelInterval=Math.max(1,Math.ceil(t.rows.length/12));
 const masksFor=r=>[0,1].map(d=>categories.map((_,i)=>r[1+i*2+d]>0?'1':'0').join(''));
 const coverage=r=>masksFor(r).join('').replaceAll('0','').length;
 const initial=t.rows.reduce((best,r)=>!best||coverage(r)>=coverage(best)?r:best,null);
 const guide=renderForExport?'':monthlyTrendGuide(initial?.[0],...(initial?masksFor(initial):['0000','0000']));
 const bars=t.rows.map((r,i)=>{
  const barWidth=Math.min(annual?19:12,(step-3)/2);
  const x=58+i*step+(step-2*barWidth-1)/2;
  const monthCenter=x+barWidth+.5,active=!renderForExport&&r===initial;
  const [inMask,outMask]=masksFor(r);
  const control=renderForExport?'':' role="button" tabindex="0" aria-pressed="'+active+'" aria-label="查看 '+esc(r[0])+' 色块分类"';
  let html='<g data-trend-month="'+esc(r[0])+'" data-trend-in="'+inMask+'" data-trend-out="'+outMask+'"'+control+'>'+
   '<rect class="report-trend-selection" x="'+(58+i*step+1)+'" y="28" width="'+Math.max(0,step-2)+'" height="130" fill="'+(active?'#eef5fd':'transparent')+'"/>';
  if(i%labelInterval===0)html+='<text x="'+monthCenter+'" y="176" text-anchor="middle">'+esc(r[0].slice(2))+'</text>';
  for(let d=0;d<2;d++){
   let y=158;
   for(let j=0;j<categories.length;j++){
    const v=r[1+j*2+d],h=Math.max(0,130*v/max);
    if(!h)continue;
    y-=h;
    const separator=h>=2.5?' stroke="#ffffff" stroke-width=".75"':'';
    html+='<rect x="'+(x+d*(barWidth+1))+'" y="'+y+'" width="'+barWidth+'" height="'+h+'" fill="'+monthlyTrendColors[d][j]+'"'+separator+'><title>'+esc(r[0]+' '+categories[j]+(d?'流出':'流入')+' '+currency.format(v)+' 百万元')+'</title></rect>';
   }
  }
  return html+'</g>';
 }).join('');
 const legend=renderForExport?'<ul class="report-legend">'+categories.flatMap((label,i)=>monthlyTrendColors.map((colors,d)=>
  '<li><i style="background:'+colors[i]+'"></i>'+label+(d?'流出':'流入')+'</li>')).join('')+'</ul>':'';
 return '<figure class="report-chart report-concentration-chart"><figcaption>第三方资金交易月度分析<span class="report-subhead-note">（百万元）</span></figcaption>'+legend+
  '<div class="table-scroll"><svg role="group" aria-label="各月流入与流出金额及色块分类" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><path d="M52 28V158H'+(plotWidth-4)+'" stroke="#bacad0" fill="none"/><text x="4" y="18">百万</text>'+ticks+bars+
  (guide?'<g data-trend-guide transform="translate('+guideOffset+' 0)">'+guide+'</g>':'')+'</svg></div>'+
  (renderForExport?'':'<p class="muted report-trend-hint">点选任意月份的柱形，查看该月色块分类。</p>')+'</figure>';
}
function selectTrendMonth(event){
 const month=event.target.closest?.('[data-trend-month][role="button"]');
 if(!month||event.type==='keydown'&&event.key!=='Enter'&&event.key!==' ')return;
 if(event.type==='keydown')event.preventDefault();
 const chart=month.closest('svg');
 const previous=chart.querySelector('[data-trend-month][aria-pressed="true"]');
 if(previous===month)return;
 previous?.setAttribute('aria-pressed','false');
 previous?.querySelector('.report-trend-selection').setAttribute('fill','transparent');
 month.setAttribute('aria-pressed','true');
 month.querySelector('.report-trend-selection').setAttribute('fill','#eef5fd');
 chart.querySelector('[data-trend-guide]').innerHTML=monthlyTrendGuide(month.dataset.trendMonth,month.dataset.trendIn,month.dataset.trendOut);
}
g.document?.addEventListener('click',selectTrendMonth);
g.document?.addEventListener('keydown',selectTrendMonth);

function sideBySide(items,variant=''){
 return '<div class="report-panes '+variant+'">'+items.map(x=>'<div class="report-pane">'+x+'</div>').join('')+'</div>';
}
function subhead(title,note=''){
 return '<h4 class="report-subhead">'+headingTitleHTML(title+(note?'（'+note+'）':''))+'</h4>';
}
function extra(title,content){if(renderForExport)return '';return '<details class="report-extra"><summary>'+esc(title)+'</summary>'+content+'</details>';}
function metricHTML(label,main,detail=''){
 return '<div class="report-metric"><span>'+esc(label)+'</span><strong>'+esc(main)+'</strong>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>';
}
function coverHTML(s){
 const [cover,status]=s.tables;
 const info=cover.rows.slice(0,3);
 const version=cover.rows.find(([label])=>label==='报告版本');
 const row=([label,text])=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(text)+(label==='系统已有数据期间'?'<p>本报告系年审使用模版，本报告内资金流水交易统计信息均以一个财务年度作为一个分析期间核算。</p>':'')+'</td></tr>';
 const visibleStatus=status.rows.filter(r=>r[0]!=='总账科目余额表');
 const statusGroup=(rows,description)=>rows.map((r,index)=>
  '<tr>'+[0,1,3].map(i=>'<td'+(i===1?' title="'+esc(r[4])+'"':'')+'>'+tableCell(r[i],status.headers[i])+'</td>').join('')+
  (index===0?'<td class="report-cover-explanation" rowspan="'+rows.length+'">'+esc(description)+'</td>':'')+'</tr>'
 ).join('');
 const statusRows=statusGroup(visibleStatus.slice(0,3),'项目组需根据缺失的被审计单位以及银行账户的性质、业务量等方面的情况，考虑因相关信息的缺失对后附详细分析的影响。')+
  statusGroup(visibleStatus.slice(3),'若未上传相关主档信息，将会影响后附第2章节中关于根据交易对手方身份进行的详细分析的结果。');
 return '<table class="report-cover-grid"><tbody>'+info.map(row).join('')+'<tr><th scope="row">分析数据范围</th><td><div class="table-scroll"><table class="report-cover-status"><colgroup><col style="width:20%"><col style="width:12%"><col style="width:20%"><col style="width:48%"></colgroup><thead><tr>'+[0,1,3].map(i=>'<th>'+esc(status.headers[i])+'</th>').join('')+'<th>说明</th></tr></thead><tbody>'+statusRows+'</tbody></table></div></td></tr>'+row(version)+'</tbody></table><div class="report-cover-notes"><b>本报告数据展示说明</b><p>本报告仅展示特定指标的汇总分析，以及重点内容的前20大清单。特定分析事项的完整清单请见本报告附录Excel文件。依据交易对手方汇总的资金流水全量分析，请见同报告一同导出的&lt;资金流水核查和工商信息汇总明细附件.xlsx&gt;。</p><b>报告说明</b><p>本报告是由毕马威审计罗盘平台输出生成，基于对项目组上传的资金交易明细，通过平台设定的数据分析方法，帮助项目组对被审计单位进行风险画像，以及识别包括集中度高、可能存在潜在舞弊风险的交易对手方及相关交易。该报告属于审计风险评价的一部分，不构成任何实质性审计证据或审计意见。</p></div>';
}
function concentrationHTML(t,{outline=false}={}){
 const groups=['流入','流出'].map(direction=>{
  const outlined=direction==='流入'?['供应商','客商一体','非客商']:['客户','客商一体','非客商'];
  const rows=t.rows.filter(r=>r[0]===direction);
  return '<tbody>'+rows.map(([dir,band,nature,...values],i)=>
   '<tr'+(band==='合计'?' class="report-total"':'')+'>'+
   (i===0?'<th scope="rowgroup" rowspan="'+rows.length+'">'+esc(dir)+'</th>':'')+
   '<th scope="row">'+esc(band)+'</th><td>'+esc(nature)+'</td>'+
   values.map((v,j)=>{
    const offset=j%3;
    const edges=outline&&outlined.includes(categories[Math.floor(j/3)])?
     [i===0?'top':'',i===rows.length-1?'bottom':'',offset===0?'left':'',offset===2?'right':''].filter(Boolean).join(' '):'';
    return '<td class="report-num'+(offset===0?' report-amount':' report-count-share')+'"'+
     (edges?' data-concentration-edges="'+edges+'"':'')+'>'+tableCell(v,t.headers[j+3])+'</td>';
   }).join('')+'</tr>'
  ).join('')+'</tbody>';
 });
 const hint=outline?'<p class="report-section-hint report-concentration-hint">提示：请项目组重点关注客户流出、供应商流入、以及客商一体和非客商的交易，其中非客商交易的进一步分析请见本报告2.3.4</p>':'';
 return '<h4 class="report-subhead report-concentration-table-title">'+headingTitleHTML(t.name)+'</h4><div class="table-scroll"><table class="report-concentration"><thead><tr><th rowspan="2">方向</th><th rowspan="2">分布</th><th rowspan="2">性质</th>'+
  categories.map(c=>'<th scope="colgroup" colspan="3">'+esc(c)+'</th>').join('')+'</tr><tr>'+
  categories.map(()=>'<th>金额（百万）</th><th>笔数（笔）</th><th>占比（%）</th>').join('')+'</tr></thead>'+
  groups.join('')+'</table></div>'+hint;
}

function criteriaForm(group,criteria,bounds){
 const fields=criteriaFields[group].map(([id,label])=>{
  const optional=optionalFollowAmounts.has(id),value=optional&&criteria[id]===0?'':criteria[id];
  return '<label>'+esc(label)+'<input type="number" min="0" step="'+(['daysMin','daysMax','insuredMax'].includes(id)?'1':'any')+'" name="'+id+'" value="'+esc(value)+'"'+(optional?' placeholder="0"':' required')+'></label>';
 });
 return '<form class="report-criteria" data-report-criteria><b>设置筛选条件</b><div>'+fields.join('')+(group==='registry'?'<label>经营天数统计分界值（天）<input name="daysBounds" value="'+esc(g.AuditRegistry.boundsFor('days',bounds).join(', '))+'" required></label>':'')+'</div><button type="submit" class="btn btn-primary">应用筛选</button></form>';
}
function emptyDetailHTML(card,source){
 return '<div class="report-nature-detail-frame">'+
   tableHTML({...source.top20Summary,hideTitle:true,columnWidths:[25,13,8.5,9,13,8.5,9,14],
    summaryHTML:natureCardHTML(card)+detailSummaryHTML(source.note.split('\n')[1])})+'</div>';
}
function sectionBody(s,m,continuations){
 const tables=s.tables,charts=s.charts;
 let focusDetail='';
 if(focusSectionIds.includes(s.id)){
  const lists=tables.filter(t=>t.focusRanking);
  const c=m.criteria;
  const conditions={
   'compliance-checks':{'黑名单':'黑名单＝是','失信被执行人':'失信被执行人＝是','行政处罚数量':'行政处罚数量 > 0'},
   registry:{'经营天数':'经营天数 '+c.daysMin+'–'+c.daysMax+' 天（含边界）','社保人数':'参保人数 ≤ '+c.insuredMax+' 人',
    [capitalHeader]:'注册资本 '+c.capitalMinWan+'–'+c.capitalMaxWan+' 万元（含边界）'},
   follow:{'收支重合':'交易额 ≥ '+currency.format(c.overlapAmount)+'；重合比例 ≥ '+c.overlapPercent+'%',
    '未识别客商关系':'交易额 ≥ '+currency.format(c.unknownAmount)}
  }[s.id]||{};
  const detailPages=lists.map((list,i)=>{
   const subject=s.title.replace(/^2\.3\.\d+\s+/,'').replace(followTitleNote,'');
   const title=subject+'（符合上述筛选条件的前20大交易对手方）';
   return '<div id="report-'+s.id+'-detail'+(i?'-'+(i+1):'')+'">'+
    tableHTML({...list,name:title,sectionRanks:true,personalRanks:s.id==='people',uniformRankRows:s.id==='registry'||s.id==='follow',filterHeaders:list.headers.map(h=>conditions[h]||'')})+'</div>';
  });
  if(s.id==='compliance-checks')focusDetail=detailPages[0];
  else continuations.push(...detailPages);
 }
 if(s.id==='cover')return coverHTML(s);
 if(s.id==='scope'){
  const n=Object.fromEntries(tables[0].rows);
  const scopeLine=(kind,content)=>'<p class="report-scope-'+kind+'">'+content+'</p>';
  const metric=(label,value,alert=false)=>scopeLine('label',esc(label))+scopeLine('value',alert?'<strong class="report-scope-red">'+esc(value)+'</strong>':esc(value));
  const appendixLink='详见'+missingAppendixTitle;
  const company=metric('已上传被审计公司家数',integer(n['主档被审计单位'])+' 家')+
   metric('已上传资金流水被审计公司',integer(n['本期有流水的被审计单位'])+' 家')+
   scopeLine('detail','被审计单位资金流水缺失 <strong class="report-scope-red">'+integer(n['本期无流水的被审计单位'])+' 家</strong>')+
   scopeLine('detail','* 在被审计单位主档中存在企业记录，但未上传资金流水。')+
   scopeLine('reference',appendixLink);
  const bank=metric('已上传账号个数',integer(n['已上传账号个数'])+' 个')+
   scopeLine('reference','详见本报告 1.1.1')+
   metric('缺失银行账号个数',integer(n['缺失银行账号（去重）'])+' 个',true)+
   scopeLine('detail',integer(n['流水中识别的缺失同名账户'])+' 个流水中识别的缺失同名账户')+
   scopeLine('detail',integer(n['银行账号清单'])+' 个银行账号清单')+
   scopeLine('detail',integer(n['科目余额表'])+' 个科目余额表')+
   scopeLine('reference',appendixLink);
  return sideBySide([company,bank],'report-scope-panes report-scope-v2 report-stat-rule');
 }
 if(s.id==='features'){
  const references=['1.2.1.1','1.3.1','1.3.2'];
  const breakdown=(c,i)=>stackedHTML({...c,name:c.name+'（'+references[i]+'）'},undefined,{highlightTitle:true,showEmptyNote:false})+tableHTML({
   name:'单笔交易金额分布',hideTitle:true,headers:['单笔交易',...totalHeaders],rows:c.amountBands
  });
  const externalTop20=s.externalTop20;
  continuations.push(
   '<section class="report-section" id="report-large-external"><h4 class="report-subhead report-focus-heading" data-report-toc-heading>'+headingTitleHTML(largeExternalDetailTitle)+'</h4>'+
    detailSummaryHTML(s.largeExternalSummary)+detailSummaryHTML(externalTop20.note)+tableHTML(externalTop20.table)+'</section>',
   '<section class="report-section" id="report-blank-memo"><h3>'+headingTitleHTML(blankMemoTitle)+'</h3>'+
    emptyDetailHTML(s.cards[1],tables.at(-1))+'</section>'
  );
  return subhead('1.2.1 大额单笔交易分析')+
   '<div class="report-nature-analysis">'+natureCardHTML(s.cards[0])+
   sideBySide(charts.map(breakdown),'report-three report-nature-charts')+'</div>'+extra('流水性质汇总数据',tableHTML({...tables[0]}));
 }

 if(s.id==='concentration'){
  const features=(m.allSections||m.sections).find(section=>section.id==='features');
  continuations.push(
   '<section class="report-section" id="report-blank-party"><h3>'+headingTitleHTML(blankPartyTitle)+'</h3>'+
    emptyDetailHTML(features.cards[2],features.tables.at(-2))+
    '<p class="report-section-hint">说明：交易类型来自项目组上传的银行资金流水原始记录。</p></section>',
   '<section class="report-section report-concentration-third-party" id="report-third-party-concentration"><h3>'+headingTitleHTML(thirdPartyConcentrationTitle)+'</h3>'+
    trendHTML(s.trend)+concentrationHTML(tables[2],{outline:true})+'</section>'
  );
  return '<div class="report-concentration-overview">'+tableHTML({...s.flowOverview,hideTitle:true,amountMatrix:true})+'</div>'+
   '<div id="report-large-entity"><h3 data-report-toc-heading>'+internalEntitySummaryTitle+'</h3>'+
   tableHTML({...features.internalEntitySummary,hideTitle:true,grouped:true,groupedLabelColumns:3,totalColumns:2,columnWidths:[5,18,18,11,8,11,8,12,9]})+'</div>';
 }
 if(s.id==='counterparties'){
  const layouts=tables.slice(1).map((t,i)=>{
   const direction=i?'流出':'流入';
   const summary=s.categorySummaries[i];
   const plot=stackedHTML({...charts[0],name:direction+'金额分布'},i);
   return {
    overview:sideBySide([plot,tableHTML(summary)],'report-counterparty-summary'),
    ranking:'<div class="report-counterparty-ranking">'+tableHTML({...t,counterpartyRanks:true,uniformRankRows:true,rightAlignCount:true})+'</div>'
   };
  });
  const [inflow,outflow]=layouts;
  continuations.push(inflow.ranking,outflow.overview,outflow.ranking);
  return inflow.overview;
 }

 if(s.id==='related'){
  const [summary,distribution,details]=tables;
  const r=summary.rows[0];
  const stats=s.relationStats;
  const amountLine=(direction,i)=>'<p class="report-scope-detail">流'+direction+'总额/交易笔数/占总流'+direction+
   '比例：<strong>'+currency.format(r[i])+'百万/'+integer(r[i+1])+'笔/'+display(r[i+2],'占比')+'</strong></p>';
  const overview='<div class="report-scope-v2 report-known-related-summary">'+
   '<p class="report-scope-label">已上传关联方主档中关联方个数</p>'+
   '<p class="report-scope-value">'+integer(stats.masterNames)+'个</p>'+
   '<p class="report-scope-reference">详见本报告2.2.2</p>'+amountLine('入',2)+amountLine('出',5)+'</div>';
  return subhead('2.2.1 已知关联方资金交易汇总')+
   sideBySide([overview,tableHTML({...distribution,columnWidths:[26,10,15,10,9,12,9,9]})],'report-related-summary')+
   '<div class="report-related-ranking">'+tableHTML({...details,name:'2.2.2 已知关联方交易清单'})+'</div>';
 }
 if(s.id==='compliance-checks'){
  const [summary,details]=tables;
  const visibleRows=summary.rows.filter(([label])=>label!=='诉讼对手方及案件数');
  return sideBySide(complianceCardsHTML(m,s,true),'report-three report-stat-rule report-compliance-summary')+
   extra('合规汇总',tableHTML({...summary,headers:summary.headers.slice(0,4),rows:visibleRows.map(row=>row.slice(0,4))}))+
   extra('黑名单命中明细',tableHTML(details))+focusDetail;
 }
 if(s.id==='registry'){
  const [days,insured,capital,...more]=charts;
  const distributions=[[days,'经营时间','days'],[insured,'社保人数','insured'],[capital,'注册资本','capital']].map(([chart,registryDimension,id])=>
   chartAndTable(chart,tables,m.criteria,{showTableCaption:false,showBoundaryNote:false,registryDimension,chartTitle:registryDimension+'分析',captionClass:'report-focus-card-title',summaryTarget:'report-registry-'+id}));
  return sideBySide(distributions,'report-three report-stat-rule report-compliance-distributions')+
   extra('其他工商区间',sideBySide(more.map(c=>chartAndTable(c,tables))))+
   extra('本期工商匹配明细',tableHTML(tables.at(-2)));
 }
 if(s.id==='people')return tableHTML({...tables[0],hideTitle:true,rightAlignCount:true})+
  extra('个人交易明细',tableHTML(tables[1]));
 if(s.id==='follow')return sideBySide(charts.map((c,i)=>{
  const r=tables[0].rows[i],group=i?'unknown':'overlap';
  const scopeNote=i?'与不在客户和供应商清单中的对手方的往来':'对同一交易对方的往来同时存在收款、付款';
  const distribution=chartAndTable(c,tables,undefined,{chartTitle:r[0],showTableCaption:false,captionClass:'report-focus-card-title',summaryTarget:'report-follow-'+group,
   columnWidths:i?[22,12,14,8,11,14,8,11]:undefined});
  return (i?'<div class="report-unknown-bands">'+distribution+'</div>':distribution)+
   '<p class="report-note">'+scopeNote+'(已剔除集团合并单位内的交易，同时剔除交易对手方为空的数据)</p>'+
   criteriaForm(group,m.criteria)+'<div class="report-registry-screen"><h4>系统设定筛选条件</h4>'+
   followConditionHTML(group,m.criteria,m.originalCurrency)+screenResultHTML(r)+'</div>'+
   '<p class="report-follow-highlight">'+esc(r[9])+'</p>'+extra(tables[i+1].name,tableHTML(tables[i+1]));
 }));

 return tables.map(tableHTML).join('');
}
const chapterTitles={scope:'1 被审计单位资金流水数据总览（相关信息依据工作簿资金流水数据信息汇总）',counterparties:'2 被审计单位资金流水按交易对手方分析总览（以下数据分析已剔除被审计单位合并范围内各单位之间的交易往来，同时剔除交易对手方为空的数据）',focus:'2.3 交易对手方重点事项分析（'+focusScopeNote+'；相关信息依据天眼查信息汇总，各项交易金额前20大见对应小节，详细清单见<资金流水核查和工商信息汇总明细附件.xlsx>）'};
const focusSectionIds=['compliance-checks','registry','people','follow'];
function chapterFor(s,m){
 return chapterTitles[s.id]||(s.id===m.sections.find(section=>focusSectionIds.includes(section.id))?.id?chapterTitles.focus:undefined);
}
function headingTitleHTML(title,body=true,mainChapter=false){
 const split=title.indexOf('（');
 const reduceNote=body&&split!==-1&&title.endsWith('）');
 const main=esc(reduceNote?title.slice(0,split):title);
 const highlighted=title.startsWith('2.3 ')?main.replace('重点','<span class="report-title-emphasis">重点</span>'):main;
 return highlighted+(reduceNote?'<span class="'+(mainChapter?'report-chapter-note':'report-subhead-note')+'">'+esc(title.slice(split))+'</span>':'');
}
const merchantListHint='如项目组未在审计罗盘系统中上传完整的客户清单和供应商清单，则本报告下述统计结果可能会受影响。';
const sectionHints={
 counterparties:merchantListHint,
 follow:merchantListHint,
 related:'如项目组未在审计罗盘系统中上传完整的关联方清单，则本报告下述统计结果可能会受影响。',
 registry:'如项目组未在审计罗盘系统中获取全部对手方的工商信息，则本报告下述统计结果可能会受影响。',
 people:'如项目组未在审计罗盘系统中上传完整的员工清单和关联方董监高清单，则本报告下述统计结果可能会受影响。'
};
function reportSection(s,m,continuations){
 const tag=s.id==='cover'?'h2':'h3';
 const personScope=s.id==='people'?'<span class="report-person-scope">（对手方名称小于等于四个字）</span>':'';
 const chapter=chapterFor(s,m);
 const hint=sectionHints[s.id]?'<p class="report-section-hint">提示：'+esc(sectionHints[s.id])+'</p>':'';
 return (chapter?'<h2 class="report-chapter">'+headingTitleHTML(chapter,true,true)+'</h2>':'')+'<section class="report-section" id="report-'+s.id+'"'+(s.id==='people'?' data-summary-target':'')+'>'+(s.id==='cover'?'<div class="report-masthead"><span>毕马威审计罗盘</span></div>':'')+'<'+tag+'>'+headingTitleHTML(s.title)+personScope+'</'+tag+'>'+hint+sectionBody(s,m,continuations)+'</section>';
}
function amountLabels(text,code){
 const converted=text.replaceAll('百万元','百万');
 return code?converted.replaceAll('等值人民币','原币 '+code).replace(/金额（元）/g,'金额（'+code+'）'):converted;
}

function reportHeader(header){
 let h=amountLabels(header);
 if(/笔数$/.test(h))h+='（笔）';
 if(/占比|比例|占第三方/.test(h)&&!h.includes('%'))h+='（%）';
 return h;
}
function exportReportTable(t,code){
 return {headers:t.headers.map(h=>amountLabels(reportHeader(h),code)),rows:t.rows.map(row=>row.map((v,i)=>typeof v==='number'&&/占比|比例|占第三方/.test(t.headers[i])?v*100:typeof v==='string'?amountLabels(t.headers[i]?.includes('%')&&/区间|占比|比例|占第三方/.test(t.headers[i])?v.replace(/(\d)%/g,'$1'):v,code):v))};
}
function formatTables(tables,code){return Object.fromEntries(Object.entries(tables).map(([name,t])=>[name,exportReportTable(t,code)]));}

function tocDepth(title){return Math.min(3,(String(title).match(/^\d+(?:\.\d+)*/)?.[0]||'1').split('.').length);}
function tocHTML(m){
 const subsections={
  features:[[largeExternalDetailTitle,'large-external'],[blankMemoTitle,'blank-memo']],
  concentration:[[internalEntitySummaryTitle,'large-entity'],[blankPartyTitle,'blank-party'],[thirdPartyConcentrationTitle,'third-party-concentration']]
 };
 const item=(title,id)=>'<li class="toc-level-'+tocDepth(title)+'"><a href="#report-'+id+'">'+headingTitleHTML(title,false)+'</a></li>';
 return '<nav class="report-toc" aria-label="报告目录"><h2>目录</h2><ol>'+m.sections.filter(s=>!['cover','background'].includes(s.id)).map(s=>(chapterFor(s,m)?item(chapterFor(s,m),s.id):'')+item(s.title,s.id)+(s.id==='scope'?item(accountSectionTitle,'accounts'):'')+(subsections[s.id]||[]).map(([title,id])=>item(title,id)).join('')).join('')+(m.sections.some(s=>s.id==='scope')?item(missingAppendixTitle,'scope-appendix'):'')+'</ol></nav>';
}
function selectSections(model,ids){
 const allSections=model.allSections||model.sections;
 const available=allSections.filter(s=>s.id!=='background');
 const selected=Array.isArray(ids)
  ?[...new Set(ids.flatMap(id=>id==='focus'?focusSectionIds:id==='compliance'?focusSectionIds.slice(0,2):[id]))]
  :available.map(s=>s.id).concat('toc');
 return {...model,allSections,selectedSectionIds:selected,sections:available.filter(s=>selected.includes(s.id))};
}
function sectionPicker(m){
 const all=(m.allSections||m.sections).filter(s=>s.id!=='background');
 const selected=m.selectedSectionIds||all.map(s=>s.id).concat('toc');
 const choices=[...all.slice(0,1),{id:'toc',title:'报告目录'},...all.slice(1)];
 return '<fieldset class="report-section-picker"><legend>选择导出章节</legend><div class="actions"><button type="button" id="reportSectionsAll">全选</button><button type="button" id="reportSectionsClear">清空选择</button><span>已选 '+selected.filter(id=>choices.some(s=>s.id===id)).length+' / '+choices.length+' 项</span></div><div class="report-section-options">'+choices.map(s=>'<label><input type="checkbox" data-report-section="'+esc(s.id)+'"'+(selected.includes(s.id)?' checked':'')+'> '+esc(s.id==='cover'?'报告封面':s.title)+'</label>').join('')+'</div><p class="muted">所选章节同步显示在下方预览，并用于 Word、打印及本期核验 Excel；目录仅列出所选章节，章节编号保持原报告编号。</p></fieldset>';
}
const executiveStrong=(text,flag)=>'<strong'+(flag?' class="report-executive-flag"':'')+'>'+esc(text)+'</strong>';
function executiveCardHTML(m,{label,target,section,number,metrics,condition,filter,unit='家',highlight='',inSection=false}){
  const [count,inflow,inCount,outflow,outCount,amount,,inParties,outParties]=metrics;
  const origin=section==='compliance-checks'?'':!filter||defaultCriteriaFor(filter,m.criteria)?'系统默认':'项目组自定义';
  const subtitle=condition?'<span class="report-executive-condition"> '+esc(condition)+
   (origin?' <span class="report-executive-origin">（'+origin+'）</span>':'')+'</span>':'';
  const link=!inSection&&m.sections.some(s=>s.id===section)?
   '<a class="report-executive-link" href="#report-'+target+'">查看 '+number+' 节 →</a>':'';
  const available=typeof count==='number';
  const money=value=>available?currency.format(value)+' 百万':'';
  const flow=(direction,value,n,parties,kind)=>'<p class="report-executive-flow report-executive-'+kind+'">'+direction+' '+
   executiveStrong(available?integer(parties)+' '+unit+' / '+money(value)+' / '+integer(n)+' 笔':'',available&&(value||n)&&!(inSection&&kind==='out'))+'</p>';
  return '<article class="report-executive-card">'+
   '<p class="report-executive-label"'+(inSection?' id="report-'+target+'" data-summary-target':'')+'><span>'+esc(label)+'</span>'+subtitle+'</p>'+
   '<p class="report-executive-metrics"><strong class="report-executive-value'+(count?' report-executive-hit':'')+'">'+
   (available?integer(count)+' '+unit:'')+'</strong>　交易总额 '+executiveStrong(money(amount),available&&amount)+'</p>'+
   flow('流入',inflow,inCount,inParties,'in')+flow('流出',outflow,outCount,outParties,'out')+
   highlight+link+'</article>';
}
function executiveHighlight(item,{basis='交易总额最高',ratio=false,flows=false}={}){
  const measure=item?(ratio?(item.measure*100).toFixed(2)+'%':currency.format(item.measure)+' 百万'):'0 百万';
  return '<div class="report-executive-result"><p class="report-executive-highlight">'+(item?basis:'交易总额最高')+' '+executiveStrong(measure,!!item)+'</p>'+
   '<p class="report-executive-representative">'+esc(item?.name||'-')+'</p>'+
   (item&&flows?'<p class="report-executive-highlight">流入 '+currency.format(item.inflow)+' 百万　流出 '+currency.format(item.outflow)+' 百万</p>':'')+'</div>';
}
function complianceCardsHTML(m,compliance,inSection=false){
 return [
  ['黑名单','blacklist','曾配合第三方财务舞弊并受到行政处罚的交易对手方'],
  ['失信被执行人','dishonest','工商信息中存在失信被执行人记录的交易对手方'],
  ['行政处罚','penalties','工商信息中存在行政处罚记录的交易对手方']
 ].map(([label,target,condition])=>{
  const known=typeof compliance.tables[0].rows.find(row=>row[0]===label)?.[1]==='number';
  const winner=compliance.overviewHighlights[label];
  return executiveCardHTML(m,{label,target,section:'compliance-checks',number:'2.3.1',metrics:known?compliance.results[label]:[null],condition,
   inSection,highlight:inSection&&!winner?'':executiveHighlight(winner)});
 });
}
function executiveSummaryHTML(m){
 const all=m.allSections||m.sections;
 const compliance=all.find(s=>s.id==='compliance-checks');
 const registry=all.find(s=>s.id==='registry');
 const people=all.find(s=>s.id==='people');
 const follow=all.find(s=>s.id==='follow');
 const followRows=follow.tables[0].rows;
 const {daysMin,daysMax,insuredMax,capitalMinWan,capitalMaxWan}=m.criteria;
 const cardRow=cards=>sideBySide(cards,'report-three report-executive-row');
 const complianceCards=complianceCardsHTML(m,compliance);
 const registryCards=[
  ['经营时间','days','registryDays',(daysMin===0?'经营天数 ≤ '+daysMax+' 天':'经营天数 '+daysMin+'–'+daysMax+' 天')],
  ['社保人数','insured','registryInsured','参保人数 ≤ '+insuredMax+' 人'],
  ['注册资本','capital','registryCapital','注册资本 '+capitalMinWan+'–'+capitalMaxWan+' 万元']
 ].map(([label,id,filter,condition])=>executiveCardHTML(m,{label,target:'registry-'+id,section:'registry',number:'2.3.2',
  metrics:registry.overviewMetrics[id],condition,filter,highlight:executiveHighlight(registry.overviewHighlights[id])}));
 const {overlapAmount,overlapPercent,unknownAmount}=m.criteria;
 const currencyUnit=m.originalCurrency?' '+m.originalCurrency:' 元';
 const followCards=[
  executiveCardHTML(m,{label:followRows[0][0],target:'follow-overlap',section:'follow',number:'2.3.4',metrics:follow.overviewMetrics[0],filter:'overlap',
   condition:'重合比例 ≥ '+overlapPercent+'%，交易总额 ≥ '+currency.format(overlapAmount)+currencyUnit,
   highlight:executiveHighlight(follow.overviewHighlights[0],{basis:'收支重合比例最高',ratio:true,flows:true})}),
  executiveCardHTML(m,{label:followRows[1][0],target:'follow-unknown',section:'follow',number:'2.3.4',metrics:follow.overviewMetrics[1],filter:'unknown',
   condition:'交易总额 ≥ '+currency.format(unknownAmount)+currencyUnit,
   highlight:executiveHighlight(follow.overviewHighlights[1],{flows:true})})
 ];
 return '<section id="report-executive-summary"><h2>重点分析事项</h2>'+
  '<p class="report-executive-intro">汇总本期各项分析的对手方数量和交易金额。同一对手方可出现在多项分析中。</p>'+
  cardRow(complianceCards)+cardRow(registryCards)+cardRow([
   executiveCardHTML(m,{label:'交易对手方为其他个人',target:'people',section:'people',number:'2.3.3',
    metrics:people.overview,condition:'对手方类型为个人，职位及关联关系均非董监高',unit:'人',highlight:executiveHighlight(people.overviewHighlight)}),
   ...followCards
  ])+'</section>';
}
function reportPages(m){
 const scope=(m.allSections||m.sections).find(s=>s.id==='scope');
 const accountSummary='<h4 class="report-subhead" id="report-accounts">'+accountSectionTitle+'</h4>'+
  sideBySide(scope.tables.slice(3).map(t=>tableHTML({...t,name:t.name.includes('期末余额')?'按账户余额分析':'按账户交易总额分析'})));
 const pieces=m.sections.filter(s=>s.id!=='background').flatMap(s=>{
  const continuations=[];
  const content=reportSection(s,m,continuations);
  if(s.id==='cover')return [content];
  return [s.id==='scope'?content+accountSummary:content,...continuations];
 });
 if(m.sections.some(s=>s.id==='scope')){
  const companyRows=scope.tables[1].rows.map(([company])=>[company,'','被审计单位主档']);
  const accountRows=scope.tables[2].rows.map(row=>row.slice(0,3));
  const rows=[...companyRows,...accountRows].map((row,i)=>[i+1,...row,'']);
  const appendix=tableHTML({
   hideTitle:true,headers:['序号','对手方名称（被审计单位）','缺失银行账号','来源','说明'],
   columnWidths:[4,20,20,36,20],rows
  });
  pieces.push('<section class="report-section" id="report-scope-appendix"><h3>'+missingAppendixTitle+'</h3>'+appendix+'</section>');
 }
 const hasCover=m.sections.some(s=>s.id==='cover');
 if(hasCover)pieces.splice(1,0,executiveSummaryHTML(m));
 if(!m.selectedSectionIds||m.selectedSectionIds.includes('toc'))pieces.splice(hasCover?2:0,0,tocHTML(m));
 const front=pieces.map(content=>content.includes('id="report-cover"')||content.includes('id="report-executive-summary"')||content.includes('class="report-toc"'));
 let bodyPage=0;const bodyNumbers=pieces.map((_,i)=>front[i]?null:++bodyPage);
 const tocPages=new Map();
 pieces.forEach((content,i)=>{for(const match of content.matchAll(/<(?:h2|h3|h4)[^>]*>([\s\S]*?)<\/(?:h2|h3|h4)>/g)){const title=match[1].replace(/<span class="report-person-scope">[^<]*<\/span>/g,'').replace(/<[^>]+>/g,'');if(!tocPages.has(title))tocPages.set(title,bodyNumbers[i]);}});
 for(let i=0;i<pieces.length;i++)if(pieces[i].includes('class="report-toc"'))pieces[i]=pieces[i].replace(/(<li[^>]*><a[^>]*>)([\s\S]*?)(<\/a>)(<\/li>)/g,(_,open,title,close,end)=>open+title+close+'<span class="report-toc-dots"></span><span class="report-toc-page">'+(tocPages.get(title.replace(/<[^>]+>/g,''))||'')+'</span>'+end);
 return pieces.map((content,i)=>'<div class="report-sheet" data-report-front="'+front[i]+'"'+(bodyNumbers[i]===1?' data-report-body-first="true"':'')+'>'+'<div class="report-sheet-header"><span>毕马威审计罗盘</span><span>综合分析报告（年审适用）</span></div>'+
  '<div class="report-sheet-content" data-report-front="'+front[i]+'">'+(m.mixedFx&&(!front[i]||i===0&&hasCover)?'<p class="report-boundary-note">金额为人民币与缺失汇率时未折算原币的混合口径；详见逐笔汇率换算明细。</p>':'')+content+'</div><footer class="report-sheet-footer"><span>审计项目资料</span><span>财务报表期间：'+esc(rangeLabel(m.from,m.to))+'</span><span>'+(front[i]?'':'第 '+bodyNumbers[i]+' 页')+'</span></footer></div>').join('');
}
function render(m,{allRows=false,forExport=false}={}){
 renderAllRows=allRows;renderForExport=forExport;
 reportPagerTables=[];reportInteractiveTables=[];
 const full=(m.minimum||m.from)+'|'+(m.maximum||m.to);
 const first=Number((m.minimum||m.from).slice(0,4)),last=Number((m.maximum||m.to).slice(0,4));
 const presets=[['全部流水期间',full]];
 for(let y=first;y<=last+1;y++){
  const {from:start,to:end}=fiscalPeriod(y,m.cut);
  if(end>=(m.minimum||m.from)&&start<=(m.maximum||m.to))presets.push([y+' 财年 · '+start+' ～ '+end,start+'|'+end,y]);
 }
 const current=m.from+'|'+m.to;
 const output='<section class="panel report-controls"><div class="panel-heading"><h3>选择分析与导出期间</h3><div class="actions"><button id="reportPrint"'+(m.sections.length?'':' disabled')+'>打印横版报告</button><button id="reportWordPreview"'+(m.sections.length?'':' disabled')+'>预览 Word</button><button id="reportWord"'+(m.sections.length?'':' disabled')+'>下载 Word 报告</button><button class="primary" id="reportExport"'+(m.sections.length?'':' disabled')+'>下载本期核验 Excel</button></div></div><div class="report-inputs"><label>金额口径<select id="reportCurrency"><option value="">'+(m.rates.importedRmb?'使用流水文件的等值人民币（CNY）':'折算人民币（CNY）')+'</option>'+m.currencies.map(code=>'<option value="'+code+'"'+(code===m.originalCurrency?' selected':'')+'>原币 · '+code+'</option>').join('')+'</select></label><label>财年截止日<select id="reportCut">'+['03-31','06-30','09-30','12-31'].map(c=>'<option'+(c===m.cut?' selected':'')+'>'+c+'</option>').join('')+'</select></label><label>期间快捷选择<select id="reportPreset"><option value="">自定义日期</option>'+presets.map(([label,value,year])=>'<option value="'+esc(value)+'"'+(year?' data-year="'+year+'"':'')+(value===current?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label><label>开始日期<input id="reportFrom" type="date" value="'+esc(m.from)+'"></label><label>结束日期<input id="reportTo" type="date" value="'+esc(m.to)+'"></label><button id="reportApply">应用区间</button></div><p class="muted">Word 目录需在打开后更新域，页码按正文重新计算，封面、重点分析事项和目录不编号。日期包含首尾两天。财年按结束年份命名；导出使用已应用的期间，含核验表及本期流水。上传整套数据请使用「测试数据生成 → 导出测试数据」。</p>'+ '<details class="report-macro-tools"><summary>目录更新宏设置（首次配置后，允许宏时打开报告自动弹窗）</summary><p>先下载配置包，在 Word 中保存宏模板，再导入此处。导入后下载的报告为 .docm；未导入时仍为 .docx。宏受 Word 安全设置控制。</p><div class="actions"><button id="reportMacroKit">下载宏代码与设置说明</button><button id="reportMacroTemplate">导入宏模板（.docm / .dotm）</button><span>'+ (g.AuditWord?.hasMacroTemplate()?'本次会话已加载宏模板':'尚未加载宏模板')+'</span></div></details>'+sectionPicker(m)+'<nav class="report-index" aria-label="报告章节">'+m.sections.filter(s=>s.id!=='background').map(s=>'<a href="#report-'+s.id+'">'+esc(s.title.startsWith('综合')?'封面':s.title.split(' ').slice(0,2).join(' '))+'</a>').join('')+'</nav></section>'+
 '<article class="report-document report-v2-document" aria-label="综合分析报告预览">'+(m.mixedFx?'<p class="report-boundary-note"><strong>金额口径：本报告包含缺少当日汇率、按原币数值计入的交易，属于人民币与未折算原币的混合口径。请结合逐笔汇率换算明细核验。</strong></p>':'')+(m.sections.length?amountLabels(reportPages(m),m.originalCurrency):'<p class="empty">请至少勾选一个报告章节，预览和导出将按所选内容生成。</p>')+'</article>';
 renderAllRows=false;renderForExport=false;
 return output;
}
const auditSources={
 cover:['企业账号范围明细、缺失公司、附录1','按报告期间核对各主档状态与记录数。'],
 background:['被审计单位主档','核对合并范围、公司职能与主档来源。'],
 scope:['企业账号范围明细、按账户余额分析明细、按账户交易额分析明细','按本方名称＋账号或排名区间核对，再按余额取数流水号回查。'],
 features:['本期流水归类明细、相关交易明细','按源Excel行或流水号回查大额、摘要及对手方空白标记。'],
 concentration:['集中度排名明细、本期流水归类明细','按方向、客商分类、关联性质和排名区间汇总明细；内部交易用本方＋对手方核对。'],
 counterparties:['流入第三方全量排名明细、流出第三方全量排名明细、本期流水归类明细','按对手方名称核对排名和占比分母。分类汇总中的客商一体会交叉纳入客户和供应商。'],
 related:['关联组合明细、本期流水归类明细','按本方＋对手方匹配关联关系；按名称汇总时注意同一笔多类型流水只计入总额一次。'],
 'compliance-checks':['合规指标核验明细、本期流水归类明细','按对手方名称核对黑名单、失信被执行人和行政处罚命中。'],
 registry:['工商指标分组及筛选明细、本期工商匹配明细','按对手方名称核对工商匹配、经营天数、社保人数、折合人民币注册资本及筛选命中。'],
 people:['个人交易明细、本期流水归类明细','人数按姓名去重；按逐笔个人分类核对金额及笔数。'],
 follow:['收支重合分档明细、未识别客商关系分档明细、本期流水归类明细','按对手方名称核对分档、筛选命中和金额，再回查本方组合。']
};
function workbook(m){
 const tables={},index=[];
 const selectedIds=new Set(m.sections.map(s=>s.id));
 const features=(m.allSections||m.sections).find(section=>section.id==='features');
 const register=(name,t,source,note)=>{
  tables[name]=exportReportTable(t,m.originalCurrency);
  index.push([name.slice(0,31),t.rows.length,source,note]);
 };
 for(const s of m.sections){
  const reportTables=s.id==='features'?s.tables.filter(t=>t!==s.internalEntitySummary&&t!==s.tables.at(-2)):
   s.id==='concentration'?s.tables.filter(t=>t.name!=='关联方资金流水集中度').concat(features.internalEntitySummary,features.tables.at(-2)):s.tables;
  const [source,note]=auditSources[s.id];
  for(const t of [...reportTables,...(s.categorySummaries||[])]){
   const evidence=t.name.includes('账户期末余额分析')?'按账户余额分析明细、余额不连续流水明细':
    t.name.includes('账户交易额分析')?'按账户交易额分析明细、本期流水明细':
    t.name==='本期流入流出汇总'?'1.3关联方对手方汇总、1.3关联方流水清单、本期流水归类明细':source;
   register(t.name,t,evidence,t.note||note);
   if(t.top20Summary)register(t.name+'分组汇总',t.top20Summary,t.name,'按单笔金额取前20大后分组，分别列出前20小计和非前20合计。');
  }
  if(s.id==='features')register('合并范围外大额前20分组',features.externalTop20.table,'1.2.1.1 合并范围外大额','单笔排名后按机构关键词归类，并列示前20与剩余交易小计。');
  for(const c of s.charts){
   if(!tables[c.name])register(c.name,{headers:['类别','对手方数量','流入金额（百万元）','流入笔数','流入占比','流出金额（百万元）','流出笔数','流出占比'],rows:c.rows},source,note);
   if(c.amountBands)register(c.name+'金额分档',{headers:['单笔交易',...totalHeaders],rows:c.amountBands},
    c.name.startsWith('合并范围外')?'范围外取数及逐笔分档、范围外各区间占比计算':'本期流水归类明细',
    '筛选交易范围和单笔金额分组后，汇总金额及交易笔数。');
  }
 }
 for(const [name,t] of Object.entries(m.auditSheets||{})){
  if(!t.section||selectedIds.has(t.section)){
   const source=name==='1.3关联方对手方汇总'?'1.3关联方流水清单':name==='范围外各区间占比计算'?'范围外取数及逐笔分档':name==='本期流水归类明细'?'本期流水明细':'本期流水归类明细';
   register(name,t,source,t.note);
  }
 }
 for(const [name,t] of Object.entries(m.fxTables||{})){
  tables[name]=t;
  index.push([name.slice(0,31),t.rows.length,'汇率主档、流水号','按交易日期和币种回查所用汇率及换算结果。']);
 }
 tables['核验口径']={headers:['章节','口径'],rows:[...m.sections.map(s=>[s.title,amountLabels(s.note,m.originalCurrency)]),...m.sections.flatMap(s=>s.tables.filter(t=>t.note).map(t=>[t.name,amountLabels(t.note,m.originalCurrency)])),['分析期间',rangeLabel(m.from,m.to)],['金额口径',m.originalCurrency?'原币 '+m.originalCurrency:m.rates.importedRmb?'使用流水文件的等值人民币':m.mixedFx?'混合口径（缺失汇率时原币数值计入）':'折算人民币'],['测试汇率',m.fxLabel],['大额判断阈值（CNY）',currency.format(m.threshold)]]};
 tables['本期流水明细']=m.flow;
 index.push(['核验口径',tables['核验口径'].rows.length,'各章节','检查分析期间、汇率和大额阈值。']);
 index.push(['本期流水明细',m.flow.rows.length,'原始流水文件','按所选期间及币种列示流水字段和换算金额。']);
 return {'核验表目录':{headers:['工作表名称','记录行数','差异核对入口','取数或核对方法'],rows:index,columnWidths:[42,14,55,85],rowHeight:48},...tables};
}
g.AuditReportV2={theme,compute,render,workbook,selectSections,fiscalPeriod,mountPagers,parseCriteria,formatTables};
})(globalThis);
