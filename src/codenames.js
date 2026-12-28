'use strict';

const WORD_GROUPS = {
  wildlife: 'ant bear bee bird butterfly camel cat chicken cow crane deer dog dolphin duck eagle elephant falcon fish fox frog goat gorilla hawk horse kangaroo lion lizard lobster monkey mouse owl panda parrot penguin pig rabbit rat raven rhino shark sheep snake spider squirrel tiger turtle whale wolf zebra bat dragon',
  food: 'apple avocado bacon banana bean bread broccoli burger cake candy carrot cereal cheese cherry chocolate cinnamon coconut corn cookie cream cucumber donut egg garlic grape honey lemon lettuce lime mango melon mushroom noodle olive onion orange peach peanut pear pepper pickle pie pineapple pizza plum potato pumpkin rice salad sandwich sausage soup spinach strawberry sugar taco tomato turkey waffle watermelon yogurt',
  drink: 'coffee juice milk tea water soda cocoa smoothie lemonade',
  plants: 'bamboo bark blossom branch cactus daisy fern flower forest garden grass ivy leaf moss oak palm petal pine rose seed shrub tulip vine wood',
  weather: 'blizzard breeze cloud cyclone fog frost hail lightning mist rain rainbow snow storm sunshine thunder tornado wind',
  space: 'asteroid astronaut comet galaxy moon orbit planet rocket satellite space star sun venus mars jupiter meteor eclipse',
  ocean: 'anchor beach boat coral current island lake ocean reef river sail ship submarine tide wave harbor',
  transport: 'airplane ambulance bicycle bus cab car carriage helicopter motorcycle scooter subway taxi train truck van wheel',
  home: 'attic balcony basement bathroom bed bedroom blanket cabinet carpet ceiling chair chimney closet couch curtain desk door drawer fence fireplace floor garage gate glass hammock kitchen lamp mirror oven pillow porch refrigerator room roof shelf shower sink sofa staircase table tile toilet window',
  tools: 'anvil axe blade bolt brick brush bucket chain hammer needle paint rope saw screw shovel shovel spade tape tool wrench',
  technology: 'android app battery cable camera chip computer cursor data drone email keyboard laptop magnet microphone monitor mouse phone printer robot screen software tablet telephone television web wifi',
  body: 'ankle arm back beard bone brain cheek chest chin ear elbow eye face finger foot hair hand head heart knee leg lip mouth muscle neck nose shoulder skin smile stomach tooth tongue wrist',
  clothing: 'apron belt boot button cap coat crown dress glove hat jacket jeans mitten pocket scarf shirt shoe skirt sock suit sweater tie uniform vest zipper',
  music: 'album band bass beat cello concert drum flute guitar harmony jazz melody microphone music piano record rhythm song speaker trumpet violin voice',
  sports: 'archery ball baseball basketball boxing coach court cricket cycling football golf hockey race soccer stadium swimming tennis trophy volleyball wrestling',
  geography: 'africa america asia atlantic bank canyon capital cave city continent country desert europe field hill jungle mountain nation park path road route valley village',
  money: 'bank bill business cash coin credit diamond dollar gold investment market money nickel penny pound price profit quarter silver stock treasure wallet',
  school: 'alphabet book campus chalk class classroom college dictionary exam grade lesson library notebook paper pen pencil professor question school student subject teacher test',
  time: 'afternoon calendar century dawn day decade evening midnight minute month morning night noon second spring summer sunrise sunset time today tomorrow week winter year yesterday',
  art: 'actor ballet canvas cartoon cinema comedy dance film frame gallery mask movie novel painting photograph picture play poem portrait stage story theater ticket',
  communication: 'address answer argument call chat clue code conversation message news password letter whisper word',
  fantasy: 'angel castle elf ghost giant king magic mermaid monster queen spell wizard witch',
  work: 'artist astronaut chef doctor farmer judge lawyer mechanic nurse pilot plumber police scientist singer soldier spy surgeon waiter',
  travel: 'airport passport luggage map hotel journey luggage suitcase ticket vacation voyage',
  emotion: 'anger brave calm fear joy love peace surprise trust worry dream hope',
  shapes: 'circle cross cube diamond line oval point square triangle',
  materials: 'brick bronze copper glass iron leather marble metal paper plastic steel stone wood wool',
  action: 'dance drive jump kick run swim walk climb catch throw hide chase',
  object: 'box card key lock package pin ring string toy umbrella watch',
};
const TAG_ALIASES = {
  wildlife: ['animal','creature','fauna','pet'], food: ['food','fruit','meal','dish','cuisine','snack'], drink: ['drink','beverage'], plants: ['plant','flower','tree','botany','garden'], weather: ['weather','climate','storm'], space: ['space','cosmos','planet','astronomy'], ocean: ['ocean','sea','water','sailing'], transport: ['vehicle','transport','travel','automobile'], home: ['home','house','room','furniture'], tools: ['tool','hardware','workshop'], technology: ['technology','computer','digital','device'], body: ['body','anatomy','health'], clothing: ['clothes','clothing','fashion','wear'], music: ['music','song','instrument','sound'], sports: ['sport','athletics','game','competition'], geography: ['geography','place','land','country','terrain'], money: ['money','finance','wealth','commerce','business'], school: ['school','education','study','learning'], time: ['time','calendar','season','clock'], art: ['art','performance','culture','entertainment'], communication: ['communication','language','talk','speech'], fantasy: ['fantasy','myth','magic','fairy'], work: ['profession','career','job','occupation'], travel: ['travel','journey','trip'], emotion: ['emotion','feeling','mood'], shapes: ['shape','geometry','form'], materials: ['material','substance','fabric'], action: ['action','movement','motion'], object: ['object','thing','item'],
};
const WORDS = [...new Set(Object.values(WORD_GROUPS).flatMap(s => s.split(' ')))];
const WORD_TAGS = Object.create(null);
for (const [tag, words] of Object.entries(WORD_GROUPS)) for (const word of words.split(' ')) (WORD_TAGS[word] ||= []).push(tag);
const norm = s => String(s || '').trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
const tagsFor = word => WORD_TAGS[norm(word)] || ['object'];
const categoryForClue = clue => Object.entries(TAG_ALIASES).find(([,aliases]) => aliases.includes(norm(clue)))?.[0] || WORD_TAGS[norm(clue)]?.[0] || null;
const shuffle = a => { for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} return a };
const sample = (a,n) => shuffle(a.slice()).slice(0,n);

