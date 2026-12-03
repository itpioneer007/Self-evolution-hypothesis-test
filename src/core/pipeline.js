/*
 * 出题流水线：指定方案 → 执行 → 反馈，按「整轮」迭代。
 *
 * 一轮 = 一整套题 + 这一套的分。反馈不通过时先判断是谁的问题：
 * 方案问题 → 重新指定方案；题目内容问题 → 复用方案。无论哪种，已通过的题
 * 都跨轮保留、不再重新生成，只重出没通过的那道题。每一轮题目原文完整留存。
 * 前端不参与这个过程，它只拿到 rounds 数组。
 */
(function (root) {
  const SHT = (root.SHT = root.SHT || {});

  const MAX_ROUNDS = 4;
  const PASS_LINE = 85;
  /* 变差不当场回退：分数本身有波动，连着几轮都没超过最好那版才退。 */
  const STALE_LIMIT = 2;
  const REGRESS_DELTA = 4;

  /* 查重指纹：题干+选项+答案 归一化后拼串，只拦「整套照搬」，不碰正常同考点不同题。 */
  function normalize(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\s\u3000]/g, '')
      .replace(/[，。！？、；：""''（）()《》\[\]{}.,!?;:'"\/\\-]/g, '');
  }
  function fingerprint(q) {
    const opts = (Array.isArray(q.options) ? q.options : []).map(normalize).sort().join('|');
    return normalize(q.prompt) + '###' + opts + '###' + normalize(q.answer);
  }
  function isRepeat(q, seen) {
    const fp = fingerprint(q);
    return (seen || []).some(function (s) { return fingerprint(s) === fp; });
  }
  function seenLine(q) {
    return '题干：' + (q.prompt || '') + '；选项：' + (q.options || []).join(' / ') +
      '；答案：' + (q.answer || '');
  }
  /* 查重记录只收已达标的题：未达标的不进 seen，重出时不会拿它当「别重复」的依据。 */

  function call(role, ctx) {
    const r = SHT.ROLES[role];
    return SHT.llm.call({
      role: role,
      system: r.system(),
      user: r.user(ctx),
      temperature: 0.6,
      maxTokens: role === 'generate' ? 1200 : 1600
    });
  }

  /* llm.call 失败时把原因放在 message / errorType 上，不是嵌套的 error 对象。 */
  function failText(res, fallback) {
    if (!res) return fallback;
    return String(res.message || (res.error && res.error.message) || fallback);
  }

  function failType(res) {
    return String((res && (res.errorType || (res.error && res.error.type))) || 'unknown');
  }

  function normalizePlan(p) {
    return {
      kp: String((p && p.kp) || ''),
      ability: String((p && p.ability) || 'vocab'),
      level: String((p && p.level) || '认'),
      angle: String((p && p.angle) || '')
    };
  }

  /* 方案少给时从本单元词表补，保证「说几道就出几道」。 */
  function fillPlans(plans, count, unit) {
    const out = plans.slice(0, count).map(normalizePlan);
    const used = out.map(function (p) { return p.kp; }).join(' ');
    (unit.words || []).forEach(function (w) {
      if (out.length >= count) return;
      if (used.indexOf(w.en) >= 0) return;
      out.push({ kp: w.en + '（' + w.zh + '）的词义', ability: 'vocab', level: '认', angle: '中英匹配' });
    });
    while (out.length < count) {
      out.push({ kp: '本单元句型运用 ' + (out.length + 1), ability: 'sentence', level: '用', angle: '选词填空' });
    }
    return out;
  }

  function snapshot(raw, plan, no) {
    const q = raw || {};
    const opts = Array.isArray(q.options) ? q.options.filter(function (x) { return x != null && String(x).trim(); }) : [];
    const notes = Array.isArray(q.optionNotes) ? q.optionNotes.map(function (x) { return String(x || ''); }) : [];
    return {
      no: no,
      plan: plan,
      prompt: String(q.prompt || ''),
      options: opts.map(function (x) { return String(x); }),
      answer: String(q.answer || ''),
      analysis: String(q.analysis || ''),
      optionNotes: notes,
      score: null,
      passed: null,
      scoresDetail: null,
      feedback: '',
      issueType: null,
      feedbackToExecutor: ''
    };
  }

  function avgScore(questions) {
    const vals = questions.map(function (q) { return q.score; })
      .filter(function (s) { return typeof s === 'number' && isFinite(s); });
    if (!vals.length) return null;
    return Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length);
  }

  /* 打分角色报的分只当输入，不当结论：单项不许超上限，两项一票否决直接压到及格线下。
     明细齐全时按明细重算总分，避免模型算错、或明细与总分对不上。 */
  const SCORE_CAPS = {
    vocab_scope: 15, grammar_match: 12, interest_context: 8, distractor_quality: 12,
    answer_uniqueness: 10, no_ambiguity: 8, cognitive_load: 8, format_compliance: 7,
    prompt_answer_alignment: 10, intent_consistency: 10
  };
  const VETO_KEYS = ['answer_uniqueness', 'prompt_answer_alignment'];

  function cloneQuestion(q) {
    return JSON.parse(JSON.stringify(q));
  }

  /* 高分维度的 reason 就是这一版做得好的地方，回退时原样带回去，避免改 A 时把 B 也改坏。 */
  function goodReasons(q) {
    const d = (q && q.scoresDetail) || {};
    return Object.keys(SCORE_CAPS).filter(function (k) {
      const s = Number(d[k] && d[k].score);
      return isFinite(s) && s >= SCORE_CAPS[k] - 2 && !!d[k].reason;
    }).map(function (k) {
      return String(d[k].reason);
    }).slice(0, 4);
  }

  function revertFeedback(best, q, reason) {
    const headline = typeof reason === 'number'
      ? '连续 ' + reason + ' 轮重出都没超过上一版（' + best.score + ' 分），现在退回上一版重写，不要另起炉灶。'
      : reason + '，退回上一版（' + best.score + ' 分）重写，不要另起炉灶。';
    const lines = [
      headline,
      '上一版题干：' + (best.q.prompt || ''),
      '上一版选项：' + (best.q.options || []).join(' / '),
      '上一版答案：' + (best.q.answer || ''),
    ];
    if (best.reasons.length) lines.push('上一版做得好的地方：' + best.reasons.join('；') + '。');
    if (q.feedbackToExecutor) lines.push('最近这版的问题：' + q.feedbackToExecutor);
    if (q.feedback) lines.push('方案层面：' + q.feedback);
    lines.push('请保留上一版的优点，只改掉指出的问题。');
    return lines.join('\n');
  }

  function reviewScore(v) {
    const raw = (v && v.scores_detail && typeof v.scores_detail === 'object') ? v.scores_detail : {};
    const keys = Object.keys(SCORE_CAPS);
    const complete = keys.every(function (k) { return raw[k] && isFinite(Number(raw[k].score)); });
    const detail = {};
    keys.forEach(function (k) {
      const entry = raw[k] || {};
      const n = Number(entry.score);
      const score = isFinite(n) ? Math.max(0, Math.min(SCORE_CAPS[k], n)) : 0;
      detail[k] = Object.assign({}, entry, { score: score });
    });
    const vetoed = function (d) {
      return VETO_KEYS.some(function (k) { return d[k] && Number(d[k].score) === 0; });
    };
    let score = complete
      ? keys.reduce(function (sum, k) { return sum + detail[k].score; }, 0)
      : Number(v && v.total_score);
    if (!isFinite(score)) score = 0;
    score = Math.max(0, Math.min(100, score));
    const hardFail = vetoed(complete ? detail : raw);
    if (hardFail && score >= PASS_LINE) score = PASS_LINE - 1;
    return {
      detail: complete ? detail : ((v && v.scores_detail) || null),
      score: Math.round(score),
      hardFail: hardFail,
      passed: score >= PASS_LINE
    };
  }

  /**
   * 跑完整的多轮出题。
   * @param {object} o { unit, bookName, count, onEvent }
   * @returns {Promise<{rounds:Array, errors:Array}>}
   *          rounds[].questions 是这一轮的完整题目，界面直接按轮展示。
   */
  async function runRound(o) {
    const unit = o.unit;
    const bookName = o.bookName || '';
    const count = Math.max(1, Math.floor(Number(o.count) || 5));
    const onEvent = typeof o.onEvent === 'function' ? o.onEvent : function () {};
    const rounds = [];
    const errors = [];
    const bookMeta = (root.SHT && root.SHT.BOOKS && SHT.BOOKS.current().meta) || {};
    let plans = null;            // 本轮要用的方案；null = 本轮重新指定
    let genFeedback = [];        // 长度 count：每道题执行层退回的原因，跨轮带下去
    let prevQuestions = null;    // 上一轮题目快照，已通过的题跨轮保留、不重新生成
    let planFeedback = [];       // 方案层退回的原因，跨轮带下去
    const seen = [];             // 查重记录：只收已达标（passed）的题，未达标的不记
    const bestOf = [];           // 每个题位的历史最佳：题面 + 分数 + 高分原因
    const staleOf = [];          // 每个题位连续几轮没超过历史最佳

    /* 硬性项不谈分差，有历史最佳就当场退回；软性项要连续多轮没突破才退。
       历史最佳也要够显著才刷新，否则打分波动会把运气分一点点推成「最佳」。 */
    function eliteFeedback(i, q, no, roundNo) {
      const b = bestOf[i];
      if (q.hardFail === true && b) {
        staleOf[i] = 0;
        onEvent({ role: 'generate', text: '第 ' + roundNo + ' 轮 · 第 ' + no +
          ' 题：触发硬性检查项，直接退回历史最佳版重写', round: roundNo, no: no });
        return revertFeedback(b, q, '这一版触发硬性检查项（答案唯一性或中英对等被判 0 分）');
      }
      if (typeof q.score === 'number' && q.hardFail !== true &&
          (!b || q.score - b.score >= REGRESS_DELTA)) {
        bestOf[i] = { q: cloneQuestion(q), score: q.score, reasons: goodReasons(q) };
        staleOf[i] = 0;
        return q.feedbackToExecutor || '';
      }
      if (typeof q.score === 'number') {
        staleOf[i] = (staleOf[i] || 0) + 1;
        if (staleOf[i] >= STALE_LIMIT && b && b.score - q.score >= REGRESS_DELTA) {
          const text = revertFeedback(b, q, staleOf[i]);
          staleOf[i] = 0;
          onEvent({ role: 'generate', text: '第 ' + roundNo + ' 轮 · 第 ' + no +
            ' 题：连续多轮没变好，退回历史最佳版重写', round: roundNo, no: no });
          return text;
        }
      }
      return q.feedbackToExecutor || '';
    }

    for (let roundNo = 1; roundNo <= MAX_ROUNDS; roundNo += 1) {
      const reuse = !!plans;

      if (!reuse) {
        onEvent({ role: 'plan', text: '第 ' + roundNo + ' 轮：正在指定方案', round: roundNo });
        const prevPlans = prevQuestions ? prevQuestions.map(function (q) {
          const pl = q.plan || {};
          return {
            kp: String(pl.kp || ''),
            ability: String(pl.ability || 'vocab'),
            level: String(pl.level || '认'),
            angle: String(pl.angle || ''),
            passed: q.passed === true
          };
        }) : null;
        const planRes = await call('plan', {
          unit: unit, bookName: bookName, count: count,
          feedback: planFeedback.slice(),
          prevPlans: prevPlans
        });
        if (!planRes.ok) {
          errors.push({ round: roundNo, role: 'plan', type: failType(planRes), message: failText(planRes, '方案没返回') });
          break;
        }
        const rawPlans = Array.isArray(planRes.json && planRes.json.plans) ? planRes.json.plans : [];
        plans = fillPlans(rawPlans, count, unit);
        genFeedback = [];
      } else {
        onEvent({ role: 'plan', text: '第 ' + roundNo + ' 轮：复用上轮方案，只重出未通过的题', round: roundNo });
      }

      const questions = [];
      const feedbacks = [];
      const roundFeedbacks = [];
      onEvent({ role: 'plan', text: '第 ' + roundNo + ' 轮：定了 ' + plans.length + ' 个考点', round: roundNo });

      for (let i = 0; i < plans.length; i += 1) {
        const plan = plans[i];
        const no = i + 1;

        // 已通过的题直接沿用上一轮快照，不再重出、不再重打分（无论方案是否重做）
        if (prevQuestions && prevQuestions[i] && prevQuestions[i].passed === true) {
          const kept = Object.assign({}, prevQuestions[i]);
          kept.no = no;
          questions.push(kept);
          onEvent({ role: 'verify', text: '第 ' + roundNo + ' 轮 · 第 ' + no + ' 题：沿用上轮已通过', round: roundNo, no: no, question: kept });
          continue;
        }

        onEvent({ role: 'generate', text: '第 ' + roundNo + ' 轮 · 第 ' + no + ' 题：正在写', round: roundNo, no: no });
        const fb = genFeedback[i] ? [genFeedback[i]] : [];
        const gen = await call('generate', {
          unit: unit, bookName: bookName, plan: plan, feedback: fb,
          seen: seen.map(seenLine)
        });
        if (!gen.ok) {
          errors.push({ round: roundNo, no: no, role: 'generate',
            type: failType(gen), message: failText(gen, '没出题') });
          continue;
        }
        let q = snapshot(gen.json, plan, no);
        if (!q.prompt || q.options.length < 4) {
          q.passed = false;
          q.hardFail = true;
          q.feedback = '题目字段不全';
          q.issueType = 'generate';
          genFeedback[i] = eliteFeedback(i, q, no, roundNo);
          questions.push(q);
          continue;
        }

        // 提示词要求不许重复，但模型可能没照做：命中指纹就用同一方案重出一次，仍重复则判不通过
        if (isRepeat(q, seen)) {
          onEvent({ role: 'generate', text: '第 ' + roundNo + ' 轮 · 第 ' + no + ' 题：与已出的题重复，重出一次', round: roundNo, no: no });
          const retry = await call('generate', {
            unit: unit, bookName: bookName, plan: plan,
            feedback: ['上一版与已出过的题完全重复（题干、选项、答案都一样），必须换题面、换情境或换干扰项，考点不许改'],
            seen: seen.map(seenLine)
          });
          if (retry.ok) {
            const cand = snapshot(retry.json, plan, no);
            if (cand.prompt && cand.options.length >= 4) q = cand;
          }
          if (isRepeat(q, seen)) {
            q.passed = false;
            q.hardFail = true;
            q.feedback = '与已出过的题重复，重出一次后仍然重复';
            q.issueType = 'generate';
            genFeedback[i] = eliteFeedback(i, q, no, roundNo);
            questions.push(q);
            continue;
          }
        }

        onEvent({ role: 'verify', text: '第 ' + roundNo + ' 轮 · 第 ' + no + ' 题：正在打分', round: roundNo, no: no });
        const ver = await call('verify', {
          unit: unit, bookName: bookName, bookMeta: bookMeta, plan: plan,
          question: q
        });
        if (!ver.ok) {
          q.passed = null;
          q.hardFail = true;
          q.feedback = '没收到打分';
          q.issueType = 'plan';
          errors.push({ round: roundNo, no: no, role: 'verify',
            type: failType(ver), message: failText(ver, '没给分数') });
        } else {
          const v = ver.json || {};
          const review = reviewScore(v);
          const pass = review.passed;
          q.score = review.score;
          q.passed = pass;
          q.hardFail = review.hardFail;
          q.scoresDetail = review.detail;
          /* 通过的题不保留退因：反馈只对没通过的题有意义，留着会让通过卡上挂一条改题意见。 */
          q.feedback = pass ? '' : String(v.feedback_to_thinker || '');
          q.feedbackToExecutor = pass ? '' : String(v.feedback_to_executor || '');
          const rawIssue = String(v.issue_type || '');
          const issue = (rawIssue === 'plan' || rawIssue === 'generate' || rawIssue === 'both') ? rawIssue : 'plan';
          q.issueType = pass ? null : issue;
        }
        if (q.passed) {
          seen.push(q);
          genFeedback[i] = '';
        } else {
          if (q.feedback) feedbacks.push(q.feedback);
          roundFeedbacks.push(q.feedback || q.feedbackToExecutor || '');
          genFeedback[i] = eliteFeedback(i, q, no, roundNo);
        }
        questions.push(q);
        onEvent({ role: 'verify', text: '第 ' + roundNo + ' 轮 · 第 ' + no + ' 题：' +
          (q.passed ? '通过' : '未通过'), round: roundNo, no: no, question: q });
      }

      const total = avgScore(questions);
      const passed = questions.length > 0 && questions.every(function (q) { return q.passed === true; }) &&
        total != null && total >= PASS_LINE;
      const round = {
        no: roundNo,
        score: total,
        passed: passed,
        feedback: roundFeedbacks.slice(0, 6),
        questions: questions
      };
      rounds.push(round);
      onEvent({ role: 'round', text: '第 ' + roundNo + ' 轮完成：' +
        (total == null ? '没有分数' : total + ' 分') + (passed ? '，通过' : '，继续下一轮'),
        round: roundNo, roundData: round });

      if (passed) break;

      // 已通过的题跨轮保留，不重新生成
      prevQuestions = questions;

      // 这一轮没通过是谁的问题：方案问题 → 重新指定方案；题目内容问题 → 复用方案
      const hasPlanIssue = questions.some(function (q) {
        return q.passed !== true && (q.issueType === 'plan' || q.issueType === 'both');
      });
      if (hasPlanIssue) {
        plans = null;
        /* 方案换了，题位对应的考点也换了，旧方案的题面不能再拿来当回退样板。 */
        bestOf.length = 0;
        staleOf.length = 0;
        planFeedback = feedbacks.length ? feedbacks.slice(0, 6) :
          ['上一轮题目质量不足，请写清目标词汇、情境和切入点后重做方案'];
      } else {
        planFeedback = [];
      }
    }

    return { rounds: rounds, errors: errors, seen: seen };
  }

  SHT.pipeline = {
    runRound: runRound,
    fillPlans: fillPlans,
    isRepeat: isRepeat,
    MAX_ROUNDS: MAX_ROUNDS,
    PASS_LINE: PASS_LINE,
    STALE_LIMIT: STALE_LIMIT,
    REGRESS_DELTA: REGRESS_DELTA
  };
})(window);
