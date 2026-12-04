/*
 * 三角色出题的最小回归：node tools/smoke-test.js
 * 只盯这件事：方案定点 → 执行出题 → 反馈打分，不合格就换下一轮，每轮都留完整题目。
 */
'use strict';

global.window = global;
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };

let failed = 0;
function assert(name, ok, extra) {
  if (ok) console.log('PASS ' + name);
  else { console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); failed += 1; }
}

['src/data/books.js', 'src/data/textbook.js', 'src/data/curriculum.js', 'src/data/wordlist-g4a.js',
 'src/core/llm.js', 'src/core/agents.js', 'src/core/pipeline.js'].forEach(function (f) {
  require('../' + f);
});

async function main() {
  const u = SHT.curriculum;
  console.log('--- 教材与角色 ---');
  assert('教材注册成功，有单元可选', SHT.BOOKS.list().length >= 1 && SHT.BOOKS.current().units.length >= 5);
  assert('当前单元切片带词表和句型',
    SHT.curriculum.words.length > 0 && SHT.curriculum.sentencePatterns.length > 0);
  assert('只剩三个角色：指定方案 / 执行 / 反馈',
    SHT.ROLE_LIST.length === 3 &&
    SHT.ROLE_LIST.map(function (r) { return r.id; }).join(',') === 'plan,generate,verify');
  assert('三个角色各自有独立的提示词',
    SHT.ROLES.plan.system() !== SHT.ROLES.generate.system() &&
    SHT.ROLES.generate.system() !== SHT.ROLES.verify.system());

  console.log('--- 词表基线 ---');
  const WL = SHT.WORDLIST;
  const bookUnits = SHT.BOOKS.current().units.map(function (x) { return x.id; }).join(',');
  assert('基线 172 词、十个单元，与教材单元一一对应',
    WL.words.length === 172 && WL.units.length === 10 &&
    WL.units.map(function (x) { return x.id; }).join(',') === bookUnits);
  assert('基线词条七字段都不为空（英文/词性/中文/音标/要求/页码/单元）',
    WL.words.every(function (w) { return w.en && w.pos && w.zh && w.ipa && w.req && w.page && w.unit; }));
  assert('黑体 126 条、蓝体 46 条，与官方词表一致',
    WL.words.filter(function (w) { return w.req === 'write'; }).length === 126 &&
    WL.words.filter(function (w) { return w.req === 'read'; }).length === 46);
  assert('基线写明版本、版次、书号、来源与复核状态',
    /2025/.test(WL.meta.printing) && /^978-/.test(WL.meta.isbn) &&
    /smartedu/.test(WL.meta.sourceUrl) && !!WL.meta.checkedAt && !!WL.meta.status);
  assert('每条页码落在所属单元的页范围内',
    (function () {
      const RANGE = { U1: [1, 5], U2: [6, 10], U3: [11, 20], U4: [21, 25], U5: [26, 30],
        U6: [31, 40], U7: [41, 45], U8: [46, 50], U9: [51, 55], U10: [56, 74] };
      return WL.words.every(function (w) {
        const r = RANGE[w.unit];
        return r && w.page >= r[0] && w.page <= r[1];
      });
    })());
  const lack = WL.missingFrom(SHT.BOOKS.current());
  assert('实际词表覆盖基线，缺失只允许出现在 knownGaps',
    lack.slice().sort().join(',') === WL.knownGaps.slice().sort().join(','),
    '实际缺失 ' + (lack.join(',') || '无') + ' / 记录 ' + (WL.knownGaps.join(',') || '无'));

  console.log('--- 累计已学画像 ---');
  const unitOne = SHT.setUnit('U1');
  assert('U1 前面没有单元，前序已学为空',
    unitOne.priorUnits.length === 0 && unitOne.priorWords.length === 0);
  const unitTwo = SHT.setUnit('U2');
  assert('U2 把 U1 整体记为已学',
    unitTwo.priorUnits.map(function (x) { return x.id; }).join(',') === 'U1');
  assert('前序词等于 U1 词表扣除与本单元重复的部分',
    unitTwo.priorWords.length === (function () {
      const own = {};
      unitTwo.words.forEach(function (w) { own[w.en.toLowerCase()] = true; });
      return SHT.BOOKS.current().getUnit('U1').words.filter(function (w) {
        return !own[w.en.toLowerCase()];
      }).length;
    })());
  assert('前序词与本单元词不重叠',
    (function () {
      const own = {};
      unitTwo.words.forEach(function (w) { own[w.en.toLowerCase()] = true; });
      return unitTwo.priorWords.every(function (w) { return !own[w.en.toLowerCase()]; });
    })());
  const priorSample = unitTwo.priorWords[0].en;
  const planPrior = SHT.ROLES.plan.user({ unit: unitTwo, bookName: '测试教材', count: 5 });
  const genPrior = SHT.ROLES.generate.user({
    unit: unitTwo, bookName: '测试教材',
    plan: { kp: 'get up 的词义', ability: 'vocab', level: '认', angle: '中英匹配' }
  });
  const verPrior = SHT.ROLES.verify.user({
    unit: unitTwo, bookName: '测试教材', bookMeta: {},
    plan: { kp: 'get up 的词义', ability: 'vocab', level: '认', angle: '中英匹配' },
    question: { prompt: '选出「起床」的英文。', options: ['get up', 'go to bed', 'lunch', 'early'],
      answer: 'get up', analysis: 'get up 是起床。', optionNotes: ['a', 'b', 'c', 'd'] }
  });
  assert('方案提示词写明前序单元与前序已学词',
    /已经学完：U1/.test(planPrior) && planPrior.indexOf(priorSample) >= 0);
  assert('执行提示词把前序词列为可用词表',
    /前序单元已学/.test(genPrior) && genPrior.indexOf(priorSample) >= 0);
  assert('反馈提示词把前序词算进已学词汇',
    /已学词汇·前序单元/.test(verPrior) && verPrior.indexOf(priorSample) >= 0);

  const fwLower = function (list) {
    return list.map(function (x) { return String(x).toLowerCase(); });
  };
  const allFw = fwLower(SHT.BOOKS.current().meta.allowedFunctionWords);
  const u2Fw = fwLower(unitTwo.allowedFunctionWords);
  const lateWords = ['tiger', 'panda', 'animal', 'job', 'whose'];
  assert('功能词表里后面单元才教的词，U2 不算已学',
    lateWords.every(function (k) { return u2Fw.indexOf(k) < 0; }),
    '仍混在 U2：' + lateWords.filter(function (k) { return u2Fw.indexOf(k) >= 0; }).join(','));
  assert('本单元正式教到的功能词留在 U2 白名单里',
    ['monkey', 'where', 'at'].every(function (k) { return u2Fw.indexOf(k) >= 0; }));
  assert('后续单元词的否定与缩写形式也一并剔除（can 属 U5，can\'t 同样不许）',
    ['can', "can't", 'cannot'].every(function (k) { return u2Fw.indexOf(k) < 0; }),
    '仍混在 U2：' + u2Fw.filter(function (k) { return /^can|^has/.test(k); }).join(','));
  assert('白名单只能是整册功能词的子集，且随单元单调变宽',
    (function () {
      let prev = -1;
      return SHT.BOOKS.current().units.every(function (x) {
        const list = fwLower(SHT.setUnit(x.id).allowedFunctionWords);
        const subset = list.every(function (k) { return allFw.indexOf(k) >= 0; });
        const wider = list.length >= prev;
        prev = list.length;
        return subset && wider;
      });
    })(), 'U10 应为全量 ' + allFw.length + ' 个');
  assert('最后一个单元拿到整册功能词全量',
    SHT.setUnit('U10').allowedFunctionWords.length === allFw.length);

  const genPhonics = SHT.ROLES.generate.user({
    unit: unitTwo, bookName: '测试教材',
    plan: { kp: 'm 的发音', ability: 'phonics', level: '认', angle: '语音辨识' }
  });
  const genVocab = SHT.ROLES.generate.user({
    unit: unitTwo, bookName: '测试教材',
    plan: { kp: 'get up 的词义', ability: 'vocab', level: '认', angle: '中英匹配' }
  });
  assert('语音板块整组同音，同类项由代码直接点名',
    /出反选：3 个同类选项直接取/.test(genPhonics) && /milk、monkey、mango/.test(genPhonics));
  assert('异类词限定为语音板块之外的已学词',
    /异类选项从下面这批词里挑/.test(genPhonics) &&
    !/异类选项从下面这批词里挑一个意思贴近的：[^；\n]*moon/.test(genPhonics));
  assert('语音板块里的词一律不许当异类',
    /任何一个当异类都是错题/.test(genPhonics));
  assert('反馈角色的画像里单列语音板块词，不把它算超纲',
    /语音板块词/.test(verPrior) && verPrior.indexOf('mango') >= 0);
  assert('非语音题不注入语音规则', genVocab.indexOf('本单元语音点') < 0);
  const u4 = SHT.setUnit('U4');
  const genPhonics4 = SHT.ROLES.generate.user({
    unit: u4, bookName: '测试教材',
    plan: { kp: 'o 的发音', ability: 'phonics', level: '认', angle: '首音辨音' }
  });
  assert('U4 首字母各异但同音，照样能出反选（不再退化成词义题）',
    /出反选/.test(genPhonics4) && /cold、rose、photo/.test(genPhonics4));
  assert('U4 的异类候选里不含板块内的 phone',
    !/异类选项从下面这批词里挑一个意思贴近的：[^。\n]*phone/.test(genPhonics4));
  const u1 = SHT.setUnit('U1');
  assert('U1 语音板块与官方一致，只有 letter/line/light 三个词',
    SHT.setUnit('U1').phonics.extras.join(',') === 'letter,line,light');
  SHT.setUnit('U1');

  assert('语音点渲染成「字母 + 例词 + 读音相同」，不拆成两组',
    /语音点：字母 Oo，例词 cold、rose、photo、phone/.test(SHT.ROLES.plan.user({
      unit: SHT.setUnit('U4'), bookName: '测试教材', count: 5
    })) && /这几个例词读音相同/.test(SHT.ROLES.plan.user({
      unit: SHT.curriculum, bookName: '测试教材', count: 5
    })));
  assert('plan 被禁止自己从例词里拆字母组合',
    /不许自己从例词里拆字母组合/.test(SHT.ROLES.plan.system()));
  const sysVerPhonics = SHT.ROLES.verify.system();
  assert('反馈角色明确异类项不在语音板块是正确做法',
    /异类项不在语音板块是正确做法/.test(sysVerPhonics));
  assert('反馈角色只在异类项也是板块词时才判0',
    /异类项也来自本单元语音板块/.test(sysVerPhonics) && /没有答案，此项判 0/.test(sysVerPhonics));
  SHT.setUnit('U1');

  console.log('--- 角色边界与提示词硬约束 ---');
  const sysPlan = SHT.ROLES.plan.system();
  const sysGen = SHT.ROLES.generate.system();
  const sysVer = SHT.ROLES.verify.system();
  assert('方案不写题面：提示词里写明不写题干选项',
    /不写题干/.test(sysPlan) && /不写选项/.test(sysPlan));
  assert('方案提示写明题数必须给够', /数量恰好等于用户给的本轮题数/.test(sysPlan));
  assert('执行看不到学情（提示词里没有掌握概率、错题本、学生画像）',
    !/掌握概率|错题本|学生画像/.test(sysGen));
  const verUser = SHT.ROLES.verify.user({
    unit: u, bookName: '测试教材',
    plan: { kp: 'classroom 的词义', ability: 'vocab', level: '认', angle: '中英匹配' },
    question: { prompt: '选出「教室」的英文。', options: ['classroom'], answer: 'classroom',
      analysis: '', optionNotes: [] }
  });
  assert('反馈能看到学生画像、出题方案、执行题目三项输入',
    /学生画像/.test(verUser) && /出题方案/.test(verUser) && /执行题目/.test(verUser));
  assert('反馈拿到的方案里有考点、层次、切入角度',
    /classroom 的词义/.test(verUser) && /中英匹配/.test(verUser));
  const dims = (sysVer.match(/（(\d+)分）/g) || []).map(function (x) { return Number(x.replace(/\D/g, '')); });
  assert('十个维度满分合计 100 分', dims.length === 10 && dims.reduce(function (a, b) { return a + b; }, 0) === 100,
    dims.join('+'));
  assert('85 分及格线、低于 85 判 false 写进提示词',
    /及格线85分/.test(sysVer) && /低于85分时 passed 必须为 false/.test(sysVer));
  assert('严重跑偏的严厉警告写进提示词',
    /请策划重新审视方案，是不是你的方案描述不够具体/.test(sysVer));
  assert('答案不唯一、中英不对等会压到 85 分以下',
    /答案不唯一、中英不对等/.test(sysVer));
  assert('输出模板里的 JSON 结构合法（scores_detail 后有逗号）',
    /\},\n"feedback_to_thinker"/.test(sysVer));
  assert('反馈模板区分方案问题与题目内容问题（issue_type + feedback_to_executor）',
    /"issue_type": "generate"/.test(sysVer) && /"feedback_to_executor"/.test(sysVer));
  assert('执行要求中文题干与英文答案逐点对等',
    /逐点翻译/.test(sysGen) && /一个字不许添/.test(sysGen));
  assert('反馈会拦「题干多添地点」这类错',
    /中英对等/.test(sysVer) && /我们学校/.test(sysVer) && /in our school/.test(sysVer));
  assert('执行要求每个选项都写说明', /optionNotes 与 options 一一对应/.test(sysGen));
  const q0 = { prompt: 'The monkey eats a banana.', options: ['monkey', 'lion'], answer: 'monkey' };
  const q1 = { prompt: 'The elephant eats a banana.', options: ['elephant', 'lion'], answer: 'elephant' };
  const qSame = { prompt: 'the monkey eats a banana', options: ['lion', 'monkey'], answer: 'monkey' };
  assert('查重指纹：只换主语不算完全重复（交给反馈角色扣分）',
    SHT.pipeline.isRepeat(q0, [q1]) === false);
  assert('查重指纹：一模一样的题（忽略标点大小写选项序）判重复',
    SHT.pipeline.isRepeat(q0, [qSame]) === true);
  const planUser = SHT.ROLES.plan.user({ unit: u, bookName: '测试教材', count: 5 });
  assert('方案收到的提示里写明要定 5 个点', /请指定 5 个考点/.test(planUser));
  assert('方案收到的提示里有真实词表和句型',
    planUser.indexOf(u.words[0].en) >= 0 && planUser.indexOf(u.sentencePatterns[0]) >= 0);
  const planUserRev = SHT.ROLES.plan.user({
    unit: u, bookName: '测试教材', count: 3,
    prevPlans: [
      { kp: 'two 与 toy 的 t 发音', ability: 'phonics', level: '辨', angle: '辨音', passed: false }
    ],
    feedback: ['建议改为对比 t 与不发音的 t']
  });
  assert('方案修订时收到原考点并要求不得换考点',
    /two 与 toy 的 t 发音/.test(planUserRev) && /不得换成别的考点/.test(planUserRev));
  const genUser = SHT.ROLES.generate.user({
    unit: u, bookName: '测试教材', count: 5,
    plan: { kp: 'classroom 的词义', ability: 'vocab', level: '认', angle: '中英匹配' },
    feedback: ['选项 2 的 near 不能加 s']
  });
  assert('执行收到反馈时能读到退回原因', /选项 2 的 near 不能加 s/.test(genUser));

  console.log('--- 方案少给时补满题数 ---');
  const filled = SHT.pipeline.fillPlans(
    [{ kp: 'classroom 的词义', ability: 'vocab', level: '认', angle: '中英匹配' }], 5, u);
  assert('方案只给 1 条也补到 5 条', filled.length === 5, String(filled.length));
  assert('补的考点互不重复',
    new Set(filled.map(function (p) { return p.kp; })).size === filled.length);

  console.log('--- 多轮出题：每轮都留完整题目快照 ---');
  const calls = [];
  const originalCall = SHT.llm.call;
  let verifyCount = 0;
  SHT.llm.call = async function (o) {
    calls.push(o);
    if (o.role === 'plan') {
      // 第二轮收到第一轮的反馈，返回修订过的方案
      if (/上一轮已经出过方案/.test(o.user)) {
        return { ok: true, json: { plans: Array.from({ length: 5 }, function (_, i) {
          return { kp: '第2轮考点' + (i + 1), ability: 'vocab', level: '认', angle: '中英匹配' };
        }) } };
      }
      return { ok: true, json: { plans: [
        { kp: 'classroom 的词义', ability: 'vocab', level: '认', angle: '中英匹配' },
        { kp: 'This is our ... 句型', ability: 'sentence', level: '用', angle: '选词填空' }
      ] } };
    }
    if (o.role === 'generate') {
      const km = /- 考点：([^\n]+)/.exec(o.user);
      const kp = km ? km[1] : '未知考点';
      const second = /第2轮考点/.test(o.user);
      return { ok: true, json: {
        prompt: (second ? '第二轮：' : '第一轮：') + kp + '，选出正确的一项。',
        options: ['classroom', 'playground', 'library', 'blackboard'],
        answer: 'classroom',
        analysis: (second ? '修订后：' : '') + kp + ' 的用法。',
        optionNotes: ['classroom 是教室。', 'playground 是操场。', 'library 是图书馆。', 'blackboard 是黑板。']
      } };
    }
    if (o.role === 'verify') {
      verifyCount += 1;
      const firstRound = verifyCount <= 5;
      return { ok: true, json: firstRound
        ? { passed: false, total_score: 72,
            feedback_to_thinker: '方案的情境描述不够具体，请写清目标词与场景',
            scores_detail: { interest_context: { score: 3, reason: '情境偏干' } } }
        : { passed: true, total_score: 92, feedback_to_thinker: '', scores_detail: {} } };
    }
    return { ok: false, error: { message: '未知角色' } };
  };

  const events = [];
  try {
    const r = await SHT.pipeline.runRound({
      unit: u, bookName: '测试教材', count: 5,
      onEvent: function (e) { events.push(e); }
    });
    assert('产出两轮，第一轮不通过、第二轮通过',
      r.rounds.length === 2 && r.rounds[0].passed === false && r.rounds[1].passed === true,
      r.rounds.map(function (x) { return x.no + ':' + x.score + ':' + x.passed; }).join(' / '));
    assert('每轮都出满 5 题', r.rounds.every(function (x) { return x.questions.length === 5; }));
    assert('轮次编号连续', r.rounds.every(function (x, i) { return x.no === i + 1; }));
    assert('每轮题目都是完整快照（题干/选项/答案/解析/选项说明都在）',
      r.rounds.every(function (x) {
        return x.questions.every(function (q) {
          return q.plan && q.prompt && q.options.length === 4 && q.answer &&
            q.analysis && q.optionNotes.length === 4;
        });
      }));
    assert('两轮题目内容确实不同（不是同一套留两份）',
      r.rounds[0].questions[0].prompt !== r.rounds[1].questions[0].prompt &&
      r.rounds[0].questions[0].analysis !== r.rounds[1].questions[0].analysis);
    assert('每轮都有总分，第一轮的分数低于第二轮',
      r.rounds[0].score === 72 && r.rounds[1].score === 92);
    assert('第一轮的不通过原因留在这轮上',
      /情境描述不够具体/.test(r.rounds[0].questions[0].feedback));
    assert('第一轮的反馈给了第二轮的方案',
      calls.some(function (c) {
        return c.role === 'plan' && /情境描述不够具体/.test(c.user);
      }));
    assert('第二轮方案换了，题目也跟着换',
      calls.some(function (c) { return c.role === 'generate' && /第2轮考点/.test(c.user); }));
    assert('评分明细留在题目快照里',
      r.rounds[0].questions[0].scoresDetail &&
      r.rounds[0].questions[0].scoresDetail.interest_context.score === 3);
    assert('三个角色都被调用过',
      ['plan', 'generate', 'verify'].every(function (role) {
        return calls.some(function (c) { return c.role === role; });
      }));
    assert('有整轮完成的事件，前端据此显示进度',
      events.some(function (e) { return e.role === 'round' && e.roundData && e.roundData.no === 1; }));
    assert('最多 4 轮写死，不会无限出下去', SHT.pipeline.MAX_ROUNDS === 4);
  } catch (e) {
    assert('出题流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalCall;
  }

  console.log('--- 方案问题 vs 题目内容问题：谁的问题回溯到哪一步 ---');
  const calls2 = [];
  let planCalls2 = 0;
  let bVerify = 0;
  SHT.llm.call = async function (o) {
    calls2.push(o);
    if (o.role === 'plan') {
      planCalls2 += 1;
      return { ok: true, json: { plans: [
        { kp: 'A 词义', ability: 'vocab', level: '认', angle: '中英匹配' },
        { kp: 'B 词义', ability: 'vocab', level: '认', angle: '中英匹配' },
        { kp: 'C 词义', ability: 'vocab', level: '认', angle: '中英匹配' }
      ] } };
    }
    if (o.role === 'generate') {
      const kp = /A 词义/.test(o.user) ? 'A' : (/B 词义/.test(o.user) ? 'B' : 'C');
      const redo = /B2 和 B3/.test(o.user);
      return { ok: true, json: {
        prompt: kp + (redo ? '（重出）' : '（初版）') + '：选出「' + kp + '」的英文。',
        options: [kp + '1', kp + '2', kp + '3', kp + '4'],
        answer: kp + '1',
        analysis: kp + ' 是答案。',
        optionNotes: ['对', '错', '错', '错']
      } };
    }
    if (o.role === 'verify') {
      if (/B 词义/.test(o.user)) {
        bVerify += 1;
        if (bVerify === 1) {
          return { ok: true, json: { passed: false, total_score: 80,
            issue_type: 'generate',
            feedback_to_executor: '选项 B2 和 B3 都能代回题干，请只保留一个唯一答案',
            feedback_to_thinker: '', scores_detail: {} } };
        }
      }
      return { ok: true, json: { passed: true, total_score: 90, issue_type: '',
        feedback_to_executor: '', feedback_to_thinker: '', scores_detail: {} } };
    }
    return { ok: false, error: { message: '未知角色' } };
  };
  try {
    const r2 = await SHT.pipeline.runRound({ unit: u, bookName: '测试教材', count: 3, onEvent: function () {} });
    assert('题目内容问题：方案不重做，plan 只调用一次', planCalls2 === 1, 'plan 调用 ' + planCalls2 + ' 次');
    assert('题目内容问题：产出两轮、第二轮通过',
      r2.rounds.length === 2 && r2.rounds[1].passed === true,
      r2.rounds.map(function (x) { return x.no + ':' + x.passed; }).join(' / '));
    assert('题目内容问题：已通过的题被保留（A、C 仍是初版）',
      r2.rounds[1].questions[0].prompt.indexOf('A（初版）') >= 0 &&
      r2.rounds[1].questions[2].prompt.indexOf('C（初版）') >= 0);
    assert('题目内容问题：只有失败题重出并收到执行层反馈',
      r2.rounds[1].questions[1].prompt.indexOf('B（重出）') >= 0 &&
      calls2.some(function (c) { return c.role === 'generate' && /B2 和 B3/.test(c.user); }));
    assert('题目内容问题：第二轮题量仍是 3 题', r2.rounds[1].questions.length === 3);
    const bRedoCall = calls2.filter(function (c) {
      return c.role === 'generate' && /B2 和 B3/.test(c.user);
    })[0];
    assert('查重只记已达标的题：重出时看到 A、C 的题面',
      bRedoCall && /A（初版）/.test(bRedoCall.user) && /C（初版）/.test(bRedoCall.user));
    assert('查重不记未达标的题：重出时看不到之前失败的 B 题面',
      bRedoCall && !/B（初版）/.test(bRedoCall.user));
    assert('查重记录可从返回值读出，且只含达标题（A、C、重出的 B 共三条）',
      r2.seen && r2.seen.length === 3 &&
      r2.seen.every(function (q) { return q.passed === true; }),
      r2.seen ? String(r2.seen.length) : 'undefined');
  } catch (e) {
    assert('题目内容问题回溯流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalCall;
  }

  console.log('--- 方案问题：已通过的题也不重新生成 ---');
  const calls3 = [];
  let planCalls3 = 0;
  let bPlanVerify = 0;
  SHT.llm.call = async function (o) {
    calls3.push(o);
    if (o.role === 'plan') {
      planCalls3 += 1;
      const revised = planCalls3 >= 2;
      return { ok: true, json: { plans: [
        { kp: (revised ? 'A2' : 'A') + ' 词义', ability: 'vocab', level: '认', angle: '中英匹配' },
        { kp: (revised ? 'B2' : 'B') + ' 词义', ability: 'vocab', level: '认', angle: '中英匹配' },
        { kp: (revised ? 'C2' : 'C') + ' 词义', ability: 'vocab', level: '认', angle: '中英匹配' }
      ] } };
    }
    if (o.role === 'generate') {
      const kp = /A 词义|A2 词义/.test(o.user) ? 'A' : (/B 词义|B2 词义/.test(o.user) ? 'B' : 'C');
      const redo = /B2 词义/.test(o.user);
      return { ok: true, json: {
        prompt: kp + (redo ? '（重出）' : '（初版）') + '：选出「' + kp + '」的英文。',
        options: [kp + '1', kp + '2', kp + '3', kp + '4'],
        answer: kp + '1',
        analysis: kp + ' 是答案。',
        optionNotes: ['对', '错', '错', '错']
      } };
    }
    if (o.role === 'verify') {
      if (/B 词义|B2 词义/.test(o.user)) {
        bPlanVerify += 1;
        if (bPlanVerify === 1) {
          return { ok: true, json: { passed: false, total_score: 80,
            issue_type: 'plan',
            feedback_to_executor: '',
            feedback_to_thinker: 'B 的考点描述不够具体，请写明具体情境',
            scores_detail: {} } };
        }
      }
      return { ok: true, json: { passed: true, total_score: 90, issue_type: '',
        feedback_to_executor: '', feedback_to_thinker: '', scores_detail: {} } };
    }
    return { ok: false, error: { message: '未知角色' } };
  };
  try {
    const r3 = await SHT.pipeline.runRound({ unit: u, bookName: '测试教材', count: 3, onEvent: function () {} });
    assert('方案问题：重新指定方案（plan 调用两次）', planCalls3 === 2, 'plan 调用 ' + planCalls3 + ' 次');
    assert('方案问题：已通过的题保留（A、C 仍是初版）',
      r3.rounds[1].questions[0].prompt.indexOf('A（初版）') >= 0 &&
      r3.rounds[1].questions[2].prompt.indexOf('C（初版）') >= 0);
    assert('方案问题：只有失败题重出（B 重出）',
      r3.rounds[1].questions[1].prompt.indexOf('B（重出）') >= 0);
    assert('方案问题：第二轮通过', r3.rounds.length === 2 && r3.rounds[1].passed === true);
  } catch (e) {
    assert('方案问题回溯流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalCall;
  }

  console.log('--- 查重兜底：模型照抄已出的题，代码要拦一次 ---');
  const dupBrief = {
    kpA: { kp: 'A 词义', ability: 'vocab', level: '认', angle: '中英匹配' },
    kpB: { kp: 'B 词义', ability: 'vocab', level: '认', angle: '中英匹配' }
  };
  function dupGen(kp, redo) {
    return { prompt: kp + (redo ? '（重出）' : '（初版）') + '：选出「' + kp + '」的英文。',
      options: [kp + '1', kp + '2', kp + '3', kp + '4'], answer: kp + '1',
      analysis: kp + ' 是答案。', optionNotes: ['对', '错', '错', '错'] };
  }

  let retriedOnce = 0;
  SHT.llm.call = async function (o) {
    if (o.role === 'plan') return { ok: true, json: { plans: [dupBrief.kpA, dupBrief.kpB] } };
    if (o.role === 'generate') {
      const isB = /考点：B 词义/.test(o.user);
      const asked = /完全重复/.test(o.user);
      if (isB && !asked) return { ok: true, json: dupGen('A', false) };
      if (isB && asked) retriedOnce += 1;
      return { ok: true, json: dupGen(isB ? 'B' : 'A', isB) };
    }
    if (o.role === 'verify') {
      return { ok: true, json: { passed: true, total_score: 92, issue_type: '',
        feedback_to_executor: '', feedback_to_thinker: '', scores_detail: {} } };
    }
    return { ok: false, error: { message: '未知角色' } };
  };
  try {
    const r4 = await SHT.pipeline.runRound({ unit: u, bookName: '测试教材', count: 2, onEvent: function () {} });
    assert('照抄命中：带「完全重复」重出一次', retriedOnce === 1, '重出 ' + retriedOnce + ' 次');
    assert('照抄命中后重出成功：当轮直接通过', r4.rounds.length === 1 && r4.rounds[0].passed === true,
      r4.rounds.map(function (x) { return x.no + ':' + x.passed; }).join(' / '));
    assert('重出后的题目与已出的题不再重复',
      r4.rounds[0].questions[0].prompt !== r4.rounds[0].questions[1].prompt &&
      r4.rounds[0].questions[1].prompt.indexOf('B（重出）') >= 0);
  } catch (e) {
    assert('查重重出流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalCall;
  }

  let stuckDup = 0;
  SHT.llm.call = async function (o) {
    if (o.role === 'plan') return { ok: true, json: { plans: [dupBrief.kpA, dupBrief.kpB] } };
    if (o.role === 'generate') {
      if (/考点：B 词义/.test(o.user)) stuckDup += 1;
      return { ok: true, json: dupGen('A', false) };
    }
    if (o.role === 'verify') {
      return { ok: true, json: { passed: true, total_score: 92, issue_type: '',
        feedback_to_executor: '', feedback_to_thinker: '', scores_detail: {} } };
    }
    return { ok: false, error: { message: '未知角色' } };
  };
  try {
    const r5 = await SHT.pipeline.runRound({ unit: u, bookName: '测试教材', count: 2, onEvent: function () {} });
    const last = r5.rounds[r5.rounds.length - 1];
    assert('重出仍重复：判不通过，不放进结果当合格题',
      last.questions[1].passed === false && /重复/.test(last.questions[1].feedback),
      String(last.questions[1].feedback));
    assert('重出仍重复：不会无限重试，跑满 4 轮就停',
      r5.rounds.length === 4, String(r5.rounds.length));
    assert('重出仍重复：每题重出的次数有限（4 轮内不刷调用）',
      stuckDup <= 8, 'B 位生成 ' + stuckDup + ' 次');
  } catch (e) {
    assert('重出仍重复流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalCall;
  }

  console.log('--- 打分复核：一票否决与满分裁剪 ---');
  const fullDetail = function (over) {
    return Object.assign({
      vocab_scope: { score: 15, reason: '范围正确' },
      grammar_match: { score: 12, reason: '语法正确' },
      interest_context: { score: 8, reason: '情境自然' },
      distractor_quality: { score: 12, reason: '干扰合理' },
      answer_uniqueness: { score: 10, reason: '答案唯一' },
      no_ambiguity: { score: 8, reason: '表达清晰' },
      cognitive_load: { score: 8, reason: '负荷适中' },
      format_compliance: { score: 7, reason: '格式合规' },
      prompt_answer_alignment: { score: 10, reason: '中英对等' },
      intent_consistency: { score: 10, reason: '忠实方案' }
    }, over || {});
  };
  async function scoreCase(name, verifyJson, check) {
    const orig = SHT.llm.call;
    SHT.llm.call = async function (opts) {
      if (opts.role === 'plan') {
        return { ok: true, json: { plans: [{ kp: 'classroom 的词义', ability: 'vocab', level: '认', angle: '中英匹配' }] } };
      }
      if (opts.role === 'generate') {
        return { ok: true, json: {
          prompt: '选出「教室」的英文。', options: ['classroom', 'desk', 'canteen', 'office'],
          answer: 'classroom', analysis: 'classroom 是教室。',
          optionNotes: ['对', 'desk 是书桌', 'canteen 是食堂', 'office 是办公室'] } };
      }
      return { ok: true, json: verifyJson };
    };
    try {
      const r = await SHT.pipeline.runRound({ unit: SHT.curriculum, bookName: '测试教材', count: 1, onEvent: function () {} });
      check(r.rounds[0].questions[0]);
    } catch (e) {
      assert(name + ' 不抛异常', false, e && e.stack ? e.stack : String(e));
    } finally {
      SHT.llm.call = orig;
    }
  }
  await scoreCase('答案唯一性判 0，即使自报 95 分也压到及格线下',
    { passed: true, total_score: 95, issue_type: 'generate',
      feedback_to_thinker: '', feedback_to_executor: 'B 项也成立',
      scores_detail: fullDetail({ answer_uniqueness: { score: 0, reason: '两项成立' } }) },
    function (q) {
      assert('答案唯一性判 0 时总分被压到 84', q.score === 84, String(q.score));
      assert('答案唯一性判 0 时通过标记被推翻', q.passed === false, String(q.passed));
    });
  await scoreCase('中英不对等判 0 同样触发一票否决',
    { passed: true, total_score: 95, issue_type: 'generate',
      feedback_to_thinker: '', feedback_to_executor: '题干多了地点',
      scores_detail: fullDetail({ prompt_answer_alignment: { score: 0, reason: '多了地点' } }) },
    function (q) {
      assert('中英不对等判 0 时总分被压到 84', q.score === 84, String(q.score));
      assert('中英不对等判 0 时通过标记被推翻', q.passed === false, String(q.passed));
    });
  await scoreCase('单项超满分被裁剪，总分按裁剪后重算',
    { passed: true, total_score: 100, issue_type: 'generate',
      feedback_to_thinker: '', feedback_to_executor: '',
      scores_detail: fullDetail({
        grammar_match: { score: 15, reason: '语法正确' },
        interest_context: { score: 0, reason: '情境偏干' },
        vocab_scope: { score: 10, reason: '一词超纲' }
      }) },
    function (q) {
      assert('语法项从 15 裁到上限 12', q.scoresDetail.grammar_match.score === 12,
        String(q.scoresDetail.grammar_match.score));
      assert('总分按裁剪后的明细重算为 87', q.score === 87, String(q.score));
    });
  await scoreCase('明细加起来不到及格线，自报高分不算数',
    { passed: true, total_score: 98, issue_type: 'generate',
      feedback_to_thinker: '', feedback_to_executor: '',
      scores_detail: fullDetail({
        vocab_scope: { score: 5, reason: '多处超纲' },
        grammar_match: { score: 2, reason: '语法错误' }
      }) },
    function (q) {
      assert('明细合计 80 分，自报 98 分不作数', q.score === 80, String(q.score));
      assert('明细不到及格线时不能通过', q.passed === false, String(q.passed));
    });
  await scoreCase('明细齐全且够格，模型写错通过标记也按代码判定',
    { passed: false, total_score: 100, issue_type: 'generate',
      feedback_to_thinker: '', feedback_to_executor: '',
      scores_detail: fullDetail() },
    function (q) {
      assert('明细满分时按代码判定通过', q.score === 100 && q.passed === true,
        JSON.stringify([q.score, q.passed]));
    });
  await scoreCase('没给评分明细时沿用自报分，不把题目判死',
    { passed: true, total_score: 93, issue_type: 'generate',
      feedback_to_thinker: '', feedback_to_executor: '', scores_detail: {} },
    function (q) {
      assert('明细缺失时沿用自报 93 分', q.score === 93 && q.passed === true,
        JSON.stringify([q.score, q.passed]));
    });

  console.log('--- 通过的题不挂退因 ---');
  const originalCall4 = SHT.llm.call;
  SHT.llm.call = async function (opts) {
    if (opts.role === 'plan') {
      return { ok: true, json: { plans: [{ kp: 'classroom 的词义', ability: 'vocab', level: '认', angle: '中英匹配' }] } };
    }
    if (opts.role === 'generate') {
      return { ok: true, json: {
        prompt: '选出「教室」的英文。', options: ['classroom', 'desk', 'canteen', 'office'],
        answer: 'classroom', analysis: 'classroom 是教室。',
        optionNotes: ['对', 'desk 是书桌', 'canteen 是食堂', 'office 是办公室'] } };
    }
    return { ok: true, json: {
      passed: true, total_score: 93, issue_type: 'generate',
      feedback_to_thinker: '方案可以写得更具体些',
      feedback_to_executor: '把 B 项换掉',
      scores_detail: { vocab_scope: { score: 15, reason: '全在范围内' } } } };
  };
  try {
    const r6 = await SHT.pipeline.runRound({ unit: SHT.curriculum, bookName: '测试教材', count: 1, onEvent: function () {} });
    const q6 = r6.rounds[0].questions[0];
    assert('通过的题不带 issueType', q6.issueType === null, String(q6.issueType));
    assert('通过的题不带退因，哪怕反馈角色写了内容',
      q6.feedback === '' && q6.feedbackToExecutor === '',
      JSON.stringify([q6.feedback, q6.feedbackToExecutor]));
    assert('通过的题评分与明细照常保留',
      q6.passed === true && q6.score === 93 && !!q6.scoresDetail.vocab_scope);
  } catch (e) {
    assert('通过的题不挂退因流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalCall4;
  }

  console.log('--- 精英保留：变差不当场退，连续没变好才退回最好那版 ---');
  const drafts = ['A', 'B', 'C', 'D'].map(function (k) {
    return {
      prompt: k + '版题干：选出「教室」的英文。',
      options: ['classroom', 'desk', 'canteen', 'office'],
      answer: 'classroom', analysis: 'classroom 是教室。',
      optionNotes: ['对', 'desk 是书桌', 'canteen 是食堂', 'office 是办公室']
    };
  });
  const draftScores = [84, 80, 78, 76];
  const genFeedbacks = [];
  const eliteEvents = [];
  let draftIdx = 0;
  const originalElite = SHT.llm.call;
  SHT.llm.call = async function (opts) {
    if (opts.role === 'plan') {
      return { ok: true, json: { plans: [{ kp: 'classroom 的词义', ability: 'vocab', level: '认', angle: '中英匹配' }] } };
    }
    if (opts.role === 'generate') {
      genFeedbacks.push(String(opts.user || ''));
      const d = drafts[Math.min(draftIdx, drafts.length - 1)];
      draftIdx += 1;
      return { ok: true, json: d };
    }
    const idx = Math.max(0, Math.min(3, draftIdx - 1));
    return { ok: true, json: {
      passed: false, total_score: draftScores[idx], issue_type: 'generate',
      feedback_to_thinker: '方案没问题', feedback_to_executor: 'B 项也成立，请换掉',
      scores_detail: {
        vocab_scope: { score: 15, reason: '全在已学范围内' },
        grammar_match: { score: 12, reason: '搭配正确' }
      } } };
  };
  try {
    assert('回退阈值是连续两轮、分差四分',
      SHT.pipeline.STALE_LIMIT === 2 && SHT.pipeline.REGRESS_DELTA === 4);
    const r7 = await SHT.pipeline.runRound({ unit: SHT.curriculum, bookName: '测试教材', count: 1,
      onEvent: function (e) { eliteEvents.push(e); } });
    const softRounds = eliteEvents.filter(function (e) {
      return e.role === 'generate' && /退回历史最佳版重写/.test(e.text);
    }).map(function (e) { return e.round; });
    const softText = genFeedbacks.filter(function (t) { return /退回上一版重写/.test(t); })[0] || '';
    assert('四轮都跑满，没有提前判通过', r7.rounds.length === 4, String(r7.rounds.length));
    assert('分数走势是 84 → 80 → 78 → 76',
      r7.rounds.map(function (r) { return r.score; }).join(',') === '84,80,78,76',
      r7.rounds.map(function (r) { return r.score; }).join(','));
    assert('只差 4 分的第一轮波动不回退（轮次还没攒够）',
      softRounds.indexOf(2) < 0, JSON.stringify(softRounds));
    assert('连续两轮没变好且差 6 分，第 3 轮就退回历史最佳版',
      softRounds.indexOf(3) >= 0, JSON.stringify(softRounds));
    assert('回退后计数清零，第 4 轮不会连着退',
      softRounds.indexOf(4) < 0, JSON.stringify(softRounds));
    assert('退回的是历史最高分那版题面',
      softText.indexOf('A版题干') >= 0 && /84 分/.test(softText), softText);
    assert('回退说明带着上一版做得好的原因',
      /上一版做得好的地方/.test(softText) && /全在已学范围内/.test(softText));
    assert('回退说明带着最近这版的问题',
      /最近这版的问题/.test(softText) && /B 项也成立/.test(softText));
  } catch (e) {
    assert('精英保留流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalElite;
  }

  console.log('--- 硬性项：一票否决判 0 当场回退，不等轮次也不看分差 ---');
  const hardFb = [];
  const hardEvents = [];
  let hardIdx = 0;
  const originalHard = SHT.llm.call;
  SHT.llm.call = async function (opts) {
    if (opts.role === 'plan') {
      return { ok: true, json: { plans: [{ kp: 'x', ability: 'vocab', level: '认', angle: '中英匹配' }] } };
    }
    if (opts.role === 'generate') {
      hardFb.push(String(opts.user || ''));
      const tag = hardIdx === 0 ? 'M版题干' : 'N版题干';
      hardIdx += 1;
      return { ok: true, json: { prompt: tag + '：选出「教室」的英文。',
        options: ['classroom', 'desk', 'canteen', 'office'], answer: 'classroom',
        analysis: 'classroom 是教室。', optionNotes: [] } };
    }
    return { ok: true, json: {
      passed: false, total_score: 84, issue_type: 'generate',
      feedback_to_thinker: '方案没问题', feedback_to_executor: '答案不唯一，换掉',
      scores_detail: {
        answer_uniqueness: { score: hardIdx >= 2 ? 0 : 8, reason: '答案唯一' },
        vocab_scope: { score: 15, reason: '全在已学范围内' }
      } } };
  };
  try {
    const rHard = await SHT.pipeline.runRound({ unit: SHT.curriculum, bookName: '测试教材', count: 1,
      onEvent: function (e) { hardEvents.push(e); } });
    const hardRounds = hardEvents.filter(function (e) {
      return e.role === 'generate' && /退回历史最佳版重写/.test(e.text);
    }).map(function (e) { return e.round; });
    const hardText = hardFb.filter(function (t) { return /触发硬性检查项/.test(t); })[0] || '';
    assert('两轮分数相同（分差 0）也照样回退',
      rHard.rounds.map(function (r) { return r.score; }).slice(0, 2).join(',') === '84,84');
    assert('硬性项不等连续轮次，第 2 轮当场回退',
      hardRounds.indexOf(2) >= 0, JSON.stringify(hardRounds));
    assert('硬性回退带上一版题面',
      hardText.indexOf('M版题干') >= 0 && /84 分/.test(hardText), hardText);
    assert('硬性回退不带「连续 N 轮」的软性说法',
      !/连续 2 轮重出都没超过/.test(hardText), hardText);
    assert('硬性回退同样带上一版做得好的原因',
      /答案唯一/.test(hardText) && /全在已学范围内/.test(hardText));
  } catch (e) {
    assert('硬性项回退流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalHard;
  }

  console.log('--- 抗噪：小幅高分不刷新历史最佳，避免运气分被一点点推上去 ---');
  const noiseFb = [];
  const noiseEvents = [];
  let noiseIdx = 0;
  const noiseScores = [82, 84, 77, 77];
  const originalNoise = SHT.llm.call;
  SHT.llm.call = async function (opts) {
    if (opts.role === 'plan') {
      return { ok: true, json: { plans: [{ kp: 'x', ability: 'vocab', level: '认', angle: '中英匹配' }] } };
    }
    if (opts.role === 'generate') {
      noiseFb.push(String(opts.user || ''));
      const tag = String.fromCharCode(80 + Math.min(noiseIdx, 3));
      noiseIdx += 1;
      return { ok: true, json: { prompt: tag + '版题干：选出「教室」的英文。',
        options: ['classroom', 'desk', 'canteen', 'office'], answer: 'classroom',
        analysis: 'classroom 是教室。', optionNotes: [] } };
    }
    const s = noiseScores[Math.max(0, Math.min(3, noiseIdx - 1))];
    return { ok: true, json: {
      passed: false, total_score: s, issue_type: 'generate',
      feedback_to_thinker: '方案没问题', feedback_to_executor: 'B 项也成立，请换掉',
      scores_detail: {
        vocab_scope: { score: 15, reason: '全在已学范围内' },
        grammar_match: { score: 12, reason: '搭配正确' }
      } } };
  };
  try {
    await SHT.pipeline.runRound({ unit: SHT.curriculum, bookName: '测试教材', count: 1,
      onEvent: function (e) { noiseEvents.push(e); } });
    const noiseRounds = noiseEvents.filter(function (e) {
      return e.role === 'generate' && /退回历史最佳版重写/.test(e.text);
    }).map(function (e) { return e.round; });
    const noiseText = noiseFb.filter(function (t) { return /退回上一版重写/.test(t); })[0] || '';
    assert('高 2 分的那一轮不算突破',
      noiseRounds.indexOf(2) < 0, JSON.stringify(noiseRounds));
    assert('回退参照的是 82 分实测版，不是 84 分的运气分',
      /82 分/.test(noiseText) && noiseText.indexOf('84 分') < 0, noiseText);
    assert('回退带的是 P 版（首轮）题面',
      noiseText.indexOf('P版题干') >= 0, noiseText);
  } catch (e) {
    assert('抗噪流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalNoise;
  }

  console.log('--- 首轮就硬伤：没有历史最佳可退时，不当场回退 ---');
  const noBestFb = [];
  const noBestEvents = [];
  const originalNoBest = SHT.llm.call;
  SHT.llm.call = async function (opts) {
    if (opts.role === 'plan') {
      return { ok: true, json: { plans: [{ kp: 'x', ability: 'vocab', level: '认', angle: '中英匹配' }] } };
    }
    if (opts.role === 'generate') {
      noBestFb.push(String(opts.user || ''));
      return { ok: true, json: { prompt: 'Z版题干：选出「教室」的英文。',
        options: ['classroom', 'desk', 'canteen', 'office'], answer: 'classroom',
        analysis: 'classroom 是教室。', optionNotes: [] } };
    }
    return { ok: true, json: {
      passed: false, total_score: 80, issue_type: 'generate',
      feedback_to_thinker: '方案没问题', feedback_to_executor: '答案不唯一，换掉',
      scores_detail: { answer_uniqueness: { score: 0, reason: '答案不唯一' } } } };
  };
  try {
    await SHT.pipeline.runRound({ unit: SHT.curriculum, bookName: '测试教材', count: 1,
      onEvent: function (e) { noBestEvents.push(e); } });
    assert('首轮硬伤只带普通退因，不带回退说明',
      noBestFb[1].indexOf('答案不唯一') >= 0 && !/退回上一版重写/.test(noBestFb[1]), noBestFb[1]);
    assert('没有历史最佳时四轮都不回退',
      noBestEvents.filter(function (e) {
        return e.role === 'generate' && /退回历史最佳版重写/.test(e.text);
      }).length === 0);
  } catch (e) {
    assert('首轮硬伤流程不抛异常', false, e && e.stack ? e.stack : String(e));
  } finally {
    SHT.llm.call = originalNoBest;
  }

}

main().then(function () {
  console.log('\n' + (failed ? 'FAILED ' + failed : 'ALL PASS'));
  process.exitCode = failed ? 1 : 0;
}).catch(function (e) {
  console.log('FAIL 测试脚本出错 → ' + (e && e.stack ? e.stack : String(e)));
  process.exitCode = 1;
});
