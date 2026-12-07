import { NAMES, NAMES_EN, NAMES_HI } from './constants';

export type TauntMode = 'mix' | 'hi' | 'en' | 'off';
export type TauntTone = 'cheeky' | 'dramatic' | 'revenge' | 'dominant' | 'playful';

export type TauntCategory =
  | 'multi'
  | 'revenge'
  | 'nearHome'
  | 'earlySpawn'
  | 'streak'
  | 'firstBlood'
  | 'aiBeatsHuman'
  | 'humanBeatsAi'
  | 'luckySix'
  | 'general';

export interface CaptureTauntContext {
  attackerPlayer: number;
  defenderPlayer: number;
  attackerIsAi: boolean;
  defenderIsAi: boolean;
  victimProgress: number;
  multiCount: number;
  roll: number;
  isRevenge: boolean;
  attackerCaptureCount: number;
  matchCaptureCount: number;
  attackerHomeCount: number;
}

export interface SelectedCaptureTaunt {
  category: TauntCategory;
  tone: TauntTone;
  lang: 'hi' | 'en';
  spokenText: string;
  displayText: string;
}

interface TauntPhrasePair {
  id: string;
  tone: TauntTone;
  hiSpoken: string;
  hiCaption: string;
  en: string;
}

const TAUNT_BANK: Record<TauntCategory, TauntPhrasePair[]> = {
  multi: [
    {
      id: 'multi-1',
      tone: 'dominant',
      hiSpoken: '{attacker} ने एक ही वार में {defender} की {count} गोटियाँ उड़ा दीं! डबल धमाका!',
      hiCaption: '{attacker} ne ek hi waar mein {defender} ki {count} gotiyan uda di! Double dhamaka!',
      en: 'Double knockout! {attacker} just wiped {defender} right off the tile!',
    },
    {
      id: 'multi-2',
      tone: 'cheeky',
      hiSpoken: 'अरे वाह! {attacker} का धमाकेदार नॉकआउट, {defender} का पूरा पत्ता साफ!',
      hiCaption: 'Arre waah! {attacker} ka dhamakedaar knockout, {defender} ka patta saaf!',
      en: 'Clean sweep by {attacker}! {defender}, pack your bags back to base!',
    },
    {
      id: 'multi-3',
      tone: 'dominant',
      hiSpoken: '{defender}, एक साथ कई गोटियाँ घर गईं! {attacker} आज रुकने वाला नहीं!',
      hiCaption: '{defender}, ek saath sab gotiyan ghar gayi! {attacker} aaj rukne wala nahi!',
      en: 'Boom! Multiple takedowns at once — {attacker} shows zero mercy!',
    },
  ],
  revenge: [
    {
      id: 'revenge-1',
      tone: 'revenge',
      hiSpoken: 'हिसाब बराबर! {attacker} ने {defender} से पुराना बदला ले लिया!',
      hiCaption: 'Hisaab barabar! {attacker} ne {defender} se purana badla le liya!',
      en: 'Payback served cold! {attacker} gets sweet revenge on {defender}!',
    },
    {
      id: 'revenge-2',
      tone: 'revenge',
      hiSpoken: 'याद था ना? {attacker} ने {defender} को चुन चुन कर बाहर किया!',
      hiCaption: 'Yaad tha na? {attacker} ne {defender} ko chun-chun kar bahar kiya!',
      en: 'Remember earlier? {attacker} just settled the score with {defender}!',
    },
    {
      id: 'revenge-3',
      tone: 'dramatic',
      hiSpoken: 'बदला पूरा हुआ! {defender}, अगली बार सोच समझ के आगे बढ़ना!',
      hiCaption: 'Badla poora hua! {defender}, agli baar soch samajh ke aage badhna!',
      en: 'What goes around comes around, {defender}! {attacker} strikes back!',
    },
    {
      id: 'revenge-4',
      tone: 'cheeky',
      hiSpoken: 'मेरा नंबर भी आता है! {attacker} ने {defender} को वापस यार्ड भेज दिया!',
      hiCaption: 'Mera number bhi aata hai! {attacker} ne {defender} ko wapas yard bhej diya!',
      en: 'Revenge is sweet! {defender} gets sent straight back to the yard!',
    },
  ],
  nearHome: [
    {
      id: 'near-1',
      tone: 'dramatic',
      hiSpoken: 'अरे रे रे! घर के दरवाज़े से {defender} को खींच लिया {attacker} ने!',
      hiCaption: 'Arre re re! Ghar ke darwaze se {defender} ko kheench liya {attacker} ne!',
      en: 'So close yet so far! {attacker} sniped {defender} right at the doorstep!',
    },
    {
      id: 'near-2',
      tone: 'dramatic',
      hiSpoken: 'इतना पास आकर दूर हो गए {defender}! {attacker} ने दिल तोड़ दिया!',
      hiCaption: 'Itna paas aakar door ho gaye {defender}! {attacker} ne dil tod diya!',
      en: 'Heartbreak for {defender}! Knocked out inches from the home lane!',
    },
    {
      id: 'near-3',
      tone: 'cheeky',
      hiSpoken: 'मंज़िल बस सामने थी {defender}, और {attacker} ने खेल पलट दिया!',
      hiCaption: 'Manzil bas saamne thi {defender}, aur {attacker} ne khel palat diya!',
      en: 'Right before the finish line! {attacker} ruins {defender}\'s big run!',
    },
    {
      id: 'near-4',
      tone: 'dramatic',
      hiSpoken: 'आख़िरी मोड़ पर धमाका! {defender} की सारी मेहनत पर पानी फिर गया!',
      hiCaption: 'Aakhiri mod par dhamaka! {defender} ki saari mehnat par paani fir gaya!',
      en: 'Brutal timing by {attacker}! {defender} has to run the whole lap again!',
    },
  ],
  earlySpawn: [
    {
      id: 'early-1',
      tone: 'playful',
      hiSpoken: 'अभी तो घर से निकले ही थे {defender}, और {attacker} ने वापस भेज दिया!',
      hiCaption: 'Abhi toh ghar se nikle hi the {defender}, aur {attacker} ne wapas bhej diya!',
      en: 'Fresh out the yard and straight back in! {attacker} wasted no time!',
    },
    {
      id: 'early-2',
      tone: 'cheeky',
      hiSpoken: 'ताज़ा ताज़ा बाहर आए थे {defender}, {attacker} ने तुरंत टाटा कह दिया!',
      hiCaption: 'Taaza-taaza bahar aaye the {defender}, {attacker} ne turant tata keh diya!',
      en: 'Welcome to the board, {defender} — now goodbye, courtesy of {attacker}!',
    },
    {
      id: 'early-3',
      tone: 'playful',
      hiSpoken: 'इतनी जल्दी वापसी? {defender}, गेट पर ही स्वागत कर दिया {attacker} ने!',
      hiCaption: 'Itni jaldi wapsi? {defender}, gate par hi swagat kar diya {attacker} ne!',
      en: 'Too soon! {defender} barely took a few steps before {attacker} struck!',
    },
  ],
  streak: [
    {
      id: 'streak-1',
      tone: 'dominant',
      hiSpoken: '{attacker} आज पूरे फॉर्म में है! लगातार शिकार पर शिकार!',
      hiCaption: '{attacker} aaj poore form mein hai! Lagaatar shikaar par shikaar!',
      en: '{attacker} is on a rampage! Nobody is safe on this board!',
    },
    {
      id: 'streak-2',
      tone: 'dominant',
      hiSpoken: 'बच के रहना सब! {attacker} किसी को टिकने नहीं दे रहा!',
      hiCaption: 'Bach ke rehna sab! {attacker} kisi ko tikne nahi de raha!',
      en: 'Another one bites the dust! {attacker} cannot be stopped!',
    },
    {
      id: 'streak-3',
      tone: 'cheeky',
      hiSpoken: '{attacker} का शिकार मोड ऑन! {defender} भी गया काम से!',
      hiCaption: '{attacker} ka shikaar mode ON! {defender} bhi gaya kaam se!',
      en: 'Unstoppable streak! {attacker} just claimed {defender} too!',
    },
  ],
  firstBlood: [
    {
      id: 'first-1',
      tone: 'dramatic',
      hiSpoken: 'पहला बड़ा झटका! {attacker} ने {defender} को बाहर करके खाता खोला!',
      hiCaption: 'Pehla bada jhatka! {attacker} ne {defender} ko bahar karke khaata khola!',
      en: 'First blood! {attacker} opens the scoring by smashing {defender}!',
    },
    {
      id: 'first-2',
      tone: 'playful',
      hiSpoken: 'असली खेल अब शुरू हुआ! {attacker} ने {defender} को धूल चटा दी!',
      hiCaption: 'Asli khel ab shuru hua! {attacker} ne {defender} ko dhool chata di!',
      en: 'Now the real match begins! {attacker} sends {defender} packing!',
    },
    {
      id: 'first-3',
      tone: 'dominant',
      hiSpoken: 'पहली टक्कर और {defender} सीधा यार्ड में! शानदार शुरुआत {attacker}!',
      hiCaption: 'Pehli takkar aur {defender} seedha yard mein! Shandaar shuruat {attacker}!',
      en: 'First knockout of the match! {attacker} draws first blood on {defender}!',
    },
  ],
  aiBeatsHuman: [
    {
      id: 'ai-1',
      tone: 'cheeky',
      hiSpoken: 'हा हा! बॉट को हल्के में मत लेना {defender}, मैं भी चैंपियन हूँ!',
      hiCaption: 'Ha ha! Bot ko halke mein mat lena {defender}, main bhi champion hoon!',
      en: 'Never underestimate the bot, {defender}! See you back in the yard!',
    },
    {
      id: 'ai-2',
      tone: 'cheeky',
      hiSpoken: 'कंप्यूटर का दिमाग़ तेज़ निकला {defender}! अब छह आने का इंतज़ार करो!',
      hiCaption: 'Computer ka dimaag tez nikla {defender}! Ab 6 aane ka intezaar karo!',
      en: 'Calculated! My circuits saw that knockout coming a mile away, {defender}!',
    },
    {
      id: 'ai-3',
      tone: 'playful',
      hiSpoken: 'बॉट से बच के रहना {defender}, चाल मेरी ज़बरदस्त थी ना?',
      hiCaption: 'Bot se bach ke rehna {defender}, chaal meri zabardast thi na?',
      en: 'Outsmarted by the AI, {defender}! Better luck rolling a six!',
    },
    {
      id: 'ai-4',
      tone: 'cheeky',
      hiSpoken: 'सॉरी {defender}, ए आई ने बाज़ी मार ली — चलो वापस अपने घर!',
      hiCaption: 'Sorry {defender}, AI ne baazi maar li — chalo wapas apne ghar!',
      en: 'Beep boop, {defender} — you just got schooled by {attacker}!',
    },
  ],
  humanBeatsAi: [
    {
      id: 'human-1',
      tone: 'dominant',
      hiSpoken: 'बॉस तो इंसान ही है! {attacker} ने बॉट की छुट्टी कर दी!',
      hiCaption: 'Boss toh insaan hi hai! {attacker} ne bot ki chhutti kar di!',
      en: 'Human beats machine! {attacker} sends the bot packing!',
    },
    {
      id: 'human-2',
      tone: 'playful',
      hiSpoken: 'दिमाग़ के आगे मशीन फेल! {attacker} ने {defender} को उड़ा दिया!',
      hiCaption: 'Dimaag ke aage machine fail! {attacker} ne {defender} ko uda diya!',
      en: 'No algorithm could save {defender} from {attacker}\'s clutch roll!',
    },
    {
      id: 'human-3',
      tone: 'dominant',
      hiSpoken: 'बहुत बढ़िया {attacker}! ए आई को दिखा दिया असली खिलाड़ी कौन है!',
      hiCaption: 'Bahut badhiya {attacker}! AI ko dikha diya asli khiladi kaun hai!',
      en: 'Nice shot, {attacker}! That AI won\'t forget this knockout!',
    },
  ],
  luckySix: [
    {
      id: 'six-1',
      tone: 'playful',
      hiSpoken: 'छक्का भी मारा और गोटी भी काटी! {attacker} का डबल धमाल!',
      hiCaption: 'Chhakka bhi maara aur goti bhi kaati! {attacker} ka double dhamaal!',
      en: 'A lucky six AND a knockout! {attacker} is living the dream!',
    },
    {
      id: 'six-2',
      tone: 'dominant',
      hiSpoken: 'छह नंबर का जादू! {attacker} ने {defender} को नॉकआउट कर दिया!',
      hiCaption: 'Chhah number ka jaadu! {attacker} ne {defender} ko knockout kar diya!',
      en: 'Roll a six, take a scalp! {attacker} flattens {defender}!',
    },
  ],
  general: [
    {
      id: 'gen-1',
      tone: 'playful',
      hiSpoken: 'टाटा बाय बाय {defender}! {attacker} ने रास्ता साफ कर दिया!',
      hiCaption: 'Tata bye-bye {defender}! {attacker} ne raasta saaf kar diya!',
      en: 'Lights out, {defender}! {attacker} just cleared the lane!',
    },
    {
      id: 'gen-2',
      tone: 'cheeky',
      hiSpoken: 'ज़ोरदार टक्कर! {defender}, आराम से घर जाओ और चाय पीकर आओ!',
      hiCaption: 'Zordaar takkar! {defender}, aaram se ghar jao aur chai peekar aao!',
      en: 'Pack your bags, {defender}! Go grab some tea back in the yard!',
    },
    {
      id: 'gen-3',
      tone: 'dominant',
      hiSpoken: '{attacker} का ज़बरदस्त मुक्का! {defender} सीधा वापस यार्ड में!',
      hiCaption: '{attacker} ka zabardast mukka! {defender} seedha wapas yard mein!',
      en: 'What a smash by {attacker}! {defender} is back to square one!',
    },
    {
      id: 'gen-4',
      tone: 'cheeky',
      hiSpoken: 'खेल पलट गया! {attacker} ने {defender} को बाहर का रास्ता दिखा दिया!',
      hiCaption: 'Khel palat gaya! {attacker} ne {defender} ko bahar ka raasta dikha diya!',
      en: 'Boom! {attacker} takes no prisoners and knocks {defender} out!',
    },
  ],
};

