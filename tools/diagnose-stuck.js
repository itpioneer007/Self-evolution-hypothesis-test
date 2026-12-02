/*
 * 诊断「钉子题」：保留每一轮每一题的完整明细，找出反复被打回的题。
 * 用法：DEEPSEEK_KEY=sk-xxx node tools/diagnose-stuck.js [N]
 */
'use strict';

const N = Math.max(1, Math.min(20, Number(process.argv[2]) || 8));
const KEY = process.env.DEEPSEEK_KEY || '';
const CONFIG_KEY = 'sht-llm-config-v1';

if (!KEY) {
  console.error('缺少 DEEPSEEK_KEY 环境变量');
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

function pick(q) {
  return {
    no: q.no,
    kp: q.plan && q.plan.kp,
    prompt: q.prompt,
    options: q.options,
    answer: q.answer,
    analysis: q.analysis,
    optionNotes: q.optionNotes,
    score: q.score,
    passed: q.passed,
    issueType: q.issueType,
    feedback: q.feedback,
    feedbackToExecutor: q.feedbackToExecutor,
    scoresDetail: q.scoresDetail
  };
}

async function main() {
  const u = SHT.curriculum;
  const runs = [];

  console.log('诊断测试：' + N + ' 次，保留每题明细');
  for (let i = 0; i < N; i += 1) {
    const r = await SHT.pipeline.runRound({ unit: u, bookName: '四上课程', count: 5 });
    const rounds = r.rounds.map(function (rd) {
      return {
        no: rd.no,
        score: rd.score,
        passed: rd.passed,
        feedback: rd.feedback,
        questions: rd.questions.map(pick)
      };
    });
    const last = rounds.length ? rounds[rounds.length - 1] : null;
    const stuck = rounds.length === 4 && last && !last.passed;
    runs.push({ i: i + 1, stuck: stuck, rounds: rounds });
    console.log('第 ' + (i + 1) + '/' + N + ' 次：' + rounds.length + ' 轮，' +
      (last && last.passed ? '通过' : '未通过') + (stuck ? '  ← 钉子案例' : ''));
  }

  require('fs').writeFileSync(
    require('path').join(__dirname, 'diagnose-result.json'),
    JSON.stringify({ at: new Date().toISOString(), model: SHT.llm.config().model, n: N, runs: runs }, null, 2)
  );
  const stuckCount = runs.filter(function (x) { return x.stuck; }).length;
  console.log('=== 钉子案例 ' + stuckCount + '/' + N + '，明细已写入 tools/diagnose-result.json');
}

main().catch(function (e) {
  console.error('诊断脚本出错：' + (e && e.stack ? e.stack : String(e)));
  process.exitCode = 1;
});
