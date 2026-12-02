/*
 * 验证「评分温度」对稳定性的影响：同一道题在 0.6 与 0.1 下各评 N 次，比较分数离散度。
 * 用法：DEEPSEEK_KEY=sk-xxx node tools/check-verify-stability.js [N]
 * N 默认 5，即 10 次模型调用。
 */
'use strict';

const N = Math.max(2, Math.min(20, Number(process.argv[2]) || 5));
const KEY = process.env.DEEPSEEK_KEY || '';
const CONFIG_KEY = 'sht-llm-config-v1';

if (!KEY) {
  console.error('缺少 DEEPSEEK_KEY 环境变量。用法：DEEPSEEK_KEY=sk-xxx node tools/check-verify-stability.js 5');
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

// 实测里最能说明问题的一道题：第一轮 72 分不通过，第二轮同一份题 88 分通过。
const QUESTION = {
  no: 1,
  plan: { kp: 'There is 与 There are 的选用', ability: 'sentence', level: '用', angle: '选出正确句子' },
  prompt: '选出正确的句子：有一个图书馆。',
  options: ['There is a library.', 'There are a library.', 'There is many library.', 'There are many library.'],
  answer: 'There is a library.',
  analysis: 'There be 句型的 be 动词要与后面的名词单复数一致。',
  optionNotes: [
    'There is a library. 单数用 is，正确。',
    'There are a library. 单数 a library 不能用 are。',
    'There is many library. many 后面要跟复数 libraries。',
    'There are many library. many 后面要跟复数 libraries。'
  ]
};

function statsOf(nums) {
  const ok = nums.filter(function (x) { return typeof x === 'number' && isFinite(x); });
  if (!ok.length) return null;
  const mean = ok.reduce(function (a, b) { return a + b; }, 0) / ok.length;
  const min = Math.min.apply(null, ok);
  const max = Math.max.apply(null, ok);
  const sd = Math.sqrt(ok.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / ok.length);
  return { mean: mean, min: min, max: max, sd: sd, span: max - min, n: ok.length };
}

async function runAt(temperature) {
  const unit = SHT.curriculum;
  const bookMeta = (SHT.BOOKS && SHT.BOOKS.current().meta) || {};
  const sys = SHT.ROLES.verify.system();
  const usr = SHT.ROLES.verify.user({
    unit: unit, bookName: '四上课程', bookMeta: bookMeta,
    plan: QUESTION.plan, question: QUESTION
  });
  const scores = [];
  const passes = [];
  const details = [];
  for (let i = 0; i < N; i += 1) {
    const res = await SHT.llm.call({
      role: 'verify', system: sys, user: usr,
      temperature: temperature, maxTokens: 1600
    });
    if (!res.ok) {
      console.log('  第 ' + (i + 1) + ' 次失败：' + (res.error ? res.error.message : '未知'));
      continue;
    }
    const v = res.json || {};
    const s = Number(v.total_score);
    scores.push(isFinite(s) ? s : null);
    passes.push(v.passed === true);
    details.push(v.scores_detail || {});
    console.log('  第 ' + (i + 1) + ' 次：' + s + ' 分，' + (v.passed === true ? '通过' : '不通过') +
      '，耗时 ' + Math.round(res.ms / 1000) + ' 秒');
  }
  return { scores: scores, passes: passes, details: details, stats: statsOf(scores) };
}

async function main() {
  console.log('同一道题，每个温度评 ' + N + ' 次；模型 ' + SHT.llm.config().model);
  console.log('题目：' + QUESTION.prompt);
  console.log('');

  const out = {};
  const temps = (process.argv[3] ? String(process.argv[3]).split(',') : ['0.6', '0.1'])
    .map(function (x) { return Number(x); }).filter(function (x) { return isFinite(x); });
  for (const t of temps) {
    console.log('=== 温度 ' + t + ' ===');
    out[t] = await runAt(t);
    const s = out[t].stats;
    const passCount = out[t].passes.filter(Boolean).length;
    console.log('  分数：' + out[t].scores.join(' / '));
    if (s) {
      console.log('  均值 ' + s.mean.toFixed(1) + '，区间 ' + s.min + '~' + s.max +
        '（跨度 ' + s.span + '），标准差 ' + s.sd.toFixed(2) + '，通过 ' + passCount + '/' + s.n);
    }
    console.log('');
  }

  require('fs').writeFileSync(
    require('path').join(__dirname, 'verify-stability-result.json'),
    JSON.stringify({ at: new Date().toISOString(), model: SHT.llm.config().model, n: N, question: QUESTION, result: out }, null, 2)
  );

  const a = out[0.6] && out[0.6].stats;
  const b = out[0.1] && out[0.1].stats;
  if (a && b) {
    console.log('=== 对比 ===');
    console.log('0.6 → 0.1：标准差 ' + a.sd.toFixed(2) + ' → ' + b.sd.toFixed(2) +
      '，跨度 ' + a.span + ' → ' + b.span +
      '，通过率 ' + out[0.6].passes.filter(Boolean).length + '/' + a.n +
      ' → ' + out[0.1].passes.filter(Boolean).length + '/' + b.n);
  }

  console.log('');
  console.log('=== 逐维度看是哪儿在跳 ===');
  temps.forEach(function (t) {
    const ds = out[t].details;
    const keys = [];
    ds.forEach(function (d) {
      Object.keys(d || {}).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    });
    console.log('温度 ' + t + '：');
    keys.forEach(function (k) {
      const vals = ds.map(function (d) {
        const v = (d || {})[k];
        return v && typeof v === 'object' ? v.score : v;
      });
      const uniq = Array.from(new Set(vals));
      console.log('  ' + k + '：' + vals.join(' / ') + (uniq.length > 1 ? '  ← 变了' : ''));
    });
  });

  require('fs').writeFileSync(
    require('path').join(__dirname, 'verify-stability-result.json'),
    JSON.stringify({ at: new Date().toISOString(), model: SHT.llm.config().model, n: N, question: QUESTION, result: out }, null, 2)
  );
  console.log('');
  console.log('明细已写入 tools/verify-stability-result.json');
}

main().catch(function (e) {
  console.error('脚本出错：' + (e && e.stack ? e.stack : String(e)));
  process.exitCode = 1;
});