function resolveCategory(ctx: CaptureTauntContext): TauntCategory {
  if (ctx.multiCount >= 2) return 'multi';
  if (ctx.isRevenge) return 'revenge';
  if (ctx.victimProgress >= 36) return 'nearHome';
  if (ctx.victimProgress <= 8) return 'earlySpawn';
  if (ctx.attackerCaptureCount >= 2) return 'streak';
  if (ctx.matchCaptureCount === 1) return 'firstBlood';
  if (ctx.attackerIsAi && !ctx.defenderIsAi) return 'aiBeatsHuman';
  if (!ctx.attackerIsAi && ctx.defenderIsAi) return 'humanBeatsAi';
  if (ctx.roll === 6) return 'luckySix';
  return 'general';
}

function interpolate(
  template: string,
  attackerLabel: string,
  defenderLabel: string,
  count: number,
): string {
  return template
    .replaceAll('{attacker}', attackerLabel)
    .replaceAll('{defender}', defenderLabel)
    .replaceAll('{count}', String(count));
}

export function pickContextCaptureTaunt(
  ctx: CaptureTauntContext,
  lang: 'hi' | 'en',
  lastPhraseId?: string,
): { id: string; taunt: SelectedCaptureTaunt } {
  const category = resolveCategory(ctx);
  const primaryPool = TAUNT_BANK[category];
  // Occasionally blend in a general taunt when a non-critical category fires repeatedly
  const pool =
    primaryPool.length > 1
      ? primaryPool
      : [...primaryPool, ...TAUNT_BANK.general];

  const candidates = pool.filter((item) => item.id !== lastPhraseId);
  const finalPool = candidates.length > 0 ? candidates : pool;
  const chosen = finalPool[Math.floor(Math.random() * finalPool.length)];

  const hiNameAtk = NAMES_HI[ctx.attackerPlayer] ?? NAMES[ctx.attackerPlayer] ?? 'Player';
  const hiNameDef = NAMES_HI[ctx.defenderPlayer] ?? NAMES[ctx.defenderPlayer] ?? 'Rival';
  const enNameAtk = NAMES_EN[ctx.attackerPlayer] ?? NAMES[ctx.attackerPlayer] ?? 'Player';
  const enNameDef = NAMES_EN[ctx.defenderPlayer] ?? NAMES[ctx.defenderPlayer] ?? 'Rival';
  const uiAtk = NAMES[ctx.attackerPlayer] ?? enNameAtk;
  const uiDef = NAMES[ctx.defenderPlayer] ?? enNameDef;

  const spokenText =
    lang === 'hi'
      ? interpolate(chosen.hiSpoken, hiNameAtk, hiNameDef, ctx.multiCount)
      : interpolate(chosen.en, enNameAtk, enNameDef, ctx.multiCount);

  const displayText =
    lang === 'hi'
      ? interpolate(chosen.hiCaption, uiAtk, uiDef, ctx.multiCount)
      : interpolate(chosen.en, uiAtk, uiDef, ctx.multiCount);

  return {
    id: chosen.id,
    taunt: {
      category,
      tone: chosen.tone,
      lang,
      spokenText,
      displayText,
    },
  };
}
