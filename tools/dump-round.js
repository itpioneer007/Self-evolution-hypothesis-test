/*
 * 临时：跑一次完整出题，把每轮题目与逐维度评分落盘，用于人工核对题目质量。
 * 用法：DEEPSEEK_KEY=sk-xxx node tools/.tmp-dump-round.js
 */
'use strict';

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
  const r = await SHT.pipeline.runRound({ unit: SHT.curriculum, bookName: '四上课程', count: 5 });
  require('fs').writeFileSync(
    require('path').join(__dirname, 'round-dump.json'),
    JSON.stringify({ at: new Date().toISOString(), rounds: r.rounds }, null, 2)
  );
  r.rounds.forEach(function (rd) {
    console.log('=== 第 ' + rd.no + ' 轮：' + rd.score + ' 分，' + (rd.passed ? '通过' : '不通过'));
    (rd.questions || []).forEach(function (q) {
      const d = q.scoresDetail || {};
      const zeros = Object.keys(d).filter(function (k) { return Number(d[k].score) === 0; });
      console.log('  [' + q.no + '] ' + q.prompt);
      console.log('      答案 ' + q.answer + ' | 0分项 ' + (zeros.join(',') || '无') +
        ' | 本题 ' + (q.score));
    });
  });
  console.log('明细已写入 tools/round-dump.json');
})().catch(function (e) { console.error(e && e.stack || e); process.exitCode = 1; });
