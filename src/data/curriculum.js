/*
 * 当前单元切片：从教材注册表里「当前这本书」派生。
 * 课程唯一来源是 src/data/textbook.js；本文件只做派生，不改教材数据。
 *
 * 学生是按单元顺序学到这里的，所以「已学」= 本单元 + 它前面的所有单元。
 * words 保持只装本单元新学的词，前序单元另放 priorWords / priorPatterns，
 * 两者分开是为了让出题时能区分「这轮该考的新词」和「已经掌握、可以拿来当语境的词」。
 */
(function (root) {
  const SHT = (root.SHT = root.SHT || {});

  function book() { return SHT.BOOKS.current(); }

  function wordRow(w) { return { en: w.en, zh: w.zh, p: w.p }; }

  function slice(unit) {
    const b = book();
    const ids = b.units.map(function (u) { return u.id; });
    const at = ids.indexOf(unit.id);
    const prior = at > 0 ? b.units.slice(0, at) : [];

    const own = {};
    unit.words.forEach(function (w) { own[String(w.en).toLowerCase()] = true; });

    const priorWords = [];
    prior.forEach(function (u) {
      u.words.forEach(function (w) {
        const key = String(w.en).toLowerCase();
        if (own[key]) return;
        own[key] = true;
        priorWords.push(wordRow(w));
      });
    });

    return {
      id: unit.id,
      no: unit.no,
      title: unit.title,
      titleZh: unit.titleZh,
      topicDomain: unit.topicDomain,
      functions: unit.functions,
      words: unit.words.map(wordRow),
      sentencePatterns: unit.sentencePatterns.slice(),
      phonics: unit.phonics,
      allowedFunctionWords: b.meta.allowedFunctionWords.slice(),
      priorUnits: prior.map(function (u) {
        return { id: u.id, title: u.title, titleZh: u.titleZh };
      }),
      priorWords: priorWords,
      priorPatterns: prior.map(function (u) {
        return { unit: u.id, list: u.sentencePatterns.slice() };
      })
    };
  }

  SHT.setUnit = function (unitId) {
    const b = book();
    const unit = b.getUnit(unitId) || b.units[0];
    SHT.curriculum = slice(unit);
    return SHT.curriculum;
  };

  SHT.setBook = function (bookId, unitId) {
    const b = SHT.BOOKS.setCurrent(bookId);
    return SHT.setUnit(unitId || b.units[0].id);
  };

  SHT.setUnit(book().units[0].id);
})(window);
