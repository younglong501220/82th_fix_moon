import { EPISODES_DATA } from './episodesData';

export type AchievementCategory = '篇章' | '七寶' | '心痕';

export type AchievementIconKey =
  | 'moon'
  | 'landmark'
  | 'scroll'
  | 'building'
  | 'globe'
  | 'sparkles'
  | 'award'
  | 'gem'
  | 'cup'
  | 'feather'
  | 'help'
  | 'book';

export interface AchievementDef {
  id: string;
  title: string;
  poem: string;
  condition: string;
  category: AchievementCategory;
  icon: AchievementIconKey;
  unlocked: boolean;
}

export interface AchievementInput {
  completed: number[];
  placedTea10: boolean;
  palmNote: string;
  rankAnswers: Record<string, string>;
  ledgerClosedForever: boolean;
}

export interface TreasureStatus {
  ep: number;
  name: string;
  title: string;
  collected: boolean;
}

const TREASURE_COPY: Record<string, { badge: string; poem: string }> = {
  玉: { badge: '桂影琢玉', poem: '桂樹留下的溫潤碎屑，敲一聲仍是清冷月色。' },
  白銀: { badge: '星斗裁銀', poem: '藏起的北斗重新透亮，替迷路人留一線銀白。' },
  琉璃: { badge: '琉璃照眼', poem: '細看旁人心裡的小燈，光影透徹便不再懼怕。' },
  琥珀: { badge: '琥珀棲羽', poem: '溫熱琥珀封存思念的眼神，替遠歸者帶回信物。' },
  瑪瑙: { badge: '湖心瑪瑙', poem: '湖面浮起紅潤微光，照見水底安靜沉睡的記憶。' },
  珊瑚: { badge: '珊瑚定舟', poem: '停不下來的船終於靠岸，潮聲裡藏著一枝赤色珊瑚。' },
  水精: { badge: '水精澄月', poem: '萬象歸於清澈水精，照亮修月人最初的那一晚。' },
};

export function getTreasureStatuses(completed: number[]): TreasureStatus[] {
  const doneSet = new Set(completed);
  return EPISODES_DATA.filter((e) => Boolean(e.treasure)).map((e) => ({
    ep: e.ep,
    name: e.treasure!,
    title: e.title,
    collected: doneSet.has(e.ep),
  }));
}

export function evaluateAchievements(input: AchievementInput): AchievementDef[] {
  const doneSet = new Set(input.completed);
  const eraDone = (era: string) => {
    const eps = EPISODES_DATA.filter((e) => e.era === era);
    return eps.length > 0 && eps.every((e) => doneSet.has(e.ep));
  };

  const treasures = getTreasureStatuses(input.completed);
  const allTreasuresDone = treasures.length > 0 && treasures.every((t) => t.collected);

  const chapterBadges: AchievementDef[] = [
    {
      id: 'first_mend',
      title: '初補月痕',
      poem: '第一次學會放手，讓微光順著山路淌下來。',
      condition: '完成第 1 關〈修月〉',
      category: '篇章',
      icon: 'moon',
      unlocked: doneSet.has(1),
    },
    {
      id: 'era_tang',
      title: '長安夜守',
      poem: '從嵩山草叢到北斗星影，守過唐夜的十二盞燈。',
      condition: '完成「唐代」全部關卡',
      category: '篇章',
      icon: 'landmark',
      unlocked: eraDone('唐代'),
    },
    {
      id: 'era_qing',
      title: '燈火舊冊',
      poem: '一頁頁翻過舊時光陰，聽見鹽與影子輕聲應答。',
      condition: '完成「清代」全部關卡',
      category: '篇章',
      icon: 'scroll',
      unlocked: eraDone('清代'),
    },
    {
      id: 'era_modern',
      title: '霓虹微光',
      poem: '高樓與燈海太亮，幸好仍有一小塊月色沒有熄。',
      condition: '完成「現代」全部關卡',
      category: '篇章',
      icon: 'building',
      unlocked: eraDone('現代'),
    },
    {
      id: 'era_world',
      title: '四海同月',
      poem: '跨過不同的語言與海岸，抬頭望見的是同一道缺口。',
      condition: '完成「世界」全部關卡',
      category: '篇章',
      icon: 'globe',
      unlocked: eraDone('世界'),
    },
    {
      id: 'era_finale',
      title: '安心入睡',
      poem: '把該還的光還回去，今夜終於能枕著布包睡著。',
      condition: '完成「結局」全部關卡',
      category: '篇章',
      icon: 'sparkles',
      unlocked: eraDone('結局'),
    },
    {
      id: 'all_cards',
      title: '八萬二千戶',
      poem: '五十四張牌全數翻面，修月人的簽到單寫滿歸期。',
      condition: '完成全部 54 關',
      category: '篇章',
      icon: 'award',
      unlocked: EPISODES_DATA.every((e) => doneSet.has(e.ep)),
    },
  ];

  const treasureBadges: AchievementDef[] = treasures.map((t) => {
    const copy = TREASURE_COPY[t.name] ?? {
      badge: `${t.name}之印`,
      poem: `於第 ${t.ep} 關拾得的修月寶物。`,
    };
    return {
      id: `treasure_${t.ep}`,
      title: copy.badge,
      poem: copy.poem,
      condition: `完成第 ${t.ep} 關收集「${t.name}」`,
      category: '七寶',
      icon: 'gem',
      unlocked: t.collected,
    };
  });

  treasureBadges.push({
    id: 'all_treasures',
    title: '七寶齊備',
    poem: '玉、銀、琉璃、琥珀、瑪瑙、珊瑚、水精，重聚月輪之下。',
    condition: '收集全部七種修月寶物',
    category: '七寶',
    icon: 'sparkles',
    unlocked: allTreasuresDone,
  });

  const keepsakeBadges: AchievementDef[] = [
    {
      id: 'tea_10',
      title: '多倒一杯茶',
      poem: '對面的椅子空著，熱茶還是照舊斟了九分滿。',
      condition: '於第 10 關留下給對面的茶',
      category: '心痕',
      icon: 'cup',
      unlocked: input.placedTea10,
    },
    {
      id: 'palm_ink',
      title: '掌心留字',
      poem: '怕忘記的事不寫在紙上，輕輕記在自己左手心裡。',
      condition: '在「左手手心筆記」寫下文字',
      category: '心痕',
      icon: 'feather',
      unlocked: input.palmNote.trim().length > 0,
    },
    {
      id: 'rank_thinker',
      title: '月缺之問',
      poem: '集齊四張同點數的牌，靜靜回答那個一直懸著的問題。',
      condition: '在營火回答一次「月亮為什麼要缺？」',
      category: '心痕',
      icon: 'help',
      unlocked: Object.keys(input.rankAnswers).length > 0,
    },
    {
      id: 'ledger_rest',
      title: '石壓帳本',
      poem: '帳目不必再記，壓上一顆石頭，風吹也翻不動了。',
      condition: '抵達終章讓帳本永久合上',
      category: '心痕',
      icon: 'book',
      unlocked: input.ledgerClosedForever,
    },
  ];

  return [...chapterBadges, ...treasureBadges, ...keepsakeBadges];
}
