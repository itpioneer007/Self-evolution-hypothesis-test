/*
 * 词表基线：湘少版（2024）四年级上册官方单词表，全册 111 词。
 * 只做「真值」，不参与出题；textbook.js 是实际使用的超集（含课文用词）。
 * 词条字段固定为 [英文, 词性, 中文, 音标]，顺序不可调换。
 */
(function (root) {
  const SHT = (root.SHT = root.SHT || {});

  const META = {
    bookId: 'COURSE-G4A',
    publisher: '湖南少年儿童出版社',
    edition: '湘少版（2024）四年级上册',
    printing: '2024 年 7 月第 1 版',
    approved: '2024 国家教材委员会审核通过（旧版为 2012/2013 教育部审定，12 单元，勿混用）',
    units: 10,
    wordCount: 111,
    sources: [
      '21 世纪教育网《湘少版（2024）四年级英语上册单词表带音标》https://zy.21cnjy.com/23861865',
      '教习网《湘少版（三起）（2024）四年级上册单词表（带音标）知识清单》https://jx.panqjy.cn/doc-17258683.html',
      '51jiaoxi 英语朗读宝《湘少版四年级上册单词表汇总》http://yyld.51jiaoxi.com/sishang/xsb_danci.html'
    ],
    method: '三份独立教师整理版本逐词比对，111 词完全一致后录入',
    checkedAt: '2026-12-03',
    status: '待官方教材逐页复核（国家中小学智慧教育平台 basic.smartedu.cn/tchMaterial）'
  };

  // textbook.js 里以合成词收录、导致义项缺失的词条，修好后把这里清空
  const KNOWN_GAPS = ['U1:music', 'U1:room', 'U1:art'];

  const UNITS = [
    { id: 'U1', words: [
      ['classroom', 'n.', '教室', 'ˈklæsruːm'],
      ['playground', 'n.', '操场', 'ˈpleɪɡraʊnd'],
      ['library', 'n.', '图书馆', 'ˈlaɪbrəri'],
      ['music', 'n.', '音乐', 'ˈmjuːzɪk'],
      ['room', 'n.', '房间；室', 'ruːm'],
      ['art', 'n.', '美术；艺术', 'ɑːrt'],
      ['computer', 'n.', '电脑；计算机', 'kəmˈpjuːtər'],
      ['office', 'n.', '办公室', 'ˈɑːfɪs'],
      ['story', 'n.', '故事', 'ˈstɔːri']
    ] },
    { id: 'U2', words: [
      ['up', 'adv.', '向上地', 'ʌp'],
      ['get up', 'phr.', '起床', 'ˈɡet ʌp'],
      ['at', 'prep.', '在；向', 'æt'],
      ['early', 'adj./adv.', '早的；早地', 'ˈɜːrli'],
      ['breakfast', 'n.', '早餐', 'ˈbrekfəst'],
      ['hurry', 'v.', '赶紧', 'ˈhɜːri'],
      ['half', 'n.', '一半；半', 'hæf'],
      ['past', 'prep.', '在……之后', 'pæst'],
      ['lunch', 'n.', '午餐', 'lʌntʃ'],
      ['dinner', 'n.', '晚餐；正餐', 'ˈdɪnər'],
      ['go to bed', 'phr.', '上床睡觉', 'ɡoʊ tu bed'],
      ['evening', 'n.', '晚上；傍晚', 'ˈiːvnɪŋ']
    ] },
    { id: 'U3', words: [
      ['dumpling', 'n.', '水饺；汤圆', 'ˈdʌmplɪŋ'],
      ['rice', 'n.', '米；米饭', 'raɪs'],
      ['fish', 'n./v.', '鱼肉；鱼；钓鱼', 'fɪʃ'],
      ['and', 'conj.', '和；又；与', 'ənd'],
      ['vegetable', 'n.', '蔬菜', 'ˈvedʒtəbl'],
      ['bread', 'n.', '面包', 'bred'],
      ['chicken', 'n.', '鸡肉；鸡', 'ˈtʃɪkɪn'],
      ['hamburger', 'n.', '汉堡包', 'ˈhæmbɜːrɡər'],
      ['noodle', 'n.', '面条', 'ˈnuːdl']
    ] },
    { id: 'U4', words: [
      ['elephant', 'n.', '大象', 'ˈelɪfənt'],
      ['tall', 'adj.', '高的', 'tɔːl'],
      ['lion', 'n.', '狮子', 'ˈlaɪən'],
      ['strong', 'adj.', '健壮的', 'strɔːŋ'],
      ['tiger', 'n.', '老虎', 'ˈtaɪɡər'],
      ['panda', 'n.', '大熊猫', 'ˈpændə'],
      ['cute', 'adj.', '漂亮的；逗人喜爱的', 'kjuːt'],
      ['monkey', 'n.', '猴子', 'ˈmʌŋki'],
      ['funny', 'adj.', '使人发笑的；有趣的', 'ˈfʌni'],
      ['beautiful', 'adj.', '美丽的；优美的', 'ˈbjuːtɪfl'],
      ['bear', 'n.', '熊', 'ber'],
      ['friend', 'n.', '朋友', 'frend'],
      ['cry', 'v.', '哭；哭泣', 'kraɪ']
    ] },
    { id: 'U5', words: [
      ['can', 'v.', '能；会', 'kæn'],
      ['basketball', 'n.', '篮球', 'ˈbæskɪtbɔːl'],
      ['jump', 'v.', '跳；跃', 'dʒʌmp'],
      ['high', 'adj./adv.', '高的；高高地', 'haɪ'],
      ['well', 'adv.', '熟练地；令人满意地', 'wel'],
      ["can't", '缩写', '不能', 'kænt'],
      ['swim', 'v.', '游泳', 'swɪm'],
      ['run', 'v.', '跑；奔跑', 'rʌn'],
      ['football', 'n.', '足球', 'ˈfʊtbɔːl'],
      ['ping-pong', 'n.', '乒乓球', 'ˈpɪŋ pɑːŋ'],
      ['fast', 'adj./adv.', '快的；快地', 'fæst'],
      ['want', 'v.', '想要', 'wɑːnt']
    ] },
    { id: 'U6', words: [
      ['those', 'pron.', '那些', 'ðoʊz'],
      ['these', 'pron.', '这些', 'ðiːz'],
      ['flower', 'n.', '花', 'ˈflaʊər'],
      ['they', 'pron.', '他（她；它）们', 'ðeɪ'],
      ["they're", '缩写', '他们是', 'ðer'],
      ['tree', 'n.', '树', 'triː'],
      ['bee', 'n.', '蜜蜂', 'biː'],
      ['garden', 'n.', '花园', 'ˈɡɑːrdn'],
      ['hill', 'n.', '小山', 'hɪl'],
      ['best', 'adj.', '最好的', 'best']
    ] },
    { id: 'U7', words: [
      ['whose', 'pron.', '谁的', 'huːz'],
      ['know', 'v.', '知道', 'noʊ'],
      ['bag', 'n.', '包', 'bæɡ'],
      ['key', 'n.', '钥匙', 'kiː'],
      ['umbrella', 'n.', '雨伞', 'ʌmˈbrelə'],
      ['their', 'pron.', '他（她；它）们的', 'ðer'],
      ['wear', 'v.', '穿；戴', 'wer']
    ] },
    { id: 'U8', words: [
      ['talk', 'v.', '交谈；说话', 'tɔːk'],
      ['take', 'v.', '带', 'teɪk'],
      ['write', 'v.', '写；写作', 'raɪt'],
      ['eat', 'v.', '吃', 'iːt'],
      ['late', 'adj.', '迟的', 'leɪt'],
      ['class', 'n.', '（一节）课；上课时间', 'klæs'],
      ['wall', 'n.', '墙；墙壁', 'wɔːl'],
      ['litter', 'v.', '乱扔垃圾', 'ˈlɪtər'],
      ['say', 'v.', '说', 'seɪ'],
      ['word', 'n.', '单词；词', 'wɜːrd'],
      ['down', 'adv.', '向下；往下', 'daʊn'],
      ['of', 'prep.', '……的', 'əv']
    ] },
    { id: 'U9', words: [
      ['home', 'n.', '家；住所；窝', 'hoʊm'],
      ['living room', 'n.', '客厅', 'ˈlɪvɪŋ ruːm'],
      ['kitchen', 'n.', '厨房', 'ˈkɪtʃɪn'],
      ['bedroom', 'n.', '卧室', 'ˈbedruːm'],
      ['tidy', 'adj.', '整洁的', 'ˈtaɪdi'],
      ['bathroom', 'n.', '浴室；卫生间', 'ˈbæθruːm'],
      ['chair', 'n.', '椅子', 'tʃer'],
      ['desk', 'n.', '书桌；办公桌', 'desk'],
      ['table', 'n.', '桌子', 'ˈteɪbl'],
      ['cousin', 'n.', '堂兄弟（姐妹）；表兄弟（姐妹）', 'ˈkʌzn'],
      ['house', 'n.', '房子', 'haʊs'],
      ['parent', 'n.', '父；母', 'ˈperənt'],
      ['TV', 'n.', '电视', 'ˌtiː ˈviː']
    ] },
    { id: 'U10', words: [
      ['job', 'n.', '工作', 'dʒɑːb'],
      ['photo', 'n.', '照片', 'ˈfoʊtoʊ'],
      ['policeman', 'n.', '男警察', 'pəˈliːsmən'],
      ['player', 'n.', '运动员；球员', 'ˈpleɪər'],
      ['be', 'v.', '成为；是', 'bi'],
      ['wonderful', 'adj.', '令人钦佩的；令人高兴的', 'ˈwʌndərfl'],
      ['scientist', 'n.', '科学家', 'ˈsaɪəntɪst'],
      ['astronaut', 'n.', '宇航员', 'ˈæstrənɔːt'],
      ['writer', 'n.', '作家；作者', 'ˈraɪtər'],
      ['fireman', 'n.', '消防员', 'ˈfaɪərmən'],
      ['policewoman', 'n.', '女警察', 'pəˈliːswʊmən'],
      ['fire', 'n.', '火', 'ˈfaɪər'],
      ['with', 'prep.', '和……一起；具有；用', 'wɪð'],
      ['keep', 'v.', '保持', 'kiːp']
    ] }
  ];

  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/=.*$/, '')
      .replace(/\(.*?\)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const words = [];
  UNITS.forEach(function (u) {
    u.words.forEach(function (w) {
      words.push({ unit: u.id, en: w[0], pos: w[1], zh: w[2], ipa: w[3] });
    });
  });

  // 只做精确比对，不把 music room 当作 music：两者词义不同
  function missingFrom(book) {
    const lack = [];
    UNITS.forEach(function (u) {
      const target = (book.units || []).filter(function (x) { return x.id === u.id; })[0];
      const have = {};
      ((target && target.words) || []).forEach(function (w) { have[norm(w.en)] = true; });
      u.words.forEach(function (w) {
        if (!have[norm(w[0])]) lack.push(u.id + ':' + w[0]);
      });
    });
    return lack;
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
