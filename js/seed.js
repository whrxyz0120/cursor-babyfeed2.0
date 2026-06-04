/**
 * 演示数据：按「今天」相对生成 7 天内记录，贴近线框图示例
 */
const BabySeed = (function () {
  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function atOffset(dayOffset, hour, minute) {
    const d = new Date();
    d.setDate(d.getDate() - dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d.getTime();
  }

  function rid(prefix, dayOffset, seq) {
    return `demo-${prefix}-${dayOffset}-${seq}`;
  }

  /** @returns {{ feeding: object[], diaper: object[], sleep: object[] }} */
  function buildRecords() {
    const feeding = [];
    const diaper = [];
    const sleep = [];

    const dayPlans = [
      {
        feeds: [
          [7, 10, 90],
          [10, 40, 120],
          [14, 20, 100],
          [16, 20, 120],
        ],
        diapers: [
          [9, 5, 'pee'],
          [15, 10, 'poop'],
        ],
        sleeps: [
          [11, 15, 13, 0],
          [20, 30, 22, 15],
        ],
      },
      {
        feeds: [
          [6, 30, 120],
          [9, 0, 150],
          [12, 15, 130],
          [15, 40, 140],
          [19, 10, 120],
          [22, 0, 120],
        ],
        diapers: [
          [8, 0, 'pee'],
          [13, 20, 'poop'],
          [18, 45, 'mixed'],
        ],
        sleeps: [
          [10, 0, 12, 20],
          [14, 30, 15, 0],
          [21, 0, 7, 40, 1],
        ],
      },
      {
        feeds: [
          [6, 0, 130],
          [9, 30, 140],
          [13, 0, 150],
          [16, 30, 130],
          [20, 0, 130],
          [23, 0, 130],
        ],
        diapers: [
          [7, 30, 'pee'],
          [11, 0, 'pee'],
          [17, 0, 'poop'],
        ],
        sleeps: [
          [9, 30, 11, 20],
          [15, 0, 16, 50],
          [20, 30, 22, 0],
          [23, 30, 6, 30, 1],
        ],
      },
      { feeds: [[6, 45, 110], [10, 0, 130], [14, 0, 140], [18, 0, 130], [21, 30, 140]], diapers: [[9, 0, 'pee'], [16, 0, 'mixed']], sleeps: [[11, 0, 13, 10], [19, 0, 21, 10]] },
      { feeds: [[7, 0, 100], [11, 0, 120], [15, 0, 110], [19, 0, 120]], diapers: [[8, 30, 'pee'], [14, 0, 'poop']], sleeps: [[12, 0, 14, 0], [20, 0, 22, 10]] },
      { feeds: [[6, 20, 90], [10, 20, 100], [14, 20, 110], [18, 20, 100]], diapers: [[9, 20, 'pee']], sleeps: [[11, 30, 13, 30], [21, 0, 23, 0]] },
      { feeds: [[8, 0, 80], [12, 0, 90], [16, 0, 80]], diapers: [[10, 0, 'pee']], sleeps: [[13, 0, 14, 30]] },
    ];

    dayPlans.forEach((plan, dayOffset) => {
      plan.feeds.forEach(([h, m, ml], i) => {
        feeding.push({
          id: rid('f', dayOffset, i),
          at: atOffset(dayOffset, h, m),
          amountMl: ml,
          note: dayOffset === 0 && i === 0 ? '演示数据' : '',
        });
      });
      plan.diapers.forEach(([h, m, type], i) => {
        diaper.push({
          id: rid('d', dayOffset, i),
          at: atOffset(dayOffset, h, m),
          type,
        });
      });
      plan.sleeps.forEach((slot, i) => {
        const [sh, sm, eh, em, endNextDay] = slot;
        const startAt = atOffset(dayOffset, sh, sm);
        let endAt = atOffset(dayOffset, eh, em);
        if (endNextDay) endAt = atOffset(dayOffset - 1, eh, em);
        if (endAt <= startAt) endAt += 86400000;
        sleep.push({
          id: rid('s', dayOffset, i),
          startAt,
          endAt,
        });
      });
    });

    return { feeding, diaper, sleep };
  }

  return {
    async importDemo({ replace = false } = {}) {
      const empty = await BabyDB.isEmpty();
      if (!empty && !replace) {
        const ok = confirm(
          '当前已有记录。确定要追加演示数据吗？\n（若想重新开始，请先用「清空全部数据」）'
        );
        if (!ok) return false;
      }
      if (!empty && replace) {
        await BabyDB.clearAll();
      }

      const data = buildRecords();
      await BabyDB.bulkImport(data);
      localStorage.setItem('baby-feed-demo-imported', '1');
      return true;
    },

    wasOffered() {
      return localStorage.getItem('baby-feed-demo-offered') === '1';
    },

    markOffered() {
      localStorage.setItem('baby-feed-demo-offered', '1');
    },
  };
})();
