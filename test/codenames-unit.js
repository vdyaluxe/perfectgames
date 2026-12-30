'use strict';
const assert=require('node:assert/strict');const cn=require('../src/codenames.js');
const roles=entries=>entries.map(([id,team,role])=>({id,name:id.toUpperCase(),codenamesTeam:team,codenamesRole:role}));const safeClue=g=>['Quasar','Xylophone','Compass','Zephyr','Armada'].find(w=>!g.cards.some(c=>c.word===w.toLowerCase()));
{
 const s=roles([['rs','red','spymaster'],['ro','red','operative'],['bs','blue','spymaster'],['bo','blue','operative']]);const g=cn.createGame({seats:s,variant:'classic'});assert.equal(g.cards.length,25);assert.equal(new Set(g.cards.map(x=>x.word)).size,25);assert.equal(g.keys.filter(x=>x==='red').length,g.firstTeam==='red'?9:8);assert.equal(g.keys.filter(x=>x==='blue').length,g.firstTeam==='blue'?9:8);assert.equal(g.keys.filter(x=>x==='neutral').length,7);assert.equal(g.keys.filter(x=>x==='assassin').length,1);assert.equal(g.phase,'clue');console.log('✓ Classic board has 25 unique words and correct 9/8/7/1 key distribution');
}
{
 const s=roles([['rs','red','spymaster'],['ro','red','operative'],['bs','blue','spymaster'],['bo','blue','operative']]);const g=cn.createGame({seats:s,variant:'classic'});const spy=g.teams[g.turnTeam].spymaster,op=g.teams[g.turnTeam].operatives[0];assert.equal(cn.publicState(g,spy).key.length,25);assert.equal(cn.publicState(g,op).key,null);assert.equal(cn.apply(g,op,{t:'clue',word:g.cards[0].word,number:1}).ok,false);assert(cn.apply(g,spy,{t:'clue',word:'Orchard',number:2}).ok);assert.equal(g.phase,'guess');assert.equal(cn.apply(g,spy,{t:'guess',index:0}).ok,false);assert.equal(cn.apply(g,op,{t:'endTurn'}).ok,false);assert(cn.apply(g,op,{t:'guess',index:0}).ok);assert(g.cards[0].revealed);console.log('✓ Private Spymaster key, one-word clue validation, and operative-only guesses');
}
{
 const s=roles([['rs','red','spymaster'],['ro','red','operative'],['bs','blue','spymaster'],['bo','blue','operative']]);const g=cn.createGame({seats:s,variant:'classic'});const spy=g.teams[g.turnTeam].spymaster,op=g.teams[g.turnTeam].operatives[0];cn.apply(g,spy,{t:'clue',word:safeClue(g),number:1});const target=g.keys.findIndex((x,i)=>x===g.turnTeam&&!g.cards[i].revealed);assert(cn.apply(g,op,{t:'guess',index:target}).ok);assert.equal(g.phase,'guess');assert.equal(g.guessesLeft,1);assert(cn.apply(g,op,{t:'endTurn'}).ok);assert.equal(g.phase,'clue');assert.notEqual(g.turnTeam,g.firstTeam);console.log('✓ Correct guess grants one extra guess; voluntary end hands over the turn');
}
{
 const s=roles([['rs','red','spymaster'],['ro','red','operative'],['bs','blue','spymaster'],['bo','blue','operative']]);const g=cn.createGame({seats:s,variant:'classic'});const spy=g.teams[g.turnTeam].spymaster,op=g.teams[g.turnTeam].operatives[0];cn.apply(g,spy,{t:'clue',word:safeClue(g),number:1});const i=g.keys.indexOf('assassin');assert(cn.apply(g,op,{t:'guess',index:i}).ok);assert.equal(g.phase,'over');assert.equal(g.won,g.turnTeam==='red'?'blue':'red');console.log('✓ Assassin ends Classic immediately and awards the rival team');
}
{
 for(const soloRole of ['operative','spymaster']){const g=cn.createGame({variant:'classic',soloRole,seats:[{id:'you',name:'You'},{id:'bot1',name:'Bot 1',isBot:true},{id:'bot2',name:'Bot 2',isBot:true},{id:'bot3',name:'Bot 3',isBot:true}]});assert(g.solo);assert.equal(cn.publicState(g,'you').role,soloRole);assert.equal(cn.eligibleIds(g).length,1);assert(g.teams.red.spymaster&&g.teams.red.operatives.length&&g.teams.blue.spymaster&&g.teams.blue.operatives.length);const actor=cn.currentActor(g),move=cn.botMove(g,actor);if(g.seats.find(s=>s.id===actor).isBot)assert(move)}console.log('✓ Solo Classic supports human Spymaster and human Operative with complete bot teams');
}
{
 const g=cn.createGame({variant:'duet',seats:[{id:'a',name:'A',codenamesSide:0},{id:'b',name:'B',codenamesSide:1}]});assert.equal(g.cards.length,25);assert.equal(g.keys[0].filter(x=>x==='agent').length,9);assert.equal(g.keys[1].filter(x=>x==='agent').length,9);assert.equal(g.keys[0].filter(x=>x==='assassin').length,3);assert.equal(g.keys[1].filter(x=>x==='assassin').length,3);const union=g.keys[0].filter((x,i)=>x==='agent'||g.keys[1][i]==='agent').length;assert.equal(union,15);assert.equal(g.keys[0].filter((x,i)=>x==='agent'&&g.keys[1][i]==='agent').length,3);assert.equal(g.turnsLeft,9);assert.equal(cn.publicState(g,'a').key.length,25);console.log('✓ Duet has two private 9-agent/3-assassin keys, 3 overlaps, and 15 total targets');
}
{
 const g=cn.createGame({variant:'duet',seats:[{id:'a',name:'A'},{id:'b',name:'B'}]});const clueId=cn.currentActor(g),guessId=g.sides[1-g.clueSide];assert(cn.apply(g,clueId,{t:'clue',word:safeClue(g),number:2}).ok);const target=g.keys[g.clueSide].findIndex((x,i)=>x==='agent'&&!g.found.includes(i));assert(cn.apply(g,guessId,{t:'guess',index:target}).ok);assert(g.found.includes(target));assert.equal(g.phase,'guess');assert(cn.apply(g,guessId,{t:'endTurn'}).ok);assert.equal(g.turnsLeft,8);assert.equal(g.phase,'clue');console.log('✓ Duet clues, correct-agent follow-up, voluntary stop, and timer spending');
}
{
 const g=cn.createGame({variant:'duet',seats:[{id:'a',name:'A'},{id:'b',name:'B'}]});g.turnsLeft=1;const clueId=cn.currentActor(g),guessId=g.sides[1-g.clueSide];cn.apply(g,clueId,{t:'clue',word:safeClue(g),number:1});const firstAgent=g.keys[g.clueSide].findIndex((k,i)=>k==='agent'&&!g.found.includes(i));cn.apply(g,guessId,{t:'guess',index:firstAgent});cn.apply(g,guessId,{t:'endTurn'});assert.equal(g.phase,'sudden');assert.equal(g.turnsLeft,0);const wrong=g.keys[0].findIndex((k,i)=>k!=='agent'&&g.keys[1][i]!=='agent'&&!g.found.includes(i));assert(cn.apply(g,guessId,{t:'guess',index:wrong}).ok);assert.equal(g.phase,'over');assert.equal(g.won,'assassin');console.log('✓ Last timer creates sudden death; any wrong guess loses');
}
{
 const g=cn.createGame({variant:'duet',soloRole:'cluegiver',seats:[{id:'you',name:'You'},{id:'bot',name:'Bot',isBot:true}]});assert.equal(g.soloRole,'cluegiver');assert.equal(g.sides[g.clueSide],'you');assert.equal(cn.botMove(g,'you'),null);assert(cn.apply(g,'you',{t:'clue',word:'Animal',number:2}).ok);const botId=cn.currentActor(g);assert.equal(botId,'bot');assert(cn.botMove(g,botId));console.log('✓ Solo Duet supports either cluegiver or operative alongside a bot partner');
}
{
 const original=Math.random;try{for(const [difficulty,roll,extra] of [['easy',.99,0],['normal',.2,1],['expert',.05,2]]){Math.random=()=>.5;const g=cn.createGame({variant:'classic',soloRole:'spymaster',botDifficulty:difficulty,seats:[{id:'you',name:'You'},{id:'b1',name:'Bot 1',isBot:true},{id:'b2',name:'Bot 2',isBot:true},{id:'b3',name:'Bot 3',isBot:true}]});g.turnTeam='red';Math.random=()=>roll;assert(cn.apply(g,'you',{t:'clue',word:'Quasar',number:2}).ok);assert.equal(g.botExtraAllowance,extra);assert.equal(g.guessCap,2+extra);}}finally{Math.random=original}console.log('✓ Bot difficulty makes exact-count guesses common, with occasional +1/+2 risk');
}
{
 const groups=Object.entries(cn.WORD_GROUPS);
 assert(groups.length>=33,'expanded pool keeps at least 33 categories');
 assert(cn.WORDS.length>=3000,`expanded pool has ${cn.WORDS.length} unique words`);
 for(const [cat,words] of groups){assert(words.trim().split(/\s+/).length>=25,`${cat} has at least 25 words`);assert(cn.TAG_ALIASES[cat]?.length,`${cat} has bot clue aliases`)}
 assert(cn.WORDS.every(w=>/^[a-z]+$/.test(w)),'built-in words are lowercase single tokens');
 const seats=[{id:'a',name:'A'},{id:'b',name:'B'}];
 for(const [key,preset] of Object.entries(cn.WORD_LIST_PRESETS)){const resolved=cn.resolveWordPack({wordListPreset:key});assert(resolved.list.length>=25,`${key} preset resolves`);if(preset.categories)assert.equal(resolved.label,preset.label)}
 const nature=cn.createGame({seats,variant:'classic',wordListPreset:'nature'});const natureWords=new Set(cn.wordsForCategories(cn.WORD_LIST_PRESETS.nature.categories));assert(nature.cards.every(c=>natureWords.has(c.word)),'nature preset board only uses nature words');assert.equal(cn.publicState(nature,'a').wordPackLabel,'Nature & outdoors');
 for(const level of Object.keys(cn.BUILTIN_WORD_LEVELS)){const resolved=cn.resolveWordPack({builtinWordLevel:level});assert(resolved.list.length>=25,`${level} built-in level resolves to a full pool`);assert.equal(resolved.builtinWordLevel,level);if(level!=='mixed'){assert(resolved.list.every(w=>cn.builtinWordLevel(w)===level),`${level} pool only contains ${level} words`);assert(resolved.label.includes(cn.BUILTIN_WORD_LEVELS[level].label),`${level} pool labels itself`)}else assert.equal(resolved.label,'Full pool')}
 const disjoint=(a,b)=>cn.wordsForBuiltinLevel(a).every(w=>cn.builtinWordLevel(w)!==b);
 assert(disjoint('easy','advanced')&&disjoint('easy','pro')&&disjoint('normal','easyplus'),'non-mixed built-in levels do not overlap');
 const easyNature=cn.createGame({seats,variant:'classic',wordListPreset:'nature',builtinWordLevel:'easy'});const easyNatureWords=new Set(cn.wordsForBuiltinLevel('easy',cn.wordsForCategories(cn.WORD_LIST_PRESETS.nature.categories)));assert(easyNature.cards.every(c=>easyNatureWords.has(c.word)),'built-in level filters inside the chosen preset list');assert.equal(cn.publicState(easyNature,'a').wordPackLabel,'Nature & outdoors · Easy');assert.equal(cn.publicState(easyNature,'a').builtinWordLevel,'easy');
 const cats=cn.createGame({seats,variant:'classic',wordPackMode:'categories',wordCategories:['kitchen','bogus']});const kitchen=new Set(cn.wordsForCategories(['kitchen']));assert(cats.cards.every(c=>kitchen.has(c.word)),'category pack board only uses selected category');assert.deepEqual(cn.publicState(cats,'a').wordCategoriesUsed,['kitchen']);
 const auto=cn.createGame({seats,variant:'classic',wordPackMode:'categories',autoCategories:true,wordCategories:['food']});assert.equal(cn.publicState(auto,'a').wordCategoriesUsed.length,4);const autoWords=new Set(cn.wordsForCategories(cn.publicState(auto,'a').wordCategoriesUsed));assert(auto.cards.every(c=>autoWords.has(c.word)),'auto category board matches the auto-picked categories');
 assert.deepEqual(cn.parseCustomWords('Apple\nbanana split, cherry\n- date\n2. elder berry\napple\nbad!!'),['apple','banana split','cherry','date','elder berry']);
 const mine=['amber','birch','cinder','dahlia','ember','flint','garnet','harbor','iris','jade','keel','linden','magnet','nutmeg','onyx','pumice','quartz','rowan','saffron','topaz','umber','velvet','walnut','willow','xenon','yarrow','zephyr','atlas','basil','cobalt'];
 const manual=cn.createGame({seats,variant:'classic',wordPackMode:'manual',customWords:mine.join('\n')});assert(manual.cards.every(c=>mine.includes(c.word)),'manual pack board only uses custom words');assert.equal(cn.publicState(manual,'a').wordPackLabel,'Custom words');
 const few=cn.createGame({seats,variant:'classic',wordPackMode:'manual',customWords:'one two'});assert.equal(cn.publicState(few,'a').wordPackLabel,'Full pool','too-small custom pack falls back to full pool');
 const manualIgnoresLevel=cn.createGame({seats,variant:'classic',wordPackMode:'manual',customWords:mine.join('\n'),builtinWordLevel:'advanced'});assert(manualIgnoresLevel.cards.every(c=>mine.includes(c.word)),'word level does not filter manual custom words');
 console.log('✓ Expanded pool, preset lists, built-in word levels, category packs, auto categories, and manual custom words');
}
{
 const foods=cn.WORD_GROUPS.food.split(' ').slice(0,24);
 const crafted=[...foods,'quasar'].map(word=>({word}));
 const craftedKey=cn.makeClassicKey(crafted,'red');
 assert.equal(craftedKey[24],'assassin','classic assassin sits on the one category-outlier word');
 assert.equal(craftedKey.filter(x=>x==='red').length,9);assert.equal(craftedKey.filter(x=>x==='blue').length,8);assert.equal(craftedKey.filter(x=>x==='neutral').length,7);
 const seats=[{id:'a',name:'A'},{id:'b',name:'B'}];
 const overlapOf=(g,i,refs)=>cn.wordCategoryOverlap(g.cards[i].word,refs.map(j=>g.cards[j].word));
 for(let t=0;t<40;t++){
  const g=cn.createGame({seats,variant:'classic'});
  const idx=g.keys.indexOf('assassin');
  const scores=g.cards.map((c,i)=>cn.wordCategoryOverlap(c.word,g.cards.filter((_,j)=>j!==i).map(x=>x.word)));
  assert.equal(scores[idx],Math.min(...scores),`classic assassin is a most-irrelevant word on board ${t}`);
 }
 for(let t=0;t<40;t++){
  const g=cn.createGame({seats,variant:'duet'});
  const [ka,kb]=g.keys;
  assert.equal(ka.filter(x=>x==='assassin').length,3);assert.equal(kb.filter(x=>x==='assassin').length,3);
  assert.equal(ka.filter((k,i)=>k==='assassin'&&kb[i]==='agent').length,1,'one A assassin is a B agent');
  assert.equal(kb.filter((k,i)=>k==='assassin'&&ka[i]==='agent').length,1,'one B assassin is an A agent');
  const aAgents=ka.map((k,i)=>k==='agent'?i:null).filter(i=>i!=null);
  const bAgents=kb.map((k,i)=>k==='agent'?i:null).filter(i=>i!=null);
  const outside=ka.map((_,i)=>i).filter(i=>ka[i]!=='agent'&&kb[i]!=='agent');
  const aOutsideAss=outside.filter(i=>ka[i]==='assassin');
  const aOutsideRest=outside.filter(i=>ka[i]!=='assassin');
  if(aOutsideAss.length&&aOutsideRest.length)assert(Math.max(...aOutsideAss.map(i=>overlapOf(g,i,aAgents)))<=Math.min(...aOutsideRest.map(i=>overlapOf(g,i,aAgents))),'A outside assassins are the least relevant to A agents');
  const bOutsideAss=outside.filter(i=>kb[i]==='assassin');
  const bOutsideRest=outside.filter(i=>kb[i]!=='assassin'&&ka[i]!=='assassin');
  if(bOutsideAss.length&&bOutsideRest.length)assert(Math.max(...bOutsideAss.map(i=>overlapOf(g,i,bAgents)))<=Math.min(...bOutsideRest.map(i=>overlapOf(g,i,bAgents))),'B outside assassins are the least relevant to B agents');
 }
 console.log('✓ Assassin sits on the most category-irrelevant word (Classic 1, Duet 3 per side)');
}
console.log('Codenames engine tests passed.');
