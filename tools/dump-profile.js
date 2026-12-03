/*
 * 按「累计已学」画像跑一次完整出题，落盘全部明细，用于人工核对。
 * 用法：DEEPSEEK_KEY=sk-xxx node tools/dump-profile.js U2 5
 */
'use strict';

const UNIT = process.argv[2] || 'U2';
const COUNT = Math.max(1, Number(process.argv[3] || 5));
const KEY = process.env.DEEPSEEK_KEY || '';
const CONFIG_KEY = 'sht-llm-config-v1';
if (!KEY) { console.error('缺少 DEEPSEEK_KEY'); process.exit(1); }

global.window = global;
global.localStorage = {
  getItem(k) {
    if (k === CONFIG_KEY) {
      return JSON.stringify({
        baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat', key: KEY,
        temperature: 0.6, maxTokens: 1600, timeoutMs: 90000
      });
    }
    return null;
  },
  setItem() {}, removeItem() {}
};

['src/data/books.js', 'src/data/textbook.js', 'src/data/curriculum.js',
 'src/core/llm.js', 'src/core/agents.js', 'src/core/pipeline.js']
  .forEach(function (f) { require('../' + f); });

(async function () {
  SHT.setUnit(UNIT);
  const u = SHT.curriculum;
  const b = SHT.BOOKS.current();
  console.log('画像：' + b.meta.grade + ' ' + UNIT + ' ' + u.titleZh +
    ' | 已学单元 ' + (u.priorUnits || []).map(function (x) { return x.id; }).join('+') +
    ' | 前序已学词 ' + (u.priorWords || []).length +
    ' | 本单元新词 ' + u.words.length);

  const r = await SHT.pipeline.runRound({ unit: u, bookName: '四上课程', count: COUNT });

  const out = {
    at: new Date().toISOString(),
    unit: UNIT,
    profile: {
      priorUnits: (u.priorUnits || []).map(function (x) { return x.id; }),
      priorWords: (u.priorWords || []).map(function (w) { return w.en; }),
      newWords: u.words.map(function (w) { return w.en; }),
      patterns: u.sentencePatterns
    },
    rounds: r.rounds,
    errors: r.errors
  };
  require('fs').writeFileSync(
    require('path').join(__dirname, 'round-profile.json'),
    JSON.stringify(out, null, 2)
  );

  r.rounds.forEach(function (rd) {
    console.log('\n=== 第 ' + rd.no + ' 轮：' + rd.score + ' 分，' + (rd.passed ? '通过' : '不通过'));
    (rd.questions || []).forEach(function (q) {
      const d = q.scoresDetail || {};
      const zeros = Object.keys(d).filter(function (k) { return Number(d[k].score) === 0; });
      const pl = q.plan || {};
      console.log('  [' + q.no + '] ' + q.score + ' 分 ' + (q.passed ? '过' : '不过') +
        ' | 考点 ' + pl.kp + ' / ' + pl.angle);
      console.log('      题干 ' + q.prompt);
      console.log('      选项 ' + (q.options || []).join(' | '));
      console.log('      答案 ' + q.answer + ' | 0分项 ' + (zeros.join(',') || '无'));
      if (q.issueType === 'generate' && q.feedback) console.log('      退因 ' + q.feedback);
    });
  });
  if (r.errors.length) console.log('\n调用错误：' + JSON.stringify(r.errors, null, 1));
  const st = SHT.llm.stats();
  console.log('\n调用 ' + st.calls + ' 次，成功 ' + st.ok + '，失败 ' + st.fail +
    '，token ' + st.tokens);
  const lastErr = SHT.llm.lastError();
  if (lastErr) console.log('最后一次失败：' + lastErr.role + ' / ' + lastErr.errorType + ' / ' + lastErr.message);
  console.log('\n明细已写入 tools/round-profile.json');
})().catch(function (e) { console.error(e && e.stack || e); process.exitCode = 1; });