function makeClassicKey(cards, firstTeam='red') {
  const roles = ['red','red','red','red','red','red','red','red','blue','blue','blue','blue','blue','blue','blue','blue','neutral','neutral','neutral','neutral','neutral','neutral','neutral','assassin'];
  if (firstTeam === 'red') roles.push('red'); else roles.splice(8,0,'blue');
  return shuffle(roles).slice(0,cards.length);
}
function makeDuetKeys(count=25) {
  const positions=shuffle(Array.from({length:count},(_,i)=>i));
  const shared=positions.slice(0,3), aOnly=positions.slice(3,9), bOnly=positions.slice(9,15), outside=positions.slice(15);
  const a=new Array(count).fill('bystander'),b=new Array(count).fill('bystander');
  [...shared,...aOnly].forEach(i=>a[i]='agent');[...shared,...bOnly].forEach(i=>b[i]='agent');
  // Each side has three assassins; a cross-side green/assassin intersection gives the classic Duet tension.
  const aAss=[bOnly[0],...sample(outside,2)],bAss=[aOnly[0],...sample(outside.filter(i=>!aAss.includes(i)),2)];
  aAss.forEach(i=>a[i]='assassin');bAss.forEach(i=>b[i]='assassin');
  return [a,b];
}
function seatTeam(s){const t=s.cnTeam||s.codenamesTeam||s.teamName||s.team||null;return t==='red'||t==='blue'?t:null}
function seatRole(s){return s.cnRole||s.codenamesRole||s.role||null}
function seatSide(s){return Number.isInteger(s.cnSide)?s.cnSide:Number.isInteger(s.codenamesSide)?s.codenamesSide:null}

