/*
 * 批量跑真实模型，统计出题轮数分布。
 * 用法：DEEPSEEK_KEY=sk-xxx node tools/bench-rounds.js [N]
 * N 默认 5；单次最多 4 轮、每轮 5 题，约 40+ 次模型调用。
 */
'use strict';

const N = Math.max(1, Math.min(50, Number(process.argv[2]) || 5));
const KEY = process.env.DEEPSEEK_KEY || '';
const CONFIG_KEY = 'sht-llm-config-v1';

if (!KEY) {
  console.error('缺少 DEEPSEEK_KEY 环境变量。用法：DEEPSEEK_KEY=sk-xxx node tools/bench-rounds.js 5');
  process.exit(1);
}

global.window = global;
global.localStorage = {
  getItem(k) {
    if (k === CONFIG_KEY) {
      return JSON.stringify({
        baseUrl: 'https://api.deepseek.com',
        model: 'deepseek-chat',
        key: KEY,
        temperature: 0.6,
        maxTokens: 1600,
        timeoutMs: 90000
      });
    }
    return null;
  },
  setItem() {},
  removeItem() {}
};

['src/data/books.js', 'src/data/textbook.js', 'src/data/curriculum.js',
 'src/core/llm.js', 'src/core/agents.js', 'src/core/pipeline.js']
  .forEach(function (f) { require('../' + f); });

async function main() {
  const u = SHT.curriculum;
  const results = [];

  console.log('开始批量测试：' + N + ' 次，每次最多 4 轮、每轮 5 题');
  console.log('单元：' + u.id + ' ' + u.title + '，模型：' + SHT.llm.config().model);
  console.log('---');

  for (let i = 0; i < N; i += 1) {
    SHT.llm.clearLog();
    const t0 = Date.now();
    let r;
    try {
      r = await SHT.pipeline.runRound({
        unit: u, bookName: '四上课程', count: 5
      });
    } catch (e) {
      console.log('第 ' + (i + 1) + '/' + N + ' 次：异常 ' + (e && e.message ? e.message : String(e)));
      results.push({ i: i + 1, error: true, rounds: 0, ms: Date.now() - t0 });
      continue;
    }
    const stats = SHT.llm.stats();
    const last = r.rounds.length ? r.rounds[r.rounds.length - 1] : null;
    const item = {
      i: i + 1,
      rounds: r.rounds.length,
      passed: last ? last.passed : false,
      scores: r.rounds.map(function (x) { return x.score; }),
      calls: stats.calls,
      fail: stats.fail,
      tokens: stats.tokens,
      ms: Date.now() - t0,
      errors: r.errors.length
    };
    results.push(item);
    console.log('第 ' + (i + 1) + '/' + N + ' 次：' + item.rounds + ' 轮，' +
      (item.passed ? '通过' : '未通过') + '，各轮分数 ' + item.scores.join('/') +
      '，调用 ' + item.calls + ' 次（失败 ' + item.fail + '），' + Math.round(item.ms / 1000) + ' 秒');
  }

  const ok = results.filter(function (x) { return !x.error; });
  const dist = {};
  ok.forEach(function (x) { dist[x.rounds] = (dist[x.rounds] || 0) + 1; });
  const sumRounds = ok.reduce(function (a, b) { return a + b.rounds; }, 0);
  const sumMs = ok.reduce(function (a, b) { return a + b.ms; }, 0);
  const sumTokens = ok.reduce(function (a, b) { return a + b.tokens; }, 0);
  const passCount = ok.filter(function (x) { return x.passed; }).length;

  console.log('=== 统计 ===');
  console.log('有效次数：' + ok.length + '/' + N);
  console.log('轮数分布：' + Object.keys(dist).sort().map(function (k) {
    return k + ' 轮×' + dist[k];
  }).join('，'));
  console.log('平均轮数：' + (ok.length ? (sumRounds / ok.length).toFixed(2) : '—'));
  console.log('通过次数：' + passCount + '/' + ok.length);
  console.log('平均耗时：' + (ok.length ? Math.round(sumMs / ok.length / 1000) : '—') + ' 秒/次');
  console.log('平均 token：' + (ok.length ? Math.round(sumTokens / ok.length) : '—') + '/次');

  require('fs').writeFileSync(
    require('path').join(__dirname, 'bench-rounds-result.json'),
    JSON.stringify({ at: new Date().toISOString(), model: SHT.llm.config().model, n: N, results: results }, null, 2)
  );
  console.log('明细已写入 tools/bench-rounds-result.json');
}

main().catch(function (e) {
  console.error('测试脚本出错：' + (e && e.stack ? e.stack : String(e)));
  process.exitCode = 1;
});
