import type { EpisodeData } from './types';

export const RANK_PROMPTS: Record<string, string[]> = {
  A: ['缺一塊，海上就有光', '缺了，鹽才會苦', '壞了，要修'],
  '2': ['有縫，才長得出葉子', '忘了，才寫得出新的', '那是一扇門'],
  '3': ['掛在那裡，大家都看得到', '不缺的，沒有影子', '有人要付'],
  '4': ['圓的，是借來的', '會轉過身，才是真的', '缺一隻，看得更清楚'],
  '5': ['走了，也會回來', '家裡多一個', '有的，真的不回來了'],
  '6': ['好好說再見', '說出來，門才會開', '缺了，大家看得到'],
  '7': ['沒有人是滿的', '全是裂縫，還是亮的', '還沒長好，要等'],
  '8': ['有人會休息', '退了，才會再來', '有人在下面等'],
  '9': ['太亮了，就看不見', '過幾天就圓了', '半個月亮也能照路'],
  '10': ['它自己會回來', '一定有人不高興', '月亮也在閉眼睛'],
  J: ['大家讓一晚', '約好的', '有人這時候才睡得著'],
  Q: ['最暗那天開始養', '缺了，明天再補', '暗一點，才是月亮'],
  K: ['要有小潮，才能修', '一個人補，就會少', '不變，就不會天亮'],
};