function createGame({seats,variant='classic',soloRole='operative',solo=false,botDifficulty='normal',wordList=WORDS}={}) {
  if(!Array.isArray(seats)||seats.length<2)throw new Error('Codenames needs at least two players (or one player and a bot).');
  const mode=variant==='duet'?'duet':'classic';
  const cards=sample([...new Set(wordList.map(norm).filter(Boolean))],25).map(word=>({word,revealed:null,revealedBy:null}));
  const seatsCopy=seats.map(s=>({...s,id:String(s.id),name:String(s.name||'Player')}));
  const humans=seatsCopy.filter(s=>!s.isBot), soloGame=solo|| (humans.length===1&&seatsCopy.some(s=>s.isBot));
  const g={variant:mode,seats:seatsCopy,cards,phase:'clue',turnTeam:'red',clueSide:0,clue:null,guessesMade:0,guessesLeft:0,found:[],keys:null,teams:null,sides:null,solo:soloGame,soloRole:soloRole==='spymaster'?'spymaster':mode==='duet'&&soloRole==='cluegiver'?'cluegiver':'operative',humanId:humans[0]?.id||null,turnsLeft:9,turnNo:0,won:null,lastAction:null,moveNo:0,log:[],firstTeam:'red',sudden:false,passedBySide:null,botDifficulty:['easy','normal','expert'].includes(botDifficulty)?botDifficulty:'normal',guessCap:0,botGuessTarget:0,botExtraAllowance:0};
  if(mode==='classic'){
    let firstTeam=Math.random()<0.5?'red':'blue';g.firstTeam=firstTeam;g.turnTeam=firstTeam;
    if(soloGame){
      const human=humans[0], humanRole=g.soloRole;
      const start=firstTeam;const other=start==='red'?'blue':'red';
      const bots=seatsCopy.filter(s=>s.isBot);
      const redSpy=humanRole==='spymaster'?human:bots.shift();
      const redOp=humanRole==='operative'?human:bots.shift();
      const blueSpy=bots.shift()||seatsCopy.find(s=>s!==redSpy&&s!==redOp)||redSpy;
      const blueOp=bots.shift()||seatsCopy.find(s=>s!==blueSpy&&s!==redSpy&&s!==redOp)||blueSpy;
      // Ensure red roles reflect the human's requested solo role, regardless of the random starting team.
      g.teams={red:{spymaster:redSpy.id,operatives:[redOp.id]},blue:{spymaster:blueSpy.id,operatives:[blueOp.id]}};
      for(const [team,roles] of Object.entries(g.teams)){const spy=seatsCopy.find(s=>s.id===roles.spymaster);if(spy){spy.codenamesTeam=team;spy.codenamesRole='spymaster'}for(const opId of roles.operatives){const op=seatsCopy.find(s=>s.id===opId);if(op){op.codenamesTeam=team;op.codenamesRole='operative'}}}
      g.soloActors={redSpy:redSpy.id,redOp:redOp.id,blueSpy:blueSpy.id,blueOp:blueOp.id};
    }else{
      const redSpy=seatsCopy.find(s=>seatTeam(s)==='red'&&seatRole(s)==='spymaster')||seatsCopy[0];
      const blueSpy=seatsCopy.find(s=>seatTeam(s)==='blue'&&seatRole(s)==='spymaster')||seatsCopy[2];
      const redOps=seatsCopy.filter(s=>seatTeam(s)==='red'&&seatRole(s)!=='spymaster');
      const blueOps=seatsCopy.filter(s=>seatTeam(s)==='blue'&&seatRole(s)!=='spymaster');
      g.teams={red:{spymaster:redSpy?.id,operatives:redOps.map(s=>s.id)},blue:{spymaster:blueSpy?.id,operatives:blueOps.map(s=>s.id)}};
      if(!g.teams.red.operatives.length||!g.teams.blue.operatives.length){
        const assigned=seatsCopy.map((s,i)=>({s,team:i%2?'blue':'red',role:i<2?'spymaster':'operative'}));
        g.teams={red:{spymaster:assigned.find(x=>x.team==='red'&&x.role==='spymaster')?.s.id,operatives:assigned.filter(x=>x.team==='red'&&x.role==='operative').map(x=>x.s.id)},blue:{spymaster:assigned.find(x=>x.team==='blue'&&x.role==='spymaster')?.s.id,operatives:assigned.filter(x=>x.team==='blue'&&x.role==='operative').map(x=>x.s.id)}};
      }
    }
    g.keys=makeClassicKey(cards,firstTeam);
    g.teamSizes={red:g.keys.filter(x=>x==='red').length,blue:g.keys.filter(x=>x==='blue').length};
    g.log.push(`${firstTeam==='red'?'Red':'Blue'} team starts with ${g.teamSizes[firstTeam]} agents.`);
  }else{
    if(soloGame){const human=humans[0],bot=seatsCopy.find(s=>s.isBot)||seatsCopy.find(s=>s.id!==human.id);g.sides={0:human.id,1:bot.id};g.clueSide=g.soloRole==='operative'?1:0;}
    else {const a=seatsCopy.find(s=>seatSide(s)===0)||seatsCopy[0],b=seatsCopy.find(s=>seatSide(s)===1)||seatsCopy[1];g.sides={0:a.id,1:b.id};g.clueSide=0;}
    g.keys=makeDuetKeys(cards.length);
    g.log.push('Duet mission: find all 15 agents in nine turns.');
  }
  return g;
}

