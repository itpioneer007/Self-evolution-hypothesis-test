/*
 * 词表基线：湘少版四年级上册官方词表，全册 172 条。
 * 来源是国家中小学智慧教育平台电子教材书末 Word List（第 71–74 页），逐页录入。
 * req 字段：write = 黑体，要求听、说、读、写；read = 蓝体，只作认读要求。
 * page 是教材印刷页码，单元归属由该页码落在哪个单元推出（各单元起始页已核对）。
 * 只做「真值」，不参与出题；textbook.js 才是出题用的超集。
 */
(function (root) {
  const SHT = (root.SHT = root.SHT || {});

  const META = {
    bookId: 'COURSE-G4A',
    publisher: '湖南少年儿童出版社',
    edition: '湘少版四年级上册（义务教育教科书·英语）',
    printing: '2025 年 7 月第 1 版  2025 年 7 月第 1 次印刷',
    isbn: '978-7-5562-7665-3',
    approved: '2024 国家教材委员会专家委员会审核通过（旧版为 2012/2013 教育部审定、12 单元，勿混用）',
    units: 10,
    wordCount: 172,
    writeCount: 126,
    readCount: 46,
    source: '国家中小学智慧教育平台 电子教材 湘少版四年级上册（书末 Word List，第 71–74 页）',
    sourceUrl: 'https://basic.smartedu.cn/tchMaterial',
    resourceId: '047804b0-099d-404c-bb0d-3e03d22aac75',
    method: '从官方 PDF 原文（书末 Word List，第 71–74 页）抽文字层逐条核对，保留黑体/蓝体要求与印刷页码',
    ipaNote: '音标不由教材提供：原 111 词沿用三份教师整理表，其余为本项目补注，待复核',
    checkedAt: '2026-12-04',
    status: '已与官方 PDF 原文全量核对：172 条全部命中、无漏收；PDF 存于 docs/textbooks/，不入库'
  };

  // 教材词表比官方词表少的条目；为空表示覆盖完整
  const KNOWN_GAPS = [];

  const UNITS = [
    { id: 'U1', words: [
      { en: 'and', zh: '和；又；与', pos: 'conj.', ipa: 'ənd', req: 'write', page: 1 },
      { en: 'classroom', zh: '教室', pos: 'n.', ipa: 'ˈklæsruːm', req: 'write', page: 1 },
      { en: 'eat', zh: '吃', pos: 'v.', ipa: 'iːt', req: 'write', page: 1 },
      { en: 'grade', zh: '年级', pos: 'n.', ipa: 'ɡreɪd', req: 'read', page: 1 },
      { en: 'library', zh: '图书馆', pos: 'n.', ipa: 'ˈlaɪbrəri', req: 'write', page: 1 },
      { en: 'lunchtime', zh: '午餐时间', pos: 'n.', ipa: 'ˈlʌntʃtaɪm', req: 'read', page: 1 },
      { en: 'playground', zh: '操场', pos: 'n.', ipa: 'ˈpleɪɡraʊnd', req: 'write', page: 1 },
      { en: 'art', zh: '美术；艺术', pos: 'n.', ipa: 'ɑːrt', req: 'write', page: 2 },
      { en: 'computer', zh: '电脑；计算机', pos: 'n.', ipa: 'kəmˈpjuːtər', req: 'write', page: 2 },
      { en: 'music', zh: '音乐', pos: 'n.', ipa: 'ˈmjuːzɪk', req: 'write', page: 2 },
      { en: 'office', zh: '办公室', pos: 'n.', ipa: 'ˈɑːfɪs', req: 'read', page: 2 },
      { en: 'room', zh: '房间；室', pos: 'n.', ipa: 'ruːm', req: 'write', page: 2 },
      { en: 'desk', zh: '书桌；办公桌', pos: 'n.', ipa: 'desk', req: 'write', page: 3 },
      { en: 'a lot of', zh: '许多', pos: 'phr.', ipa: 'əˈlɑːt əv', req: 'write', page: 4 },
      { en: 'canteen', zh: '餐厅；食堂', pos: 'n.', ipa: 'kænˈtiːn', req: 'read', page: 4 },
      { en: 'class', zh: '（一节）课；上课时间', pos: 'n.', ipa: 'klæs', req: 'write', page: 4 },
      { en: 'fun', zh: '乐趣', pos: 'n.', ipa: 'fʌn', req: 'read', page: 4 },
      { en: 'lunch', zh: '午餐', pos: 'n.', ipa: 'lʌntʃ', req: 'write', page: 4 },
      { en: 'of', zh: '……的', pos: 'prep.', ipa: 'əv', req: 'write', page: 4 },
      { en: 'on', zh: '在……上面', pos: 'prep.', ipa: 'ɑːn', req: 'write', page: 4 },
      { en: 'read', zh: '阅读；读', pos: 'v.', ipa: 'riːd', req: 'write', page: 4 },
      { en: 'story', zh: '故事', pos: 'n.', ipa: 'ˈstɔːri', req: 'write', page: 4 },
      { en: 'together', zh: '一起', pos: 'adv.', ipa: 'təˈɡeðər', req: 'read', page: 4 },
      { en: 'colour', zh: '给……上色', pos: 'v./n.', ipa: 'ˈkʌlər', req: 'write', page: 5 },
      { en: 'garden', zh: '花园', pos: 'n.', ipa: 'ˈɡɑːrdn', req: 'write', page: 5 },
      { en: 'lion', zh: '狮子', pos: 'n.', ipa: 'ˈlaɪən', req: 'write', page: 5 }
    ] },
    { id: 'U2', words: [
      { en: 'alarm clock', zh: '闹钟', pos: 'phr.', ipa: 'əˈlɑːrm klɑːk', req: 'read', page: 6 },
      { en: 'at', zh: '在；向', pos: 'prep.', ipa: 'æt', req: 'write', page: 6 },
      { en: 'breakfast', zh: '早餐', pos: 'n.', ipa: 'ˈbrekfəst', req: 'write', page: 6 },
      { en: 'early', zh: '早的；早地', pos: 'adj./adv.', ipa: 'ˈɜːrli', req: 'write', page: 6 },
      { en: 'get up', zh: '起床', pos: 'phr.', ipa: 'ˈɡet ʌp', req: 'write', page: 6 },
      { en: 'hurry', zh: '赶紧', pos: 'v.', ipa: 'ˈhɜːri', req: 'write', page: 6 },
      { en: 'Hurry up!', zh: '快点！', pos: 'phr.', ipa: 'ˈhɜːri ʌp', req: 'write', page: 6 },
      { en: 'still', zh: '还；仍然', pos: 'adv.', ipa: 'stɪl', req: 'read', page: 6 },
      { en: 'up', zh: '向上地', pos: 'adv.', ipa: 'ʌp', req: 'write', page: 6 },
      { en: 'dinner', zh: '晚餐；正餐', pos: 'n.', ipa: 'ˈdɪnər', req: 'write', page: 7 },
      { en: 'go to bed', zh: '上床睡觉', pos: 'phr.', ipa: 'ɡoʊ tu bed', req: 'write', page: 7 },
      { en: 'half', zh: '一半；半', pos: 'n.', ipa: 'hæf', req: 'write', page: 7 },
      { en: 'home', zh: '家；住所；窝', pos: 'n.', ipa: 'hoʊm', req: 'write', page: 7 },
      { en: 'past', zh: '在……之后', pos: 'prep.', ipa: 'pæst', req: 'read', page: 7 },
      { en: 'evening', zh: '晚上；傍晚', pos: 'n.', ipa: 'ˈiːvnɪŋ', req: 'write', page: 8 },
      { en: 'after', zh: '在……之后', pos: 'prep.', ipa: 'ˈæftər', req: 'write', page: 9 },
      { en: 'basketball', zh: '篮球', pos: 'n.', ipa: 'ˈbæskɪtbɔːl', req: 'write', page: 9 },
      { en: 'first(1st)', zh: '第一；第一的', pos: 'num.', ipa: 'fɜːrst', req: 'write', page: 9 },
      { en: 'from... to...', zh: '从……到……', pos: 'phr.', ipa: 'frəm tu', req: 'write', page: 9 },
      { en: 'guess', zh: '猜', pos: 'v.', ipa: 'ɡes', req: 'read', page: 9 },
      { en: 'late', zh: '迟的', pos: 'adj.', ipa: 'leɪt', req: 'write', page: 9 },
      { en: 'Monday', zh: '星期一', pos: 'n.', ipa: 'ˈmʌndeɪ', req: 'write', page: 9 },
      { en: 'never', zh: '从不', pos: 'adv.', ipa: 'ˈnevər', req: 'write', page: 9 },
      { en: 'September', zh: '九月', pos: 'n.', ipa: 'sepˈtembər', req: 'write', page: 9 },
      { en: 'where', zh: '在哪里', pos: 'adv.', ipa: 'wer', req: 'write', page: 9 },
      { en: 'monkey', zh: '猴子', pos: 'n.', ipa: 'ˈmʌŋki', req: 'write', page: 10 }
    ] },
    { id: 'U3', words: [
      { en: 'bread', zh: '面包', pos: 'n.', ipa: 'bred', req: 'write', page: 11 },
      { en: 'chicken', zh: '鸡肉；鸡', pos: 'n.', ipa: 'ˈtʃɪkɪn', req: 'write', page: 11 },
      { en: 'dumpling', zh: '水饺；汤圆', pos: 'n.', ipa: 'ˈdʌmplɪŋ', req: 'read', page: 11 },
      { en: 'fish', zh: '鱼肉；鱼；钓鱼', pos: 'n./v.', ipa: 'fɪʃ', req: 'write', page: 11 },
      { en: 'hamburger', zh: '汉堡包', pos: 'n.', ipa: 'ˈhæmbɜːrɡər', req: 'read', page: 11 },
      { en: 'rice', zh: '米；米饭', pos: 'n.', ipa: 'raɪs', req: 'write', page: 11 },
      { en: 'vegetable', zh: '蔬菜', pos: 'n.', ipa: 'ˈvedʒtəbl', req: 'write', page: 11 },
      { en: 'noodle', zh: '面条', pos: 'n.', ipa: 'ˈnuːdl', req: 'write', page: 12 },
      { en: 'has', zh: 'have的第三人称单数形式', pos: 'v.', ipa: 'hæz', req: 'write', page: 14 },
      { en: 'say', zh: '说', pos: 'v.', ipa: 'seɪ', req: 'write', page: 14 },
      { en: 'they', zh: '他（她；它）们', pos: 'pron.', ipa: 'ðeɪ', req: 'write', page: 14 },
      { en: 'they\'re=they are', zh: '他（她；它）们是', pos: '缩写', ipa: 'ðer', req: 'write', page: 14 },
      { en: 'yummy', zh: '美味的', pos: 'adj.', ipa: 'ˈjʌmi', req: 'read', page: 14 }
    ] },
    { id: 'U4', words: [
      { en: 'cute', zh: '漂亮的；逗人喜爱的', pos: 'adj.', ipa: 'kjuːt', req: 'write', page: 21 },
      { en: 'elephant', zh: '大象', pos: 'n.', ipa: 'ˈelɪfənt', req: 'write', page: 21 },
      { en: 'funny', zh: '使人发笑的；有趣的', pos: 'adj.', ipa: 'ˈfʌni', req: 'read', page: 21 },
      { en: 'panda', zh: '大熊猫', pos: 'n.', ipa: 'ˈpændə', req: 'write', page: 21 },
      { en: 'strong', zh: '健壮的', pos: 'adj.', ipa: 'strɔːŋ', req: 'write', page: 21 },
      { en: 'tall', zh: '高的', pos: 'adj.', ipa: 'tɔːl', req: 'write', page: 21 },
      { en: 'tiger', zh: '老虎', pos: 'n.', ipa: 'ˈtaɪɡər', req: 'write', page: 21 },
      { en: 'beautiful', zh: '美丽的；优美的', pos: 'adj.', ipa: 'ˈbjuːtɪfl', req: 'write', page: 22 },
      { en: 'right', zh: '正确的', pos: 'adj.', ipa: 'raɪt', req: 'write', page: 22 },
      { en: 'animal', zh: '动物', pos: 'n.', ipa: 'ˈænɪml', req: 'write', page: 24 },
      { en: 'Australia', zh: '澳大利亚', pos: 'n.', ipa: 'ɔːˈstreɪliə', req: 'read', page: 24 },
      { en: 'bear', zh: '熊', pos: 'n.', ipa: 'ber', req: 'write', page: 24 },
      { en: 'China', zh: '中国', pos: 'n.', ipa: 'ˈtʃaɪnə', req: 'write', page: 24 },
      { en: 'cry', zh: '哭；哭泣', pos: 'v.', ipa: 'kraɪ', req: 'write', page: 24 },
      { en: 'each other', zh: '相互', pos: 'phr.', ipa: 'iːtʃ ˈʌðər', req: 'read', page: 24 },
      { en: 'friend', zh: '朋友', pos: 'n.', ipa: 'frend', req: 'write', page: 24 },
      { en: 'kangaroo', zh: '袋鼠', pos: 'n.', ipa: 'ˌkæŋɡəˈruː', req: 'read', page: 24 },
      { en: 'live', zh: '住；居住', pos: 'v.', ipa: 'lɪv', req: 'write', page: 24 },
      { en: 'photo', zh: '照片', pos: 'n.', ipa: 'ˈfoʊtoʊ', req: 'write', page: 25 },
      { en: 'tree', zh: '树', pos: 'n.', ipa: 'triː', req: 'write', page: 25 }
    ] },
    { id: 'U5', words: [
      { en: 'can', zh: '能；会', pos: 'v.', ipa: 'kæn', req: 'write', page: 26 },
      { en: 'can\'t=cannot', zh: '不能', pos: '缩写', ipa: 'kænt', req: 'write', page: 26 },
      { en: 'have a try', zh: '试一试', pos: 'phr.', ipa: 'hæv ə traɪ', req: 'write', page: 26 },
      { en: 'high', zh: '高高地；高的', pos: 'adj./adv.', ipa: 'haɪ', req: 'read', page: 26 },
      { en: 'join', zh: '加入', pos: 'v.', ipa: 'dʒɔɪn', req: 'read', page: 26 },
      { en: 'jump', zh: '跳；跃', pos: 'v.', ipa: 'dʒʌmp', req: 'write', page: 26 },
      { en: 'well', zh: '熟练地；令人满意地', pos: 'adv.', ipa: 'wel', req: 'write', page: 26 },
      { en: 'football', zh: '足球', pos: 'n.', ipa: 'ˈfʊtbɔːl', req: 'write', page: 27 },
      { en: 'ping-pong', zh: '乒乓球', pos: 'n.', ipa: 'ˈpɪŋ pɑːŋ', req: 'write', page: 27 },
      { en: 'run', zh: '跑；奔跑', pos: 'v.', ipa: 'rʌn', req: 'write', page: 27 },
      { en: 'swim', zh: '游泳', pos: 'v.', ipa: 'swɪm', req: 'write', page: 27 },
      { en: 'far', zh: '远地；远的', pos: 'adv./adj.', ipa: 'fɑːr', req: 'write', page: 29 },
      { en: 'fast', zh: '快地；快的', pos: 'adj./adv.', ipa: 'fæst', req: 'write', page: 29 },
      { en: 'fly', zh: '飞；飞翔', pos: 'v.', ipa: 'flaɪ', req: 'write', page: 29 },
      { en: 'rabbit', zh: '兔子', pos: 'n.', ipa: 'ˈræbɪt', req: 'write', page: 29 },
      { en: 'shot', zh: '击球；射球', pos: 'n.', ipa: 'ʃɑːt', req: 'read', page: 29 },
      { en: 'want', zh: '想要', pos: 'v.', ipa: 'wɑːnt', req: 'write', page: 29 },
      { en: 'talk', zh: '交谈；说话', pos: 'v.', ipa: 'tɔːk', req: 'write', page: 30 },
      { en: 'with', zh: '和……一起；具有；用', pos: 'prep.', ipa: 'wɪð', req: 'write', page: 30 },
      { en: 'write', zh: '写；写作', pos: 'v.', ipa: 'raɪt', req: 'write', page: 30 }
    ] },
    { id: 'U6', words: [
      { en: 'flower', zh: '花', pos: 'n.', ipa: 'ˈflaʊər', req: 'write', page: 31 },
      { en: 'outing', zh: '短途旅游', pos: 'n.', ipa: 'ˈaʊtɪŋ', req: 'read', page: 31 },
      { en: 'these', zh: '这些', pos: 'pron.', ipa: 'ðiːz', req: 'write', page: 31 },
      { en: 'those', zh: '那些', pos: 'pron.', ipa: 'ðoʊz', req: 'write', page: 31 },
      { en: 'bee', zh: '蜜蜂', pos: 'n.', ipa: 'biː', req: 'write', page: 32 },
      { en: 'best', zh: '最好的', pos: 'adj.', ipa: 'best', req: 'write', page: 34 },
      { en: 'have a look', zh: '看一看', pos: 'phr.', ipa: 'hæv ə lʊk', req: 'write', page: 34 },
      { en: 'hill', zh: '小山', pos: 'n.', ipa: 'hɪl', req: 'write', page: 34 },
      { en: 'into', zh: '到……里面；朝；向', pos: 'prep.', ipa: 'ˈɪntuː', req: 'read', page: 34 },
      { en: 'maybe', zh: '也许', pos: 'adv.', ipa: 'ˈmeɪbi', req: 'read', page: 34 },
      { en: 'river', zh: '河流；江', pos: 'n.', ipa: 'ˈrɪvər', req: 'write', page: 34 },
      { en: 'seed', zh: '种子', pos: 'n.', ipa: 'siːd', req: 'read', page: 34 },
      { en: 'wind', zh: '风', pos: 'n.', ipa: 'wɪnd', req: 'read', page: 34 }
    ] },
    { id: 'U7', words: [
      { en: 'bag', zh: '包', pos: 'n.', ipa: 'bæɡ', req: 'write', page: 41 },
      { en: 'know', zh: '知道', pos: 'v.', ipa: 'noʊ', req: 'write', page: 41 },
      { en: 'watch', zh: '手表', pos: 'n.', ipa: 'wɑːtʃ', req: 'write', page: 41 },
      { en: 'whose', zh: '谁的', pos: 'pron.', ipa: 'huːz', req: 'write', page: 41 },
      { en: 'zip', zh: '拉上……拉链', pos: 'v.', ipa: 'zɪp', req: 'read', page: 41 },
      { en: 'key', zh: '钥匙', pos: 'n.', ipa: 'kiː', req: 'read', page: 42 },
      { en: 'their', zh: '他（她；它）们的', pos: 'pron.', ipa: 'ðer', req: 'write', page: 42 },
      { en: 'umbrella', zh: '雨伞', pos: 'n.', ipa: 'ʌmˈbrelə', req: 'write', page: 42 },
      { en: 'pet', zh: '宠物', pos: 'n.', ipa: 'pet', req: 'write', page: 44 },
      { en: 'strange', zh: '奇怪的', pos: 'adj.', ipa: 'streɪndʒ', req: 'read', page: 44 },
      { en: 'wear', zh: '穿；戴', pos: 'v.', ipa: 'wer', req: 'write', page: 44 },
      { en: 'be', zh: '成为；是', pos: 'v.', ipa: 'bi', req: 'write', page: 45 },
      { en: 'quiet', zh: '安静的', pos: 'adj.', ipa: 'ˈkwaɪət', req: 'write', page: 45 }
    ] },
    { id: 'U8', words: [
      { en: 'interesting', zh: '有趣的', pos: 'adj.', ipa: 'ˈɪntrəstɪŋ', req: 'write', page: 46 },
      { en: 'reading room', zh: '阅览室', pos: 'phr.', ipa: 'ˈriːdɪŋ ruːm', req: 'write', page: 46 },
      { en: 'take', zh: '带', pos: 'v.', ipa: 'teɪk', req: 'write', page: 46 },
      { en: 'litter', zh: '乱扔垃圾', pos: 'v.', ipa: 'ˈlɪtər', req: 'read', page: 47 },
      { en: 'wall', zh: '墙；墙壁', pos: 'n.', ipa: 'wɔːl', req: 'write', page: 47 },
      { en: 'rule', zh: '规则', pos: 'n.', ipa: 'ruːl', req: 'read', page: 48 },
      { en: 'always', zh: '总是', pos: 'adv.', ipa: 'ˈɔːlweɪz', req: 'write', page: 49 },
      { en: 'down', zh: '向下；往下', pos: 'adv.', ipa: 'daʊn', req: 'write', page: 49 },
      { en: 'film', zh: '电影', pos: 'n.', ipa: 'fɪlm', req: 'write', page: 49 },
      { en: 'magic', zh: '有魔力的；神奇的', pos: 'adj.', ipa: 'ˈmædʒɪk', req: 'read', page: 49 },
      { en: 'really', zh: '确实；的确', pos: 'adv.', ipa: 'ˈriːəli', req: 'read', page: 49 },
      { en: 'sunshine', zh: '阳光', pos: 'n.', ipa: 'ˈsʌnʃaɪn', req: 'read', page: 49 },
      { en: 'word', zh: '单词；词', pos: 'n.', ipa: 'wɜːrd', req: 'write', page: 49 }
    ] },
    { id: 'U9', words: [
      { en: 'bedroom', zh: '卧室', pos: 'n.', ipa: 'ˈbedruːm', req: 'read', page: 51 },
      { en: 'kitchen', zh: '厨房', pos: 'n.', ipa: 'ˈkɪtʃɪn', req: 'write', page: 51 },
      { en: 'living room', zh: '客厅', pos: 'n.', ipa: 'ˈlɪvɪŋ ruːm', req: 'write', page: 51 },
      { en: 'tidy', zh: '整洁的', pos: 'adj.', ipa: 'ˈtaɪdi', req: 'write', page: 51 },
      { en: 'bathroom', zh: '浴室；卫生间', pos: 'n.', ipa: 'ˈbæθruːm', req: 'read', page: 52 },
      { en: 'chair', zh: '椅子', pos: 'n.', ipa: 'tʃer', req: 'write', page: 52 },
      { en: 'table', zh: '桌子', pos: 'n.', ipa: 'ˈteɪbl', req: 'write', page: 52 },
      { en: 'cousin', zh: '堂兄弟（姐妹）；表兄弟（姐妹）', pos: 'n.', ipa: 'ˈkʌzn', req: 'write', page: 54 },
      { en: 'house', zh: '房子', pos: 'n.', ipa: 'haʊs', req: 'write', page: 54 },
      { en: 'parent', zh: '父；母', pos: 'n.', ipa: 'ˈperənt', req: 'write', page: 54 },
      { en: 'TV', zh: '电视', pos: 'n.', ipa: 'ˌtiː ˈviː', req: 'write', page: 54 }
    ] },
    { id: 'U10', words: [
      { en: 'job', zh: '工作', pos: 'n.', ipa: 'dʒɑːb', req: 'write', page: 56 },
      { en: 'player', zh: '运动员；球员', pos: 'n.', ipa: 'ˈpleɪər', req: 'read', page: 56 },
      { en: 'policeman', zh: '男警察', pos: 'n.', ipa: 'pəˈliːsmən', req: 'read', page: 56 },
      { en: 'wonderful', zh: '令人钦佩的；令人高兴的', pos: 'adj.', ipa: 'ˈwʌndərfl', req: 'write', page: 56 },
      { en: 'astronaut', zh: '宇航员', pos: 'n.', ipa: 'ˈæstrənɔːt', req: 'write', page: 57 },
      { en: 'fireman', zh: '消防员', pos: 'n.', ipa: 'ˈfaɪərmən', req: 'read', page: 57 },
      { en: 'policewoman', zh: '女警察', pos: 'n.', ipa: 'pəˈliːswʊmən', req: 'read', page: 57 },
      { en: 'scientist', zh: '科学家', pos: 'n.', ipa: 'ˈsaɪəntɪst', req: 'read', page: 57 },
      { en: 'writer', zh: '作家；作者', pos: 'n.', ipa: 'ˈraɪtər', req: 'read', page: 57 },
      { en: 'around', zh: '在……周围', pos: 'prep./adv.', ipa: 'əˈraʊnd', req: 'read', page: 59 },
      { en: 'artist', zh: '画家；艺术家', pos: 'n.', ipa: 'ˈɑːrtɪst', req: 'read', page: 59 },
      { en: 'dangerous', zh: '危险的', pos: 'adj.', ipa: 'ˈdeɪndʒərəs', req: 'read', page: 59 },
      { en: 'everything', zh: '每样东西', pos: 'pron.', ipa: 'ˈevriθɪŋ', req: 'read', page: 59 },
      { en: 'fire', zh: '火', pos: 'n.', ipa: 'ˈfaɪər', req: 'write', page: 59 },
      { en: 'keep', zh: '保持', pos: 'v.', ipa: 'kiːp', req: 'write', page: 59 },
      { en: 'on fire', zh: '着火', pos: 'phr.', ipa: 'ɑːn ˈfaɪər', req: 'write', page: 59 },
      { en: 'village', zh: '村庄', pos: 'n.', ipa: 'ˈvɪlɪdʒ', req: 'read', page: 59 }
    ] }
  ];

  const words = [];
  UNITS.forEach(function (u) {
    u.words.forEach(function (w) { w.unit = u.id; words.push(w); });
  });

  function norm(s) {
    return String(s).toLowerCase().replace(/[\u2019']/g, "'").replace(/\(.*?\)/g, "")
      .replace(/=.*$/, "").replace(/\s+/g, " ").trim();
  }

  function missingFrom(book) {
    const have = {};
    (book.units || []).forEach(function (u) {
      (u.words || []).forEach(function (w) { have[u.id + ":" + norm(w.en)] = true; });
    });
    return words.filter(function (w) { return !have[w.unit + ":" + norm(w.en)]; })
      .map(function (w) { return w.unit + ":" + w.en; });
  }

  SHT.WORDLIST = {
    meta: META,
    units: UNITS,
    words: words,
    knownGaps: KNOWN_GAPS.slice(),
    norm: norm,
    missingFrom: missingFrom,
    byUnit: function (id) {
      return words.filter(function (w) { return w.unit === id; });
    },
    find: function (en) {
      const k = norm(en);
      return words.filter(function (w) { return norm(w.en) === k; })[0] || null;
    }
  };
})(window);