export const EPISODES_DATA: EpisodeData[] = [
  {
    ep: 1, rank: 'A', suit: '♥', craft: '照', era: '唐代', title: '修月',
    location: '嵩山，天快黑', propType: 'mountain', playerRole: 'traveler',
    charCard: ['沈規', '管阿缺的前輩，灰衣高瘦，夾著帳本'], custom: true,
  },
  {
    ep: 2, rank: 'A', suit: '♠', craft: '藏', era: '唐代', title: '會修屋頂的人',
    location: '夜裡的道觀', propType: 'roof', playerRole: 'aque',
    charCard: ['侯道華', '會修屋頂的道士'],
    steps: [
      { type: 'talk', speaker: '沈規', text: '這根樑晚上會發光，是漏下來的月光。走近去看看吧。' },
      { type: 'interact', prompt: '按 E 打開樑上的黑盒子', speaker: '阿缺', text: '啊！光嚇得到處亂撞，瓦片都碎了！侯道華要我等一下！' },
      { type: 'craft', craft: '藏', prompt: '按住左鍵存思，請墨生輕輕安撫光團', speaker: '墨生', text: '別怕，先躲一下。是我藏的，我忘了。' },
      { type: 'interact', prompt: '按 E 拖開擋路的松枝', speaker: '侯道華', text: '樹枝擋到路了。光回家我也上去看看，斧頭留給你。', actionLabel: '帶走斧頭並在手心寫下「藏」' },
    ],
  },
  {
    ep: 3, rank: 'A', suit: '♣', craft: '借', era: '唐代', title: '紙月',
    location: '海邊小屋', propType: 'boat', playerRole: 'aque',
    charCard: ['七娘', '會剪月亮的老婆婆'], rule: '這裡借來一塊光，那裡就暗一塊。',
    steps: [
      { type: 'interact', prompt: '按 E 幫七娘把舊圓紙貼到牆上', speaker: '七娘', text: '月光可以借，要還。' },
      { type: 'craft', craft: '借', prompt: '對窗外長按左鍵存思借光，把紙月亮補圓', speaker: '阿缺', text: '再一點就圓了！屋裡亮得像白天……可是海上傳來咚、咚的敲船聲？' },
      { type: 'craft', craft: '借', prompt: '揭下紙月亮，存思把光引回海面救漁船', speaker: '字幕', text: '他親手把圓月亮變缺了。船回家了，紙上卻留著一彎怎麼倒都倒不出來。' },
    ],
  },
  {
    ep: 4, rank: 'A', suit: '♦', craft: '凝', era: '唐代', title: '月滿的鹽田',
    location: '沒有水的鹽田', propType: 'salt', playerRole: 'aque',
    charCard: ['鹽娘', '守鹽田的修月人'],
    steps: [
      { type: 'interact', prompt: '按 E 嚐一口地上的白霜', speaker: '阿缺', text: '不是雪，是鹽！而且月亮圓的時候是甜的！' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘長按左鍵存思凝住一粒甜鹽', speaker: '鹽娘', text: '想留住整片？你先等八天，握緊那粒鹽。' },
      { type: 'wait', seconds: 2.5, prompt: '放開所有按鍵等待八天過去……', speaker: '老人', text: '好苦啊……老伯，做皮衣就要苦鹽！我等月亮缺等好久了！' },
      { type: 'craft', craft: '凝', prompt: '鬆開手把最後一粒鹽還給月亮', speaker: '鹽娘', text: '慢慢來。草裡鑽出一隻白尾巴的小獸（朏朏），踩著腳印跟上來了。' },
    ],
  },
  {
    ep: 5, rank: '2', suit: '♣', craft: '借', era: '唐代', title: '砍不倒的桂樹',
    location: '月亮上', propType: 'tree', playerRole: 'aque',
    charCard: ['朏朏（ㄈㄟˇ ㄈㄟˇ）', '聞得出漏光的小獸'], treasure: '玉',
    steps: [
      { type: 'talk', speaker: '沈規', text: '今晚月亮缺人手，順著月光上去幫吳剛砍樹吧。天亮前要下來。' },
      { type: 'craft', craft: '借', prompt: '用「借」把月光招進斧頭，一斧砍下桂樹！', speaker: '阿缺', text: '差一點就斷了，樹卻又合起來……我借的光還在傷口裡！' },
      { type: 'interact', prompt: '按 E 讓朏朏聞傷口並摳下一塊「玉」', speaker: '吳剛', text: '大家補月亮就靠這些玉。原來，我沒有白砍。' },
      { type: 'craft', craft: '借', prompt: '把玉嵌進月亮缺口，用斧背輕敲三下（補上七寶之一：玉）', speaker: '沈規', text: '樹砍完了，就沒有玉了。你說呢？' },
    ],
  },
  {
    ep: 6, rank: '2', suit: '♥', craft: '照', era: '唐代', title: '銀色的橋',
    location: '皇宮和月亮上', propType: 'bridge', playerRole: 'aque',
    charCard: ['唐玄宗', '愛音樂的皇帝'],
    steps: [
      { type: 'interact', prompt: '按 E 躲在柱子後面記住月亮上的前半首歌', speaker: '阿缺', text: '是我們家的歌！可回宮後橋一段段不見，玄宗只記得半首……' },
      {
        type: 'choice',
        prompt: '下半首的拍子在心裡跳了出來，要開口嗎？',
        options: [
          { label: '摀嘴不說（不能說出去）', nextText: '阿缺用兩隻手緊緊摀住短了一截的袖子與嘴巴。' },
          { label: '試著張口哼出', retry: true, retryText: '沈規看你一眼，月亮上的事不能說出去！' },
        ],
      },
      { type: 'compose_melody', prompt: '用沈規的「照」照玄宗的背，依序點出 4 個影子的舞步寫成後半首新歌！' },
      { type: 'talk', speaker: '沈規', text: '他忘了，才寫得出新的。（這段曲子已存起，第 54 關片尾會再響起）' },
    ],
  },
  {
    ep: 7, rank: '2', suit: '♦', craft: '凝', era: '唐代', title: '被樹夾住的雷公',
    location: '沒下雨的村子和山上', propType: 'split_tree', playerRole: 'aque',
    charCard: ['雷公', '管打雷的神'],
    steps: [
      { type: 'interact', prompt: '按 E 用繩子把閃電劈開的老樹綁緊', speaker: '阿缺', text: '好好的樹我來補！……咦？聲音都不見了，樹裡面有人在喊！' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘「凝」一塊尖尖的鹽楔敲開樹縫', speaker: '雷公', text: '翅膀夾住了差點悶死！有急事叫我們五兄弟，老五脾氣大先別叫。' },
      { type: 'craft', craft: '借', prompt: '用「借」把山頂月光一塊塊搬到河面，請獨腳獸夔回家下雨', speaker: '字幕', text: '夔咚一聲跳進河裡，大雨落下來。卡一塊石頭在樹縫，長出了一片新葉子。' },
    ],
  },
  {
    ep: 8, rank: '2', suit: '♠', craft: '藏', era: '唐代', title: '差一筆的馬',
    location: '月光下的畫室', propType: 'window', playerRole: 'aque',
    charCard: ['韓幹', '很會畫馬的人'],
    steps: [
      { type: 'interact', prompt: '按 E 摸那匹有點跛的馬腳，手指沾了黑墨', speaker: '韓幹', text: '腳上我漏了一點黑。' },
      { type: 'craft', craft: '藏', prompt: '墨生把墨藏起來了！先靜下來「等雲走開」看看會怎樣', speaker: '字幕', text: '月光照過畫牆，完完整整的馬一匹都沒動，只有光從缺的那一點照進去，馬走出來了！' },
      {
        type: 'choice',
        prompt: '墨生把墨還給你了，要補上那一點嗎？',
        options: [
          { label: '放下筆（這一點，不補了）', nextText: '阿缺第一次肯讓一件事缺一點。月亮缺的地方，也是門嗎？' },
          { label: '補上那一點黑', retry: true, retryText: '補滿後馬動也不動，墨生默默把那一點擦掉：再想一下。' },
        ],
      },
    ],
  },
  {
    ep: 9, rank: '3', suit: '♣', craft: '借', era: '唐代', title: '取月的梯子',
    location: '全黑的街', propType: 'roof', playerRole: 'aque',
    charCard: ['周生', '用筷子搭梯取月亮的人'], rule: '借來的光，天亮前要還。不還，月亮就會碎。',
    steps: [
      { type: 'interact', prompt: '按 E 在全黑的街上牽著摸黑的老人過橋', speaker: '老人', text: '先生，月亮還在嗎？（周生答不出來）' },
      { type: 'craft', craft: '借', prompt: '雞叫聲逼近！長按左鍵用「借」分出一線光照亮筷子梯', speaker: '周生', text: '太黑了看不見路……我這就還回去！掛在那裡，大家都看得到。' },
    ],
  },
  {
    ep: 10, rank: '3', suit: '♦', craft: '凝', era: '唐代', title: '大好月色',
    location: '靠海的院子，滿月', propType: 'salt', playerRole: 'aque',
    charCard: ['滿先生', '以前也是修月人'], rule: '人的影子有好幾層，補一次月亮用掉一層。', npcModel: 'man',
    steps: [
      { type: 'craft', craft: '凝', prompt: '用鹽娘「凝」出一顆小珠子，它慢慢化開飛回天上', speaker: '滿先生', text: '我手裡這個不會暗也不會缺。想學嗎？' },
      { type: 'interact', prompt: '按 E 伸手靠近，低頭看他腳邊的地面', speaker: '沈規', text: '人的影子有好幾層，補一次月亮用掉一層。滿先生：我全用完了。' },
      {
        type: 'choice',
        prompt: '滿先生說「哪天月圓我再問你」後消失了。要在空地留一杯茶嗎？',
        options: [
          { label: '在空地放一杯茶', flag: 'placedTea10', nextText: '你放了一杯熱茶，幫鹽娘把甜鹽留一半給月缺的日子。' },
          { label: '直接走開', nextText: '雲越來越厚，你默默幫鹽娘把甜鹽留一半給月缺的日子。' },
        ],
      },
    ],
  },
  {
    ep: 11, rank: '3', suit: '♥', craft: '照', era: '唐代', title: '往蓬萊的船',
    location: '四種顏色的海', propType: 'boat', playerRole: 'aque',
    charCard: ['謝自然', '到處找好師父的道士'],
    steps: [
      { type: 'interact', prompt: '按 E 掌舵穿過黑、白、紅、黃四色霧海，低頭看水面', speaker: '阿缺', text: '等一下，這座仙山在水裡沒有倒影！' },
      { type: 'craft', craft: '照', prompt: '請沈規「照」仙山與謝自然', speaker: '沈規', text: '山是漏下來的月光。妳的影子背著柴，一直朝著出發的方向。' },
      { type: 'talk', speaker: '阿缺', text: '滿先生說可以教我……沈規，我還是跟你學。' },
    ],
  },
  {
    ep: 12, rank: '3', suit: '♠', craft: '藏', era: '唐代', title: '藏起來的北斗',
    location: '長安花園', propType: 'tree', playerRole: 'aque',
    charCard: ['一行', '會算星星的和尚'], rule: '光最多藏七天，藏的人先押一層影子，打開才還。', treasure: '白銀',
    steps: [
      { type: 'craft', craft: '藏', prompt: '把七頭發光小豬趕進甕裡，請墨生押一層影子蓋住！', speaker: '墨生', text: '最多只能藏七天。第四晚我悄悄搬到老槐樹下面了。' },
      { type: 'write_palm', defaultNote: '北斗最後一顆：老槐樹下面（七天內還）', prompt: '打開左手手心記下位置，第七晚去老槐樹下放回最後一顆！', speaker: '阿缺', text: '說好的我幫你記！墨生的影子整齊回到腳邊了。' },
      { type: 'craft', craft: '借', prompt: '拿甕底銀粉用自己的影子補上月亮裂縫（補上七寶之二：白銀）', speaker: '沈規', text: '讓他睡吧。一覺醒來，唐朝已經過完了。' },
    ],
  },
  {
    ep: 13, rank: '4', suit: '♣', craft: '借', era: '清代', title: '勞山道士',
    location: '清代山坡與道觀', propType: 'walls', playerRole: 'aque',
    charCard: ['王七', '上山學穿牆的徒弟'],
    steps: [
      { type: 'interact', prompt: '按 E 拉住從紙月亮裡走出來跳舞的美人', speaker: '阿缺', text: '嗒一聲變回一根筷子！原來牆穿得過去，靠的是借來的光！' },
      { type: 'craft', craft: '借', prompt: '推開高窗長按存思把紙月亮的光還回去', speaker: '沈規', text: '看到有人還光就知道是你醒了。紙背還留著一彎與被磨掉的名字……' },
    ],
  },
  {
    ep: 14, rank: '4', suit: '♥', craft: '照', era: '清代', title: '鏡中人',
    location: '下雪的書房', propType: 'mirror', playerRole: 'aque',
    charCard: ['劉赤水', '愛玩的書生'], rule: '你照見誰，誰也看見你。',
    steps: [
      { type: 'craft', craft: '照', prompt: '請沈規用燈「照」進小圓鏡裡', speaker: '沈規', text: '鏡子另一邊是下雪的山洞。她背過身去是在哭，不想讓你看見。' },
      { type: 'wait', seconds: 2.5, prompt: '換成劉赤水坐下來讀書，放開按鍵等她自己轉回來……', speaker: '阿缺', text: '那個冬天椅子沒有再空過。會轉過身的，才是真的。' },
    ],
  },
  {
    ep: 15, rank: '4', suit: '♠', craft: '藏', era: '清代', title: '會留影的鏡子',
    location: '春天的夜市', propType: 'mirror', playerRole: 'aque',
    charCard: ['馮生', '收集影子的人'],
    steps: [
      { type: 'interact', prompt: '按 E 聽馮生說「好看的樣子要留住」並攔住想敲破鏡子的衝動', speaker: '墨生', text: '破了影子就回不來了。鏡子最前面多了一個他自己，卻沒有在笑。' },
      { type: 'craft', craft: '藏', prompt: '帶馮生扶住鏡面長按存思，把影子一個個送回東西南北人家', speaker: '阿缺', text: '大叔笑得好開心，缺一顆牙的笑。留得住樣子，留不住人。' },
    ],
  },
  {
    ep: 16, rank: '4', suit: '♦', craft: '凝', era: '清代', title: '眼睛裡的小人',
    location: '枯了的花園', propType: 'window', playerRole: 'aque',
    charCard: ['方棟', '看不見的書生'], treasure: '琉璃',
    steps: [
      { type: 'wait', seconds: 2.2, prompt: '在他旁邊坐下先聽牆外的人說話……', speaker: '方棟', text: '以前我老盯著人看……那個人就是我。' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘接住眼淚與月光「凝」成一盞米粒小燈遞給眼睛裡的小人', speaker: '小人', text: '有燈了！這邊牆比較薄，我們自己敲開左眼這扇窗！' },
      { type: 'craft', craft: '借', prompt: '撿起掉下來的眼膜「琉璃」，用影子補上月亮裂縫（補上七寶之三：琉璃）', speaker: '方棟', text: '只治好左眼，我反而看得更清楚了。' },
    ],
  },
  {
    ep: 17, rank: '5', suit: '♥', craft: '照', era: '清代', title: '嫦娥',
    location: '蒙著黑布的大房子', propType: 'walls', playerRole: 'aque',
    charCard: ['嫦娥', '被罰到人間的仙女'],
    steps: [
      { type: 'craft', craft: '照', prompt: '請沈規「照」擋在門口的丈夫', speaker: '丈夫', text: '上次她走沒有說，我提著燈找了好幾年……' },
      { type: 'interact', prompt: '換成丈夫，按 E 慢慢一扇一扇打開六道鎖上的門', speaker: '丈夫', text: '你可以走。這次，我送你。' },
      { type: 'wait', seconds: 2.2, prompt: '放開雙手不拉住她，陪丈夫坐等初一過後她回來', speaker: '嫦娥', text: '門開著，我才回得來。每月初一回去上工，平時我住這裡。' },
    ],
  },
  {
    ep: 18, rank: '5', suit: '♦', craft: '凝', era: '清代', title: '摘下來的星星',
    location: '樂雲鶴家', propType: 'tablet', playerRole: 'aque',
    charCard: ['樂雲鶴', '摘了一顆星星的人'], rule: '光也有自己的心意，不一定肯回去。',
    steps: [
      { type: 'interact', prompt: '按 E 放開手陪小星星下朋友沒下完的棋', speaker: '鹽娘', text: '光也有自己的心意，每下一步它就暗一點。' },
      {
        type: 'choice',
        prompt: '用鹽娘的雙手放走外層月光，碰到最裡面那一點了：',
        options: [
          { label: '停手（留下就不能當星星了）', nextText: '最後那點光落進樂雲鶴妻子手心。幾年後孩子補上了最後一顆白子。鹽娘寫下：已還。' },
          { label: '繼續剝下去', retry: true, retryText: '它抖了一下，鹽娘輕輕收回手：留下來吧。' },
        ],
      },
    ],
  },
  {
    ep: 19, rank: '5', suit: '♣', craft: '借', era: '清代', title: '山上的城市',
    location: '天快亮的山頂', propType: 'city', playerRole: 'aque',
    charCard: ['阿順', '挑著全部家當搬家的人'],
    steps: [
      { type: 'interact', prompt: '按 E 幫阿順挑擔上山走進那座月光城門', speaker: '阿順', text: '進不去，走出來還是草！窗裡那是我娘！我幫她做好小棉鞋了！' },
      { type: 'craft', craft: '借', prompt: '起風城散了！長按左鍵「借」光照亮最後那扇豆大的窗，直到雞叫', speaker: '阿順', text: '留不住，也可以看完。（他把小棉鞋送給了趕早路鞋破的老婆婆）' },
    ],
  },
  {
    ep: 20, rank: '5', suit: '♠', craft: '藏', era: '清代', title: '琥珀眼睛的鴿子',
    location: '張公子的院子', propType: 'roof', playerRole: 'aque',
    charCard: ['張公子', '最愛鴿子的人'], treasure: '琥珀',
    steps: [
      {
        type: 'choice',
        prompt: '大官隨口想要他的鴿子，張公子拼命想喊：',
        options: [
          { label: '「不要！」', nextText: '嘴張開卻發不出聲音，最後還是交出去了……' },
          { label: '忍著遞出籠子', nextText: '大官隨手丟在後屋：鴿子不都一樣嗎？' },
        ],
      },
      { type: 'craft', craft: '藏', prompt: '請墨生把鴿子藏進手心帶出，鬆手看最後一支舞', speaker: '張公子', text: '這次喊出「不要送了」也來不及。眼睛裡的光落下一滴琥珀。' },
      { type: 'craft', craft: '借', prompt: '接過琥珀補上月亮裂縫（補上七寶之四：琥珀）', speaker: '阿缺', text: '有的，真的不回來了。在的時候，要好好看。' },
    ],
  },
  {
    ep: 21, rank: '6', suit: '♥', craft: '照', era: '清代', title: '月下的客人',
    location: '廣寒宮水晶地', propType: 'snow', playerRole: 'aque',
    charCard: ['白于玉', '月下來的客人'],
    steps: [
      { type: 'craft', craft: '照', prompt: '踩著響音的水晶地，請沈規「照」白于玉的影子', speaker: '白于玉', text: '影子背著行李……我要去很遠的地方上工，不能再來了。這位先生，你也有話沒說。' },
      { type: 'interact', prompt: '按 E 幫忙加熱水，讓兩位好朋友好好揮手道別', speaker: '阿缺', text: '沈規，你有什麼話沒說？（沈規把帳本夾緊，走得更快）' },
    ],
  },
  {
    ep: 22, rank: '6', suit: '♠', craft: '藏', era: '清代', title: '袖子裡的天地',
    location: '王府與道士袖中', propType: 'walls', playerRole: 'aque',
    charCard: ['鞏道人', '袖子裡有房間的道士'],
    steps: [
      { type: 'craft', craft: '藏', prompt: '牆上的字一提到「以後」就裂開！請墨生押一層影子按住七天', speaker: '墨生', text: '影子裡掉出一封沒寄出的信……這幾天去說出來吧。' },
      {
        type: 'choice',
        prompt: '魯王問秀才想要什麼，換成秀才回答：',
        options: [
          { label: '求王爺成全', forcedText: '不……不敢說。' },
          { label: '我想帶她走', forcedText: '不……不敢說。' },
        ],
      },
      { type: 'talk', speaker: '墨生', text: '女子自己喊出「我想回家」了。我也把給娘的信唸出來：娘，我很好，有朋友。' },
    ],
  },
  {
    ep: 23, rank: '6', suit: '♦', craft: '凝', era: '清代', title: '切牆如切豆腐',
    location: '村尾的小屋', propType: 'walls', playerRole: 'aque',
    charCard: ['霍桓與青娥', '撿到小鏟的人與關在屋裡的人'], rule: '光結成東西，就照不透。',
    steps: [
      { type: 'interact', prompt: '按 E 切開小屋的牆，結果越切長出越多道牆！', speaker: '鹽娘', text: '這把小鏟是我弄丟的，我怕人罵一直沒說。牆不是用切的。' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘把小鏟「凝」成一個圓圓的門環按在牆上', speaker: '鹽娘', text: '敲三下，退後等她自己開口。' },
      { type: 'wait', seconds: 2.5, prompt: '換成青娥，手指停在「我沒事」上不動，等它變成「我好累」……', speaker: '青娥', text: '……我好累。幫幫我。（門牆化成鹽散開，沈規腳邊卻咚一聲長出一道小牆）' },
    ],
  },
  {
    ep: 24, rank: '6', suit: '♣', craft: '借', era: '清代', title: '湖上的光球',
    location: '滿月的洞庭湖', propType: 'water', playerRole: 'aque',
    charCard: ['汪士秀', '划船找父親的人'], treasure: '瑪瑙',
    steps: [
      { type: 'interact', prompt: '按 E 踢出汪家先轉一圈再勾起來的那一腳', speaker: '老人', text: '這一腳是我們家的！……碰！球破了，湖面全黑！' },
      { type: 'craft', craft: '借', prompt: '浪一打路就斷！按下左上方剛出現的「幫我」鍵並存思鋪路！', speaker: '鹽娘', text: '力氣，也可以借！' },
      { type: 'craft', craft: '借', prompt: '送水怪舊皮球，用瑪瑙補月（補上七寶之五：瑪瑙）並聽沈規開口', speaker: '字幕', text: '沈規正要說出一件事，阿缺卻撐不住睡著了。這一睡，一百年。' },
    ],
  },
  {
    ep: 25, rank: '7', suit: '♥', craft: '照', era: '清代', title: '燈下的影子',
    location: '泉州造船屋', propType: 'window', playerRole: 'aque',
    charCard: ['阿水', '泉州造船的人'], rule: '影子最多九層。凝一次，也少一層。',
    steps: [
      { type: 'craft', craft: '照', prompt: '用沈規的燈「照」過整面牆看阿水的巨影，再不經意照向沈規', speaker: '阿水', text: '船上有孩子！我不弄沉它了。……先生，你的影子怎麼幾乎是空的？' },
      { type: 'talk', speaker: '沈規', text: '帳本攤開，沈規九個圈塗黑了八個！原來每一關簽到單上的「到」，都是沈規從第一天起替你上的工！' },
      { type: 'write_palm', defaultNote: '沈規：休息', prompt: '在帳本與手心寫下「休息」兩個字，今後簽到單由你親自簽「到」', speaker: '鹽娘', text: '在人間收光，也算上工。' },
    ],
  },
  {
    ep: 26, rank: '7', suit: '♠', craft: '藏', era: '清代', title: '窗紙上的人',
    location: '京城畫師書房', propType: 'window', playerRole: 'aque',
    charCard: ['張無念', '京城的畫師'],
    steps: [
      { type: 'interact', prompt: '按 E 沿著窗紙上女子的影子輪廓一筆描下來', speaker: '阿缺', text: '她不是來嚇人的，是在擺姿勢想要你畫她！' },
      { type: 'craft', craft: '藏', prompt: '月亮快下山了！請墨生「藏」住最後一點月光讓畫師畫完', speaker: '窗外', text: '寫下名字就不用藏了……「我叫亭亭」。' },
    ],
  },
  {
    ep: 27, rank: '7', suit: '♣', craft: '借', era: '清代', title: '每夜發光的碎鏡',
    location: '起霧的村子', propType: 'mirror', playerRole: 'aque',
    charCard: ['阿豆', '沒分到鏡子的孩子'],
    steps: [
      { type: 'interact', prompt: '按 E 敲門向十六戶人家討回發光碎鏡', speaker: '村人', text: '別人還我就還……起大霧了，阿豆在霧裡走丟了！天上沒光可借！' },
      { type: 'craft', craft: '借', prompt: '老婆婆開門捧出鏡子，長按存思將各家碎片連成一條光路救出阿豆', speaker: '阿缺', text: '全是裂縫，還是亮的。原來不用一個人搬。' },
    ],
  },
  {
    ep: 28, rank: '7', suit: '♦', craft: '凝', era: '清代', title: '石壁上的兩個影子',
    location: '哈密的雪山', propType: 'snow', playerRole: 'aque',
    charCard: ['老狐', '自己蓋房子的狐狸'],
    steps: [
      { type: 'craft', craft: '凝', prompt: '請鹽娘試著捏出石壁上兩個巨影的樣子', speaker: '鹽娘', text: '你看，怎麼捏都像我。我一急，就不是它們了。再等一百多年吧。' },
      { type: 'wait', seconds: 2.5, prompt: '沈規影子長回六層上去了。你變身兩個石人，放開按鍵為睡著的阿缺遮陽擋雪兩百年……', speaker: '石人', text: '你醒了，我們等你好久。山下路燈亮起，阿缺醒來已是現代。' },
    ],
  },
  {
    ep: 29, rank: '8', suit: '♥', craft: '照', era: '現代', title: '九個影子',
    location: '台北深夜辦公樓', propType: 'city_lights', playerRole: 'aque',
    charCard: ['阿亮', '修路燈的人'], rule: '燈太多，九層影子會拆開。',
    steps: [
      { type: 'craft', craft: '照', prompt: '加班的人九層影子各自忙！請沈規「照」出一排，朏朏拖出桌下第九個', speaker: '加班的人', text: '……我也好想睡。燈亮著，我以為還沒做完。' },
      { type: 'toggle_lights', count: 3, prompt: '點按關閉室內檯燈與電腦，最後換阿亮關掉窗外路燈', speaker: '阿亮', text: '修了十年，第一次關燈。路要亮，睡覺的窗不用。' },
    ],
  },
  {
    ep: 30, rank: '8', suit: '♣', craft: '借', era: '現代', title: '倒過來的塔影',
    location: '上海的江邊', propType: 'tower', playerRole: 'aque',
    charCard: ['高師傅', '蓋樓想看海的人'],
    steps: [
      { type: 'interact', prompt: '按 E 幫高師傅再疊一層磚看海，對面樓卻也高了一層', speaker: '老人', text: '扶樓沒用，是江面太亮把海的影子擋住了。' },
      { type: 'craft', craft: '借', prompt: '長按存思用「借」抽走江面的光（拿阿亮安全帽接住！），讓海退後再漲潮回來', speaker: '阿缺', text: '這次我要的就是暗！退了才會再來，原來海也會休息。' },
    ],
  },
  {
    ep: 31, rank: '8', suit: '♠', craft: '藏', era: '現代', title: '護花的旗子',
    location: '高雄旗津窄巷', propType: 'neon', playerRole: 'aque',
    charCard: ['石阿措', '石榴花變的人'],
    steps: [
      { type: 'wait', seconds: 2.0, prompt: '停下來不再幫阿婆一直搬花盆，才聽得見石阿措說話……', speaker: '石阿措', text: '不是救我們，救她！花掉了會再開，她倒了誰澆水？' },
      {
        type: 'choice',
        prompt: '用墨生在阿亮紅旗畫日月五星，要插在巷子哪一邊？',
        options: [
          { label: '護住東邊院子', nextText: '墨生用「藏」穩住半個院子，風走後阿婆摸到了一粒新花苞！' },
          { label: '護住西邊院子', nextText: '墨生用「藏」穩住半個院子，風走後阿婆摸到了一粒新花苞！' },
        ],
      },
    ],
  },
  {
    ep: 32, rank: '8', suit: '♦', craft: '凝', era: '現代', title: '停不下來的船',
    location: '香港海邊與天上', propType: 'boat', playerRole: 'aque',
    charCard: ['海秋', '在天上撐船的人'], rule: '一個時代，只收一個徒弟，要先立誓。', treasure: '珊瑚',
    steps: [
      { type: 'craft', craft: '凝', prompt: '大家在船上快睡著了！請鹽娘搓一條鹽繩丟給下面的阿亮綁路燈', speaker: '阿亮', text: '接到了！你們兩個，下來吃月餅！' },
      { type: 'craft', craft: '借', prompt: '結成的紅珊瑚補上月亮裂縫（補上七寶之六：珊瑚）', speaker: '阿亮', text: '借了，天亮前還。（沈規帳本多了一頁，多了第五個音）' },
    ],
  },
  {
    ep: 33, rank: '9', suit: '♣', craft: '借', era: '現代', title: '井裡的金兔',
    location: '台南的小巷', propType: 'water', playerRole: 'aliang',
    charCard: ['坤叔', '要填井的人'],
    steps: [
      { type: 'toggle_lights', count: 1, prompt: '（你現在控制阿亮）關掉強光工作燈，蹲下來等怕黑的小兔子靠近', speaker: '阿亮', text: '我不抓你。你的光借我一個晚上，借了天亮前還。' },
      { type: 'craft', craft: '借', prompt: '招走牠身上的光抱住發抖的小灰兔，讓黑黑的井水映出月亮！', speaker: '坤叔', text: '不填了，鐵蓋中間留一個看得見月亮的洞。' },
    ],
  },
  {
    ep: 34, rank: '9', suit: '♠', craft: '藏', era: '現代', title: '地底的雞叫',
    location: '西安地鐵隧道', propType: 'walls', playerRole: 'aque',
    charCard: ['小乙', '怕黑的地鐵工人'],
    steps: [
      { type: 'toggle_lights', count: 2, prompt: '翻過來是唐朝的街！井底刺眼的光正是我們的燈，關掉它！', speaker: '小乙', text: '墨生把手伸進縫裡……對面握住了！是熱的！' },
      { type: 'craft', craft: '藏', prompt: '兩邊約好各讓一尺，請墨生「藏」住縫隙七天（寫 7 在手心）', speaker: '阿缺', text: '第七天揭開：他們那邊早安，我們這邊天才剛黑。' },
    ],
  },
  {
    ep: 35, rank: '9', suit: '♦', craft: '凝', era: '現代', title: '吃光的蝦蟆',
    location: '新加坡住家大樓', propType: 'city_lights', playerRole: 'aque',
    charCard: ['荳荳', '沒看過黑的小孩'],
    steps: [
      { type: 'wait', seconds: 3.0, prompt: '蝦蟆舔走了全城的燈！什麼都別按，靜靜數 1 到 7 等眼睛適應黑夜……', speaker: '鹽娘', text: '數到七，滿天星星都出現了！' },
      { type: 'craft', craft: '凝', prompt: '蝦蟆以為月亮瘦了餓了！請鹽娘幫牠把光「凝」成小鹽打嗝還回窗戶', speaker: '荳荳', text: '它沒有餓，過幾天就圓了。今天，不用開燈。' },
    ],
  },
  {
    ep: 36, rank: '9', suit: '♥', craft: '照', era: '現代', title: '尋偃月子',
    location: '廣州江邊高樓', propType: 'tower', playerRole: 'aque',
    charCard: ['許碏', '尋偃月子一千年的人'], treasure: '水精', npcModel: 'man',
    steps: [
      { type: 'interact', prompt: '按 E 當年輕的許碏，跟提著半個月亮的年輕工匠「偃月子」下山', speaker: '許碏', text: '我找了他一千年！可滿先生說這裡沒有這個人，把樓照得太白了！' },
      { type: 'wait', seconds: 1.8, prompt: '雲遮住月亮全黑了，紙月亮背面磨掉的三個字自己浮出來了……', speaker: '沈規', text: '「偃月子」。阿缺，自己提我這盞燈照向他！你照見他，他也看見你。' },
      { type: 'craft', craft: '照', prompt: '自己拿沈規的燈調到最小「照」出滿先生，叫他的名字！', speaker: '滿先生', text: '……在。（許碏塞給他一朵花）那個名字，我不要了。' },
      { type: 'craft', craft: '借', prompt: '牆字化成水精補上月亮裂縫（七種寶全到齊！）', speaker: '沈規', text: '他以前不怕黑的，等他自己告訴你。' },
    ],
  },
  {
    ep: 37, rank: '10', suit: '♥', craft: '照', era: '現代', title: '拜月的黑狐',
    location: '天津老樓頂與海邊', propType: 'neon', playerRole: 'aque',
    charCard: ['黑狐與老周', '每晚拜湯圓廣告燈的狐狸'],
    steps: [
      { type: 'craft', craft: '照', prompt: '請沈規「照」黑狐，看清牠只是在找城裡被高樓擋住的最圓月亮', speaker: '黑狐', text: '我不拜，隔天它就不亮了！我不敢睡！' },
      { type: 'wait', seconds: 2.2, prompt: '把手掌墊在牠額頭下托住，再到海邊陪牠安靜坐著看缺了一角的月亮', speaker: '阿缺', text: '你看，它自己會亮。月光漏到海那邊去了，阿亮留在這顧現代的燈！' },
    ],
  },
  {
    ep: 38, rank: '10', suit: '♦', craft: '凝', era: '世界', title: '金錐',
    location: '韓國慶州山腳', propType: 'temple', playerRole: 'aque',
    charCard: ['金婆婆', '慶州的修月人'],
    steps: [
      { type: 'interact', prompt: '按 E 當弟弟敲出滿桌菜和金山，吃了卻更餓', speaker: '鹽娘', text: '都是月光結成的，沒有味道。扮家家酒玩完要還的。' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘抹光進石縫，一個晚上才凝出「一顆吃得飽的真鹽」', speaker: '金婆婆', text: '前陣子有個沒有影子的人也來借錐子。對了，小孩問你想要什麼？' },
      { type: 'wish_input', prompt: '寫下此刻阿缺心裡的一個願望（第 54 關會輕輕出現一次）：' },
    ],
  },
  {
    ep: 39, rank: '10', suit: '♣', craft: '借', era: '世界', title: '不肯讓河變平的龍',
    location: '越南北邊急流', propType: 'water', playerRole: 'aque',
    charCard: ['灘姐', '不肯讓河變平的龍'], noHint: true,
    steps: [
      { type: 'craft', craft: '借', prompt: '連續幾晚向山谷借光把急流蓋平，船員高興鼓掌', speaker: '灘姐', text: '別的浪都聽你的，我不答應！你去看看岸邊空掉的竹簍。' },
      { type: 'talk', speaker: '沈規', text: '兩邊都有道理，選哪一邊都有人吃虧。帳本上沒有寫（無提示、無朏朏）。' },
      {
        type: 'choice',
        prompt: '今晚又要借光蓋平河面了，你決定：',
        options: [
          { label: '照樣蓋平河面（明日再問）', retry: true, retryText: '大船過去了，山谷裡的人舉著火把摸黑走，竹簍依舊空著。' },
          { label: '掀開月光被子，把光還回去', nextText: '阿缺走到船老闆面前說：對不起，是我決定的。船老闆一直怪你（第 54 關他還在生氣）。' },
        ],
      },
    ],
  },
  {
    ep: 40, rank: '10', suit: '♠', craft: '藏', era: '世界', title: '海裡的兩個太陽',
    location: '菲律賓的夜海', propType: 'zhulong', playerRole: 'aque',
    charCard: ['燭龍', '睜眼天亮、閉眼天黑的神'],
    steps: [
      { type: 'interact', prompt: '按 E 趁牠快閉眼變暗時划小船靠近', speaker: '燭龍', text: '不能閉……每到月圓就有個沒影子的人來借我的眼睛，要造不會暗的月亮。' },
      { type: 'craft', craft: '藏', prompt: '大家放下鍋蓋改用哼歌的！請墨生趁牠呼氣時把眼皮輕輕藏起來七天', speaker: '阿缺', text: '他再來你可以說不借！月亮缺的時候，是不是也在閉眼睛？（一片花瓣漂過水面）' },
    ],
  },
  {
    ep: 41, rank: 'J', suit: '♣', craft: '借', era: '世界', title: '河裡的金馬',
    location: '中亞乾涸河床', propType: 'water', playerRole: 'aque',
    charCard: ['古麗', '管水的人'],
    steps: [
      { type: 'craft', craft: '借', prompt: '把月光倒進乾河床往上游飛，看見水都分流進農田裡', speaker: '古麗', text: '水是大家輪流借的，一家一個晚上。可木牌少了一塊……沒有「河」的晚上！' },
      { type: 'interact', prompt: '按 E 在空白木牌畫馬掛最前面，關上水門迎回金馬', speaker: '阿缺', text: '大家讓一晚，河就回來了。' },
    ],
  },
  {
    ep: 42, rank: 'J', suit: '♠', craft: '藏', era: '世界', title: '報平安的鴿子',
    location: '一座老港口', propType: 'boat', playerRole: 'pigeon',
    charCard: ['薩利姆', '點燈的老船長'],
    steps: [
      { type: 'interact', prompt: '（當迷路的灰鴿子）按 E 在過度刺眼的月色裡繞圈', speaker: '墨生', text: '不是燈太暗，是這兩個月圓夜亮得不對勁。' },
      { type: 'craft', craft: '藏', prompt: '請墨生揭一層影子鋪一條窄窄的黑路通往油燈（押一天）', speaker: '薩利姆', text: '管子是空的，但牠到了就是平安！月亮休息時，我們點燈代班。' },
    ],
  },
  {
    ep: 43, rank: 'J', suit: '♥', craft: '照', era: '世界', title: '最早的月亮帳本',
    location: '巴比倫古城旁', propType: 'tablet', playerRole: 'aque',
    charCard: ['伊丁', '巴比倫記月亮的人'], noHint: true,
    steps: [
      { type: 'craft', craft: '照', prompt: '月亮蝕黑一塊且毫無裂縫！請沈規「照」牆上幾千年前的泥板', speaker: '伊丁', text: '第七天半個、第十五天全圓，連變小也寫好了。今晚會暗，早就排好了。' },
      { type: 'wait', seconds: 2.5, prompt: '放下修月鎚子，坐下來跟大家點火把等它亮回來（西邊閃過一顆會熄的小光）……', speaker: '阿缺', text: '缺，是約好的！……等一下，是跟誰約好的？（寫進手心留到第 54 關）' },
    ],
  },
  {
    ep: 44, rank: 'J', suit: '♦', craft: '凝', era: '世界', title: '怕影子的犀牛',
    location: '肯亞草原，滿月', propType: 'salt', playerRole: 'rhino',
    charCard: ['巴拉卡', '守夜的護衛員'],
    steps: [
      { type: 'interact', prompt: '（你現在是口渴的犀牛）按 E 低頭喝水卻看見背後多了一個長影嚇跑', speaker: '巴拉卡', text: '這幾個月特別亮，牠怕偷獵者順著影子找來。' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘「凝」一層鹽霜蓋住水面，聞聞背後那個六年來每天都在的味道', speaker: '巴拉卡', text: '後面那個是我。缺的晚上，牠才睡得最香。' },
    ],
  },
  {
    ep: 45, rank: 'Q', suit: '♥', craft: '照', era: '世界', title: '月神變瘦了',
    location: '印度西岸沙灘', propType: 'water', playerRole: 'aque',
    charCard: ['月神蘇摩', '月亮自己'],
    steps: [
      { type: 'craft', craft: '照', prompt: '用沈規的小燈照天上，照出二十七扇等他回家的星窗', speaker: '月神', text: '詛咒說出去收不回來……先讓我缺著，最暗這天進海裡我就開始養了。' },
      { type: 'interact', prompt: '按 E 提燈籠陪月神一晚敲一扇不同的窗，看他一晚一晚胖回來', speaker: '月神', text: '也有人勸我不再瘦，我沒答應，還有人在等我。明天我要去接兒子了。' },
    ],
  },
  {
    ep: 46, rank: 'Q', suit: '♣', craft: '借', era: '世界', title: '借來的十六年',
    location: '印度俱盧之野', propType: 'tablet', playerRole: 'aque',
    charCard: ['激昂', '月神借給人間十六年的兒子'], rule: '月光記得每一個晚上，所以走得回去。',
    steps: [
      { type: 'craft', craft: '借', prompt: '大戰這天期限到了！用「借」把月光往西堆，把太陽停住多拖幾天！', speaker: '激昂', text: '我知道是今天。月亮圓我就跟爸爸說話，十六年一天都沒少用。' },
      {
        type: 'choice',
        prompt: '激昂準備走進火把陣裡了，你決定：',
        options: [
          { label: '放開月光，把天還給晚上', nextText: '月神牽著激昂慢慢走出來。阿缺握住沈規的手寫完「還」：短，不是白借。' },
        ],
      },
    ],
  },
  {
    ep: 47, rank: 'Q', suit: '♦', craft: '凝', era: '世界', title: '山頂上的觀戰人',
    location: '俱盧之野山頂', propType: 'temple', playerRole: 'aque',
    charCard: ['巴巴里迦', '在山頂看完整場大戰的人'],
    steps: [
      { type: 'interact', prompt: '按 E 試著幫快輸的那一邊點油燈——怎麼幫最後兩邊都熄了', speaker: '巴巴里迦', text: '我一出手兩邊都會倒光，所以我改用看的。只看見一個帶月亮的身影。' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘只補月亮上標著「今天」的那一道縫，別的先不碰', speaker: '巴巴里迦', text: '今天的補了嗎？那就好，明天再補。（忽然，月亮上的兔子跑了！）' },
    ],
  },
  {
    ep: 48, rank: 'Q', suit: '♠', craft: '藏', era: '世界', title: '臉上有兔子的月亮',
    location: '墨西哥高原', propType: 'pyramid', playerRole: 'aque',
    charCard: ['特庫希斯特卡特爾', '退了四次的太陽'], rule: '誰藏東西，誰就會忘，所以要有人替你記。',
    steps: [
      { type: 'craft', craft: '藏', prompt: '兩個太陽一樣亮！第一次自己「藏」起整個第二太陽（隨即急忙拉開）', speaker: '墨生', text: '不用全部蓋住！折一個小角就好。兔子鑽進去睡，被神往他臉上一丟！' },
      { type: 'talk', speaker: '阿缺', text: '暗一點，你才是月亮！眾神說要有人全部給出去，我問「能不能大家各出一點？」' },
      { type: 'interact', prompt: '按 E 看手心——字自己不見了！快去問墨生你剛才藏了什麼', speaker: '墨生', text: '誰藏東西誰就會忘。你剛剛藏的，是一隻兔子。' },
    ],
  },
  {
    ep: 49, rank: 'K', suit: '♣', craft: '借', era: '世界', title: '沉下去的圓環',
    location: '亞特蘭提斯', propType: 'temple', playerRole: 'aque',
    charCard: ['阿特拉斯', '十位國王的大哥'],
    steps: [
      { type: 'interact', prompt: '按 E 偷看熄火審判的十位國王，個個舉手卻互指「你先」', speaker: '老石匠', text: '我等小潮等了一百天。剩最後一塊石頭時大地震來了！' },
      { type: 'craft', craft: '借', prompt: '任務永遠停在「還差 1 塊」！把最後石頭塞進布包，用十盆光鋪海路救人！', speaker: '沈規', text: '一個都沒少。把沒用到的石頭放頭邊睡一晚吧，他沒有寫完。' },
    ],
  },
  {
    ep: 50, rank: 'K', suit: '♥', craft: '照', era: '世界', title: '碎掉的眼睛',
    location: '埃及丹德拉神廟', propType: 'temple', playerRole: 'shengui',
    charCard: ['托特', '算日子的神'],
    steps: [
      { type: 'interact', prompt: '（你現在控制沈規）按 E 撿起階梯上十四片碎片放上天，怎麼排總掉一片！', speaker: '阿缺', text: '我幫你！沈規：不用，我自己來。' },
      { type: 'craft', craft: '照', prompt: '舉燈「照」進少掉的那個洞，看見托特贏走了一點月光做成五天', speaker: '托特', text: '一個人補就會少。十四位神一人一片，十五天剛剛好！' },
      { type: 'talk', speaker: '沈規', text: '他把帳本和筆放到阿缺手上：今天你幫我記。帳上寫著「沈規，今天休息」。' },
    ],
  },
  {
    ep: 51, rank: 'K', suit: '♦', craft: '凝', era: '世界', title: '睡不醒的牧羊人',
    location: '希臘拉特摩斯山', propType: 'snow', playerRole: 'aque',
    charCard: ['恩底彌翁', '時間被凝住的牧羊人'],
    steps: [
      { type: 'interact', prompt: '按 E 接過鹽娘的鹽魚看一圈：不會壞，可也不會再游了', speaker: '塞勒涅', text: '他每晚醒來都問天亮了嗎，是我不肯走，怕他變老。' },
      { type: 'craft', craft: '凝', prompt: '請鹽娘「凝」一粒鹽打開他的手，換女神往後退一步', speaker: '恩底彌翁', text: '我長白頭髮了！天亮了……不變，原來就是不會天亮。' },
    ],
  },
  {
    ep: 52, rank: 'K', suit: '♠', craft: '藏', era: '世界', title: '追月亮的狼',
    location: '冰島的冬天與天上', propType: 'snow', playerRole: 'aque',
    charCard: ['希烏基和碧爾', '北歐的修月人'],
    steps: [
      { type: 'interact', prompt: '按 E 幫兩個孩子在月亮後面用力推——月亮太圓卡住了！巨狼哈提逼近！', speaker: '墨生', text: '都沒壞怎麼修？太圓了。少一個角，才會動。' },
      { type: 'craft', craft: '藏', prompt: '請墨生揭一層影子「藏」住月亮一角，踩著光路在狼前滑行奔跑！', speaker: '沈規', text: '停下來就是在等狼。看極遠的南邊那片沒有雲的沙漠，裂開了一條紅光……' },
    ],
  },
  {
    ep: 53, rank: '小鬼', suit: '★', craft: '四工', era: '結局', title: '不落的滿月',
    location: '智利沙漠，滿月', propType: 'zhulong', playerRole: 'aque',
    charCard: ['滿先生', '以前也是修月人'], npcModel: 'man',
    steps: [
      { type: 'talk', speaker: '燭龍', text: '腳下紅褐色山脊在呼吸！滿先生用白光捲起燭龍眼皮：這次我不借！滿先生：對不起。' },
      {
        type: 'choice',
        prompt: '滿先生背對著你站在沙丘上（與序章一模一樣）：讓它永遠圓，好不好？',
        options: [
          { label: '好', unclickable: true },
          { label: '不好', unclickable: true },
        ],
      },
      { type: 'interact', prompt: '假月亮升起！按 E 四個人輪流瘋狂補月，直到帳本四排圈只剩最後一圈！', speaker: '字幕', text: '洞小了一點又裂得更大……四個人，都只剩最後一層影子了！' },
      { type: 'interact', prompt: '按 E 硬是去揭最後一層！', speaker: '滿先生', text: '（滿先生死死抓住你的手腕，袖子掉出一朵乾花！）別用最後一層！' },
      { type: 'interact', prompt: '（換你扮演年輕偃月子）按 E 用掉最後一層影子，看自己消失並按喊沒人聽見', speaker: '滿先生', text: '影子用光，月亮一暗我就不見了。半個月亮我不想再當了！' },
      { type: 'help_call', prompt: '三個人也只剩一層！點擊下方按鈕對空曠沙漠大喊直到遠處傳來回應！', speaker: '很遠的聲音', text: '聽到啦！！（沙丘後面冒出一頂黃色安全帽——是阿亮！）' },
    ],
  },
  {
    ep: 54, rank: '大鬼', suit: '☾', craft: '眾人', era: '結局', title: '八萬二千戶',
    location: '沙漠・全世界・嵩山', propType: 'globe_finale', playerRole: 'aque',
    charCard: ['阿缺', '八萬二千戶裡的一戶'], noHint: true,
    steps: [
      { type: 'interact', prompt: '54-1～54-3：按 E 接過各地故人後代的影子（皮衣、棉鞋、舊皮球、碎鏡與寫下「要還」的船老闆）', speaker: '船老闆', text: '我還在生氣。借你！' },
      { type: 'write_palm', defaultNote: '阿缺（我在這）', prompt: '54-2：沈規把帳本攤在石頭上，寫下你自己的那一筆吧！', speaker: '大家', text: '我先！我先！' },
      { type: 'globe_snow', prompt: '54-4：張開手放飛黑色的雪！聽全世界收進牌裡的音一起大合唱！' },
      { type: 'craft', craft: '照', prompt: '54-5 (1/4)：無提示，請沈規用「照」找出每一條裂縫' },
      { type: 'craft', craft: '凝', prompt: '54-5 (2/4)：請鹽娘用「凝」接住黑雪結成銀白碎片' },
      { type: 'craft', craft: '藏', prompt: '54-5 (3/4)：請墨生用十根黑手指「藏」進縫裡' },
      { type: 'craft', craft: '借', prompt: '54-5 (4/4)：用侯道華的斧頭背「叮、叮、叮」輕敲補好月亮！', speaker: '阿缺', text: '手心「是跟誰約好的？」淡掉了……是跟每個抬頭看月亮的人約好的！' },
      { type: 'interact', prompt: '54-6～54-7：化身偃月子，按 E 還掉紙月亮最後一彎、解開燭龍眼皮並插回許碏頭上的花', speaker: '許碏', text: '偃月子你還在？（腳邊多了一條細細的黑線影子）嗯，我還在。' },
      { type: 'toggle_lights', count: 2, prompt: '54-8：換成阿亮把城市的路燈調低只照馬路，每一盞旁都看得見月亮', speaker: '阿亮', text: '燈，照路就好。' },
      { type: 'ending_sleep', prompt: '54-9：用第 49 關的石頭壓住帳本。沈規問「月亮為什麼要缺？」——十三句話全淡掉了……' },
    ],
  },
];