function eligibleIds(g){
  if(g.phase==='over')return [];
  if(g.variant==='classic'){
    const team=g.teams[g.turnTeam];
    if(g.phase==='clue')return team?.spymaster?[team.spymaster]:[];
    if(g.phase==='guess')return team?.operatives||[];
    return [];
  }
  if(g.phase==='clue')return [g.sides[g.clueSide]].filter(Boolean);
  if(g.phase==='guess')return [g.sides[1-g.clueSide]].filter(Boolean);
  if(g.phase==='sudden')return g.solo?[g.humanId].filter(Boolean):g.seats.map(s=>s.id);
  return [];
}
function currentActor(g){return eligibleIds(g)[0]||null}
function actorValid(g,seatId){return eligibleIds(g).includes(String(seatId))}
function addLog(g,text){g.log.push(text);if(g.log.length>45)g.log.shift()}
function botExtraGuess(difficulty='normal'){const r=Math.random();if(difficulty==='easy')return r<.12?1:0;if(difficulty==='expert')return r<.18?2:r<.52?1:0;return r<.06?2:r<.30?1:0}
function nextClassic(g){g.turnTeam=g.turnTeam==='red'?'blue':'red';g.phase='clue';g.clue=null;g.guessesMade=0;g.guessesLeft=0;}
function finishClassic(g,winner,reason){g.phase='over';g.won=winner;addLog(g,reason)}
function apply(g,seatId,action={}){
  if(!g||g.phase==='over')return{ok:false,error:'The game is over.'};
  if(!actorValid(g,seatId))return{ok:false,error:'It is not your role or turn.'};
  const seat=g.seats.find(s=>s.id===String(seatId));
  if(g.variant==='classic'){
    if(action.t==='clue'){
      if(g.phase!=='clue')return{ok:false,error:'The team is already guessing.'};
      const clue=String(action.word||'').trim(),clueNorm=norm(clue),number=Number(action.number);
      if(!clue||!/^[\p{L}\p{N}'-]+$/u.test(clue))return{ok:false,error:'Give a single-word clue.'};
      if(g.cards.some(c=>norm(c.word)===clueNorm))return{ok:false,error:'Your clue cannot be a word showing on the board.'};
      if(!Number.isInteger(number)||number<0||number>25)return{ok:false,error:'Choose a number from 0 to 25.'};
      g.clue={word:clue,number,by:String(seatId),team:g.turnTeam};g.phase='guess';g.guessesMade=0;const guesser=g.seats.find(s=>s.id===g.teams[g.turnTeam].operatives[0]);const botGuesser=!!guesser?.isBot;g.botExtraAllowance=botGuesser?botExtraGuess(g.botDifficulty):0;g.guessCap=number===0?(botGuesser?(g.botDifficulty==='easy'?2:g.botDifficulty==='expert'?4:3)+g.botExtraAllowance:Infinity):number+(botGuesser?g.botExtraAllowance:1);g.botGuessTarget=g.guessCap;g.guessesLeft=g.guessCap;
      addLog(g,`${seat.name} gives ${clue.toUpperCase()} · ${number}.`);g.lastAction={type:'clue',by:String(seatId),word:clue,number};g.moveNo++;return{ok:true};
    }
    if(action.t==='guess'){
      if(g.phase!=='guess')return{ok:false,error:'Wait for the team clue.'};const i=Number(action.index),card=g.cards[i];if(!Number.isInteger(i)||!card||card.revealed)return{ok:false,error:'That codename is not available.'};
      const role=g.keys[i];card.revealed=role;card.revealedBy=String(seatId);g.guessesMade++;if(Number.isFinite(g.guessesLeft))g.guessesLeft--;
      addLog(g,`${seat.name} reveals ${card.word}: ${role==='neutral'?'bystander':role}.`);g.lastAction={type:'guess',by:String(seatId),index:i,role};g.moveNo++;
      if(role==='assassin'){finishClassic(g,g.turnTeam==='red'?'blue':'red',`${seat.name} found the assassin. ${g.won==='red'?'Red':'Blue'} wins.`);return{ok:true}}
      if(role===g.turnTeam){
        const left=g.keys.reduce((n,r,j)=>n+(r===g.turnTeam&&!g.cards[j].revealed?1:0),0);
        if(!left){finishClassic(g,g.turnTeam,`${g.turnTeam==='red'?'Red':'Blue'} team found all its agents!`);return{ok:true}}
        if(g.guessesLeft<=0)nextClassic(g);
      }else{
        if(role==='red'||role==='blue'){
          const left=g.keys.reduce((n,r,j)=>n+(r===role&&!g.cards[j].revealed?1:0),0);if(!left){finishClassic(g,role,`${role==='red'?'Red':'Blue'} team found all its agents!`);return{ok:true}}
        }
        nextClassic(g);
      }
      return{ok:true};
    }
    if(action.t==='endTurn'){
      if(g.phase!=='guess'||g.guessesMade<1)return{ok:false,error:'Make at least one guess before ending your turn.'};addLog(g,`${g.turnTeam==='red'?'Red':'Blue'} team ends its turn.`);nextClassic(g);g.lastAction={type:'endTurn',by:String(seatId)};g.moveNo++;return{ok:true};
    }
    return{ok:false,error:'Unknown Codenames action.'};
  }
  if(action.t==='clue'){
    if(g.phase!=='clue')return{ok:false,error:'Wait for the next clue turn.'};const clue=String(action.word||'').trim(),clueNorm=norm(clue),number=Number(action.number);
    if(!clue||!/^[\p{L}\p{N}'-]+$/u.test(clue))return{ok:false,error:'Give a single-word clue.'};
    if(g.cards.some(c=>norm(c.word)===clueNorm))return{ok:false,error:'Your clue cannot be a word showing on the board.'};
    if(!Number.isInteger(number)||number<0||number>25)return{ok:false,error:'Choose a number from 0 to 25.'};
    g.clue={word:clue,number,by:String(seatId),side:g.clueSide};g.phase='guess';g.guessesMade=0;addLog(g,`${seat.name} gives ${clue.toUpperCase()} · ${number}.`);g.lastAction={type:'clue',by:String(seatId),word:clue,number};g.moveNo++;return{ok:true};
  }
  if(action.t==='guess'){
    if(!['guess','sudden'].includes(g.phase))return{ok:false,error:'Wait for a clue.'};const i=Number(action.index),card=g.cards[i];if(!Number.isInteger(i)||!card||g.found.includes(i))return{ok:false,error:'That codename is not available.'};
    const sudden=g.phase==='sudden';let role=sudden?(g.keys[0][i]==='agent'||g.keys[1][i]==='agent'?'agent':'bystander'):g.keys[g.clueSide][i];g.guessesMade++;g.lastAction={type:'guess',by:String(seatId),index:i,role};g.moveNo++;
    if(role==='agent'){
      g.found.push(i);card.revealed='agent';card.revealedBy=String(seatId);addLog(g,`${seat.name} finds an agent: ${card.word}.`);
      if(g.found.length===15){g.phase='over';g.won='team';addLog(g,'All 15 agents are found. The team wins!');return{ok:true}}
      if(sudden)return{ok:true};
      return{ok:true};
    }
    card.revealed=role;card.revealedBy=String(seatId);addLog(g,`${seat.name} finds ${role==='assassin'?'an assassin':'a bystander'}: ${card.word}.`);
    if(role==='assassin'||sudden){g.phase='over';g.won='assassin';addLog(g,role==='assassin'?'The team found an assassin and loses.':'Sudden death: a wrong guess ends the mission.');return{ok:true}}
    consumeDuetTurn(g);return{ok:true};
  }
  if(action.t==='endTurn'){
    if(g.phase!=='guess'||g.guessesMade<1)return{ok:false,error:'Make at least one guess before ending the turn.'};consumeDuetTurn(g);g.lastAction={type:'endTurn',by:String(seatId)};g.moveNo++;return{ok:true};
  }
  if(action.t==='pass'){
    if(g.phase!=='clue')return{ok:false,error:'Only the clue-giver can pass.'};g.passedBySide=g.clueSide;g.clueSide=1-g.clueSide;addLog(g,`${seat.name} passes the clue. The other side gives the remaining clues.`);g.lastAction={type:'pass',by:String(seatId)};g.moveNo++;return{ok:true};
  }
  return{ok:false,error:'Unknown Codenames action.'};
}
function remainingForSide(g,side){return g.keys[side].reduce((n,k,i)=>n+(k==='agent'&&!g.found.includes(i)?1:0),0)}
function consumeDuetTurn(g){g.turnsLeft--;g.turnNo++;g.clue=null;g.guessesMade=0;if(g.found.length===15){g.phase='over';g.won='team';return}if(g.turnsLeft<=0){g.phase='sudden';g.sudden=true;addLog(g,'All timer tokens are used. One sudden-death round remains—no more clues.');return}if(g.passedBySide!=null)g.clueSide=1-g.passedBySide;else{const other=1-g.clueSide;if(remainingForSide(g,other)>0)g.clueSide=other;else g.clueSide=remainingForSide(g,g.clueSide)>0?g.clueSide:other}g.phase='clue';}

function bestBotClue(g,teamOrSide){
  const duet=g.variant==='duet',target=duet?'agent':teamOrSide,side=duet?teamOrSide:null;
  const key=duet?g.keys[side]:g.keys;const used=new Set(g.cards.map(c=>norm(c.word)));let best=null;
  for(const [tag,aliases] of Object.entries(TAG_ALIASES))for(const alias of aliases){const clue=alias[0].toUpperCase()+alias.slice(1);if(used.has(norm(clue)))continue;let good=0,risk=0;for(let i=0;i<g.cards.length;i++){if(g.cards[i].revealed||g.found.includes(i))continue;const match=tagsFor(g.cards[i].word).includes(tag);if(!match)continue;if(key[i]===target)good++;else risk++}if(!good)continue;const score=good*3-risk*2+Math.random()*.2;if(!best||score>best.score)best={word:clue,number:good,score}}
  if(!best){const i=duet?g.keys[side].findIndex((x,j)=>x==='agent'&&!g.found.includes(j)):g.keys.findIndex((x,j)=>x===teamOrSide&&!g.cards[j].revealed);const word=g.cards[Math.max(0,i)]?.word||'Object';const tag=tagsFor(word)[0],alias=(TAG_ALIASES[tag]||['thing']).find(x=>!used.has(norm(x)))||'Thing';best={word:alias[0].toUpperCase()+alias.slice(1),number:1}}
  return best;
}
function botGuessIndex(g,clue){
  const tag=categoryForClue(clue?.word);const pool=[];for(let i=0;i<g.cards.length;i++){const c=g.cards[i];if(c.revealed||g.found.includes(i))continue;let score=tag&&tagsFor(c.word).includes(tag)?5:0;if(!tag&&norm(c.word).startsWith(norm(clue?.word)))score=2;if(score)pool.push({i,score:score+Math.random()*.8})}pool.sort((a,b)=>b.score-a.score);return pool[0]?.i??shuffle(g.cards.map((c,i)=>({c,i})).filter(x=>!x.c.revealed&&!g.found.includes(x.i)).map(x=>x.i))[0]??null;
}
function botMove(g,seatId){if(!actorValid(g,seatId))return null;const seat=g.seats.find(s=>s.id===String(seatId));if(!seat?.isBot)return null;if(g.phase==='clue'){const side=g.variant==='duet'?g.clueSide:g.turnTeam;const clue=bestBotClue(g,side);return{t:'clue',...clue}}
  if(g.phase==='guess'){
    if(g.variant==='classic'&&g.guessesMade>0&&g.guessesMade>=g.botGuessTarget)return{t:'endTurn'};
    const index=botGuessIndex(g,g.clue);if(index==null)return g.guessesMade?{t:'endTurn'}:null;
    return{t:'guess',index};
  }
  if(g.phase==='sudden'&&g.solo&&String(seatId)===g.humanId)return null;
  return null;
}
function publicState(g,viewerId){
  const id=String(viewerId||''),seat=g.seats.find(s=>s.id===id);let team=null,role=null,side=null,key=null;
  if(g.variant==='classic'){for(const t of ['red','blue']){if(g.teams[t].spymaster===id){team=t;role='spymaster'}else if(g.teams[t].operatives.includes(id)){team=t;role='operative'}}if(role==='spymaster')key=g.keys.slice()}
  else {side=Object.keys(g.sides).map(Number).find(s=>g.sides[s]===id)??null;role=side===g.clueSide?'cluegiver':'operative';if(side!=null)key=g.keys[side].slice()}
  return{variant:g.variant,phase:g.phase,board:g.cards.map(c=>({word:c.word,revealed:c.revealed,revealedBy:c.revealedBy})),turnTeam:g.turnTeam,activeSeat:currentActor(g),activeName:g.seats.find(s=>s.id===currentActor(g))?.name||'',clue:g.clue?{...g.clue}:null,guessesMade:g.guessesMade,guessesLeft:Number.isFinite(g.guessesLeft)?g.guessesLeft:null,team:team||null,role,side,key,keysRemaining:g.variant==='classic'?{red:g.keys.filter((r,i)=>r==='red'&&!g.cards[i].revealed).length,blue:g.keys.filter((r,i)=>r==='blue'&&!g.cards[i].revealed).length}:null,teamSizes:g.teamSizes||null,teams:g.variant==='classic'?Object.fromEntries(['red','blue'].map(t=>[t,{spymaster:g.seats.find(s=>s.id===g.teams[t].spymaster)?.name||'',operatives:g.teams[t].operatives.map(x=>g.seats.find(s=>s.id===x)?.name||'')}])):null,turnsLeft:g.variant==='duet'?g.turnsLeft:null,clueSide:g.variant==='duet'?g.clueSide:null,sideRemaining:g.variant==='duet'?{0:remainingForSide(g,0),1:remainingForSide(g,1)}:null,foundCount:g.variant==='duet'?g.found.length:null,found:g.variant==='duet'?g.found.slice():null,won:g.won,solo:g.solo,soloRole:g.soloRole,botDifficulty:g.botDifficulty,humanId:g.humanId,firstTeam:g.firstTeam,moveNo:g.moveNo,lastAction:g.lastAction,log:g.log.slice(-30),codenamesSeats:g.seats.map(s=>({id:s.id,name:s.name,isBot:!!s.isBot,team:seatTeam(s)||null,role:seatRole(s)||null,side:seatSide(s)})),isYouSolo:!!(g.solo&&id===g.humanId),};
}
module.exports={WORDS,WORD_GROUPS,TAG_ALIASES,createGame,apply,publicState,botMove,currentActor,eligibleIds,makeDuetKeys,bestBotClue,botGuessIndex};
