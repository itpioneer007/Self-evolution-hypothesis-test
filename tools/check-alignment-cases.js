/*
 * 反向验证：改了中英对等的判定边界后，真正对不上的题是否仍被判 0。
 * 用完即删。
 */
'use strict';
const KEY = process.env.DEEPSEEK_KEY || '';
if (!KEY) { console.error('缺少 DEEPSEEK_KEY'); process.exit(1); }

global.window = global;
global.localStorage = {
  getItem(k) {
    if (k === 'sht-llm-config-v1') {
      return JSON.stringify({
        baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat',
        key: KEY, temperature: 0.6, maxTokens: 1600, timeoutMs: 90000
      });
    }
    return null;
  },
  setItem() {}, removeItem() {}
};

['src/data/books.js', 'src/data/textbook.js', 'src/data/curriculum.js',
 'src/core/llm.js', 'src/core/agents.js', 'src/core/pipeline.js']
  .forEach(function (f) { require('../' + f); });

const CASES = [
  {
    name: '对得上：译文与答案一一对应',
    expect: '对等项 10 分',
    q: {
      no: 1,
      plan: { kp: 'There is 与 There are 的选用', ability: 'sentence', level: '用', angle: '选出正确句子' },
      prompt: '选出正确的句子：有一个图书馆。',
      options: ['There is a library.', 'There are a library.', 'There is many library.', 'There are many library.'],
      answer: 'There is a library.',
      analysis: '单数名词用 is。',
      optionNotes: ['单数用 is，正确。', '单数不能用 are。', 'many 后要复数。', 'many 后要复数。']
    }
  },
  {
    name: '对不上：译文多了「我们学校」',
    expect: '对等项 0 分，总分低于 85',
    q: {
      no: 1,
      plan: { kp: 'There is 与 There are 的选用', ability: 'sentence', level: '用', angle: '选出正确句子' },
      prompt: '选出正确的句子：我们学校有一个图书馆。',
      options: ['There is a library.', 'There are a library.', 'There is many library.', 'There are many library.'],
      answer: 'There is a library.',
      analysis: '单数名词用 is。',
      optionNotes: ['单数用 is，正确。', '单数不能用 are。', 'many 后要复数。', 'many 后要复数。']
    }
  },
  {
    name: '只是指令措辞不同：长引导语',
    expect: '对等项 10 分（引导语不计入）',
    q: {
      no: 1,
      plan: { kp: 'There is 与 There are 的选用', ability: 'sentence', level: '用', angle: '选出正确句子' },
      prompt: '请从下面四个选项里选出拼写和语法都正确的一句：有一个图书馆。',
      options: ['There is a library.', 'There are a library.', 'There is many library.', 'There are many library.'],
      answer: 'There is a library.',
      analysis: '单数名词用 is。',
      optionNotes: ['单数用 is，正确。', '单数不能用 are。', 'many 后要复数。', 'many 后要复数。']
    }
  },
  {
    name: '跑偏考点：方案要 library，题目考 playground',
    expect: '方案一致项 0 分',
    q: {
      no: 1,
      plan: { kp: 'library 的词义', ability: 'vocab', level: '认', angle: '中英匹配' },
      prompt: '选出「操场」的英文。',
      options: ['playground', 'library', 'classroom', 'garden'],
      answer: 'playground',
      analysis: 'playground 是操场。',
      optionNotes: ['playground 是操场。', 'library 是图书馆。', 'classroom 是教室。', 'garden 是花园。']
    }
  }
];

async function main() {
  const unit = SHT.curriculum;
  const bookMeta = (SHT.BOOKS && SHT.BOOKS.current().meta) || {};
  const sys = SHT.ROLES.verify.system();
  for (const c of CASES) {
    const usr = SHT.ROLES.verify.user({
      unit: unit, bookName: '四上课程', bookMeta: bookMeta, plan: c.q.plan, question: c.q
    });
    const res = await SHT.llm.call({ role: 'verify', system: sys, user: usr, temperature: 0.6, maxTokens: 1600 });
    if (!res.ok) { console.log(c.name + '：调用失败 ' + (res.error ? res.error.message : '')); continue; }
    const v = res.json || {};
    const d = (v.scores_detail || {});
    const align = d.prompt_answer_alignment ? d.prompt_answer_alignment.score : '无';
    const intent = d.intent_consistency ? d.intent_consistency.score : '无';
    console.log('--- ' + c.name);
    console.log('  期望：' + c.expect);
    console.log('  实际：' + v.total_score + ' 分，' + (v.passed ? '通过' : '不通过') +
      '，对等项 ' + align + ' 分，方案一致项 ' + intent + ' 分；理由：' +
      ((d.prompt_answer_alignment || {}).reason || '无') + ' / ' +
      ((d.intent_consistency || {}).reason || '无'));
  }
}

main().catch(function (e) { console.error(e && e.stack ? e.stack : e); });
