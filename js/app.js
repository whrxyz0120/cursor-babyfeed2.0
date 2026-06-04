/**
 * 宝宝喂养记录 — 单页应用逻辑
 */
(function () {
  const DIAPER_LABEL = { pee: '尿尿', poop: '大便', mixed: '混合' };

  let state = {
    todayTab: 'feeding',
    dayViewDate: null,
    dayTab: 'feeding',
    editId: null,
    editType: null,
    pending: {},
    returnView: 'home',
  };

  let tickTimer = null;

  // —— 工具 ——
  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function startOfDay(d = new Date()) {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }

  function endOfDay(d = new Date()) {
    const x = new Date(d);
    x.setHours(23, 59, 59, 999);
    return x;
  }

  function dayKey(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function isToday(ts) {
    const d = new Date(ts);
    return dayKey(d) === dayKey(new Date());
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatDateTimeLocal(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function parseDateTimeLocal(str) {
    return new Date(str).getTime();
  }

  function formatDuration(ms) {
    if (!ms || ms < 0) return '0分钟';
    const m = Math.floor(ms / 60000);
    const h = Math.floor(m / 60);
    const rm = m % 60;
    if (h > 0) return `${h}小时${rm ? rm + '分钟' : ''}`;
    return `${m}分钟`;
  }

  function formatDurationShort(ms) {
    if (!ms || ms < 0) return '0m';
    const m = Math.floor(ms / 60000);
    const h = Math.floor(m / 60);
    const rm = m % 60;
    if (h > 0) return `睡${h}h${rm ? pad(rm) + 'm' : ''}`;
    return `睡${m}m`;
  }

  function sinceText(fromTs) {
    if (!fromTs) return '—';
    const diff = Date.now() - fromTs;
    if (diff < 0) return '刚刚';
    const m = Math.floor(diff / 60000);
    const h = Math.floor(m / 60);
    const rm = m % 60;
    if (h > 0) return `${h}小时${rm ? rm + '分钟' : ''}`;
    if (m > 0) return `${m}分钟`;
    return '刚刚';
  }

  function dayLabel(d) {
    const today = dayKey(new Date());
    const k = dayKey(d);
    if (k === today) return '今天';
    const y = new Date();
    y.setDate(y.getDate() - 1);
    if (k === dayKey(y)) return '昨天';
    const d2 = new Date();
    d2.setDate(d2.getDate() - 2);
    if (k === dayKey(d2)) return '前天';
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function showView(id) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
    location.hash = id.replace('view-', '');
  }

  function setDatetimeInput(elId, ts) {
    const el = document.getElementById(elId);
    if (el) el.value = formatDateTimeLocal(ts ?? Date.now());
  }

  function getDatetimeInput(elId) {
    const el = document.getElementById(elId);
    if (!el || !el.value) return Date.now();
    return parseDateTimeLocal(el.value);
  }

  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add('hidden'), 2200);
  }

  function openModal(id) {
    const d = document.getElementById(id);
    if (d && typeof d.showModal === 'function') d.showModal();
    else if (d) d.setAttribute('open', '');
  }

  function closeModal(id) {
    const d = document.getElementById(id);
    if (d && typeof d.close === 'function') d.close();
    else if (d) d.removeAttribute('open');
  }

  // —— 数据加载 ——
  async function loadAll() {
    const [feeding, diaper, sleep] = await Promise.all([
      BabyDB.feeding.list(),
      BabyDB.diaper.list(),
      BabyDB.sleep.list(),
    ]);
    return { feeding, diaper, sleep };
  }

  function filterByDay(list, field, date) {
    const s = startOfDay(date).getTime();
    const e = endOfDay(date).getTime();
    return list.filter((r) => r[field] >= s && r[field] <= e);
  }

  function sleepMsOnDay(sleepList, date) {
    const s = startOfDay(date).getTime();
    const e = endOfDay(date).getTime();
    let total = 0;
    for (const r of sleepList) {
      if (!r.endAt) continue;
      const start = Math.max(r.startAt, s);
      const end = Math.min(r.endAt, e);
      if (end > start) total += end - start;
    }
    return total;
  }

  // —— 渲染首页卡片 ——
  async function renderHomeCards() {
    const { feeding, diaper, sleep } = await loadAll();

    const lastFeed = feeding[0];
    if (lastFeed) {
      document.getElementById('feeding-last').textContent =
        `上次：${formatTime(lastFeed.at)}（${lastFeed.amountMl}ml）`;
      document.getElementById('feeding-since').textContent =
        `距上次：${sinceText(lastFeed.at)}`;
    } else {
      document.getElementById('feeding-last').textContent = '上次：—';
      document.getElementById('feeding-since').textContent = '距上次：—';
    }

    const lastDiaper = diaper[0];
    if (lastDiaper) {
      document.getElementById('diaper-last').textContent =
        `上次：${formatTime(lastDiaper.at)}（${DIAPER_LABEL[lastDiaper.type] || lastDiaper.type}）`;
      document.getElementById('diaper-since').textContent =
        `距上次：${sinceText(lastDiaper.at)}`;
    } else {
      document.getElementById('diaper-last').textContent = '上次：—';
      document.getElementById('diaper-since').textContent = '距上次：—';
    }

    const ongoing = sleep.find((r) => r.endAt == null);
    const lastWake = sleep.find((r) => r.endAt != null);
    const btn = document.getElementById('btn-sleep-action');
    if (ongoing) {
      document.getElementById('sleep-last').textContent =
        `正在睡：${formatTime(ongoing.startAt)} 起`;
      document.getElementById('sleep-since').textContent =
        `已睡：${sinceText(ongoing.startAt)}`;
      btn.textContent = '结束睡觉';
      btn.dataset.mode = 'end';
    } else {
      if (lastWake) {
        document.getElementById('sleep-last').textContent =
          `上次睡醒：${formatTime(lastWake.endAt)}`;
        document.getElementById('sleep-since').textContent =
          `距睡醒：${sinceText(lastWake.endAt)}`;
      } else {
        document.getElementById('sleep-last').textContent = '上次睡醒：—';
        document.getElementById('sleep-since').textContent = '距睡醒：—';
      }
      btn.textContent = '开始睡觉';
      btn.dataset.mode = 'start';
    }
  }

  // —— 今天列表 ——
  async function renderTodayList() {
    const tab = state.todayTab;
    const today = new Date();
    const { feeding, diaper, sleep } = await loadAll();
    const listEl = document.getElementById('today-list');

    document.querySelectorAll('#today-tabs .tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === tab);
    });
    document.getElementById('today-stats-feeding').classList.toggle('hidden', tab !== 'feeding');
    document.getElementById('today-stats-diaper').classList.toggle('hidden', tab !== 'diaper');
    document.getElementById('today-stats-sleep').classList.toggle('hidden', tab !== 'sleep');

    const dayFeed = filterByDay(feeding, 'at', today);
    const dayDiaper = filterByDay(diaper, 'at', today);
    const daySleep = filterByDay(sleep, 'startAt', today).filter((r) => r.endAt);

    document.getElementById('today-total-ml').textContent =
      `${dayFeed.reduce((s, r) => s + r.amountMl, 0)}ml`;
    document.getElementById('today-feed-count').textContent = `${dayFeed.length}次`;
    document.getElementById('today-diaper-count').textContent = `${dayDiaper.length}次`;
    document.getElementById('today-sleep-total').textContent = formatDuration(
      sleepMsOnDay(sleep, today)
    );

    listEl.innerHTML = '';
    if (tab === 'feeding') {
      dayFeed.sort((a, b) => b.at - a.at).forEach((r) => {
        listEl.appendChild(recordRow(r.at, `${r.amountMl}ml`, 'feeding', r.id, true));
      });
    } else if (tab === 'diaper') {
      dayDiaper.sort((a, b) => b.at - a.at).forEach((r) => {
        listEl.appendChild(
          recordRow(r.at, DIAPER_LABEL[r.type], 'diaper', r.id, true)
        );
      });
    } else {
      daySleep
        .sort((a, b) => b.startAt - a.startAt)
        .forEach((r) => {
          const dur = formatDuration(r.endAt - r.startAt);
          listEl.appendChild(
            recordRow(
              r.startAt,
              `${formatTime(r.startAt)}–${formatTime(r.endAt)} ${dur}`,
              'sleep',
              r.id,
              true
            )
          );
        });
    }
  }

  function recordRow(timeTs, detail, type, id, editable) {
    const li = document.createElement('li');
    li.className = 'record-item';
    const time = formatTime(timeTs);
    li.innerHTML = `
      <span class="time">${time}</span>
      <span class="detail">${detail}</span>
      ${editable ? `<button type="button" class="btn-icon edit-record" data-type="${type}" data-id="${id}">✏️</button>` : ''}
    `;
    return li;
  }

  // —— 某天详情 ——
  async function renderDayView() {
    const date = state.dayViewDate || new Date();
    const tab = state.dayTab;
    const editable = isToday(date.getTime());
    document.getElementById('day-title').textContent = dayLabel(date);

    const { feeding, diaper, sleep } = await loadAll();
    const listEl = document.getElementById('day-list');

    document.querySelectorAll('#day-tabs .tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === tab);
    });
    document.getElementById('day-stats-feeding').classList.toggle('hidden', tab !== 'feeding');
    document.getElementById('day-stats-diaper').classList.toggle('hidden', tab !== 'diaper');
    document.getElementById('day-stats-sleep').classList.toggle('hidden', tab !== 'sleep');

    const dayFeed = filterByDay(feeding, 'at', date);
    const dayDiaper = filterByDay(diaper, 'at', date);

    document.getElementById('day-total-ml').textContent =
      `${dayFeed.reduce((s, r) => s + r.amountMl, 0)}ml`;
    document.getElementById('day-feed-count').textContent = `${dayFeed.length}次`;
    document.getElementById('day-diaper-count').textContent = `${dayDiaper.length}次`;
    document.getElementById('day-sleep-total').textContent = formatDuration(
      sleepMsOnDay(sleep, date)
    );

    listEl.innerHTML = '';
    if (!editable) {
      const tip = document.createElement('li');
      tip.className = 'record-item muted-tip';
      tip.textContent = '昨天及更早仅保留汇总，不提供明细列表';
      listEl.appendChild(tip);
      return;
    }
    if (tab === 'feeding') {
      dayFeed.sort((a, b) => b.at - a.at).forEach((r) => {
        listEl.appendChild(recordRow(r.at, `${r.amountMl}ml`, 'feeding', r.id, true));
      });
    } else if (tab === 'diaper') {
      dayDiaper.sort((a, b) => b.at - a.at).forEach((r) => {
        listEl.appendChild(
          recordRow(r.at, DIAPER_LABEL[r.type], 'diaper', r.id, true)
        );
      });
    } else {
      filterByDay(sleep, 'startAt', date)
        .filter((r) => r.endAt)
        .sort((a, b) => b.startAt - a.startAt)
        .forEach((r) => {
          listEl.appendChild(
            recordRow(
              r.startAt,
              `${formatTime(r.startAt)}–${formatTime(r.endAt)} ${formatDuration(r.endAt - r.startAt)}`,
              'sleep',
              r.id,
              true
            )
          );
        });
    }
  }

  // —— 7天汇总 ——
  async function renderSummary() {
    const { feeding, diaper, sleep } = await loadAll();
    const ul = document.getElementById('summary-list');
    ul.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayFeed = filterByDay(feeding, 'at', d);
      const ml = dayFeed.reduce((s, r) => s + r.amountMl, 0);
      const sleepTotal = formatDurationShort(sleepMsOnDay(sleep, d));
      const li = document.createElement('li');
      li.innerHTML = `
        <button type="button" class="summary-row" data-offset="${i}">
          <span class="label">${dayLabel(d)}</span>
          <span class="stats">${ml}ml</span>
          <span class="stats">${sleepTotal}</span>
          <span class="arrow">&gt;</span>
        </button>
      `;
      ul.appendChild(li);
    }
  }

  // —— 刷新 ——
  async function refresh() {
    await renderHomeCards();
    await renderTodayList();
    if (document.getElementById('view-summary').classList.contains('active')) {
      await renderSummary();
    }
    if (document.getElementById('view-day').classList.contains('active')) {
      await renderDayView();
    }
  }

  function updateSleepEndDuration() {
    const start = getDatetimeInput('modal-sleep-end-start');
    const end = getDatetimeInput('modal-sleep-end-end');
    document.getElementById('modal-sleep-duration').textContent = formatDuration(end - start);
  }

  /** @param {number|null} ml 快捷奶量；null 表示自定义 */
  function openFeedingConfirm(ml) {
    const now = Date.now();
    const isCustom = ml == null;
    const mlInput = document.getElementById('modal-feeding-ml');
    setDatetimeInput('modal-feeding-time', now);
    if (isCustom) {
      mlInput.value = '';
      mlInput.readOnly = false;
      mlInput.placeholder = '请输入毫升';
      mlInput.classList.remove('preset');
    } else {
      mlInput.value = String(ml);
      mlInput.readOnly = true;
      mlInput.placeholder = '';
      mlInput.classList.add('preset');
    }
    openModal('modal-feeding');
    if (isCustom) {
      requestAnimationFrame(() => mlInput.focus());
    }
  }

  function openDiaperConfirm(type) {
    state.pending.diaperType = type;
    document.getElementById('modal-diaper-type').textContent = DIAPER_LABEL[type];
    setDatetimeInput('modal-diaper-time', Date.now());
    openModal('modal-diaper');
  }

  async function openSleepStartConfirm() {
    setDatetimeInput('modal-sleep-start-time', Date.now());
    openModal('modal-sleep-start');
  }

  async function openSleepEndConfirm() {
    const ongoing = await BabyDB.sleep.getOngoing();
    if (!ongoing) return;
    state.pending.ongoingSleepId = ongoing.id;
    setDatetimeInput('modal-sleep-end-start', ongoing.startAt);
    setDatetimeInput('modal-sleep-end-end', Date.now());
    updateSleepEndDuration();
    openModal('modal-sleep-end');
  }

  // —— 编辑页 ——
  async function openEdit(type, id) {
    state.editType = type;
    state.editId = id;
    if (type === 'feeding') {
      const r = await BabyDB.feeding.get(id);
      document.getElementById('edit-feeding-time').value = formatDateTimeLocal(r.at);
      document.getElementById('edit-feeding-ml').value = r.amountMl;
      document.getElementById('edit-feeding-note').value = r.note || '';
      showView('view-edit-feeding');
    } else if (type === 'diaper') {
      const r = await BabyDB.diaper.get(id);
      document.getElementById('edit-diaper-time').value = formatDateTimeLocal(r.at);
      document.querySelector(
        `input[name="edit-diaper-type"][value="${r.type}"]`
      ).checked = true;
      showView('view-edit-diaper');
    } else if (type === 'sleep') {
      const r = await BabyDB.sleep.get(id);
      document.getElementById('edit-sleep-start').value = formatDateTimeLocal(r.startAt);
      document.getElementById('edit-sleep-end').value = r.endAt
        ? formatDateTimeLocal(r.endAt)
        : '';
      updateEditSleepDuration();
      showView('view-edit-sleep');
    }
  }

  function updateEditSleepDuration() {
    const s = parseDateTimeLocal(document.getElementById('edit-sleep-start').value);
    const eVal = document.getElementById('edit-sleep-end').value;
    const el = document.getElementById('edit-sleep-duration');
    if (!eVal) {
      el.textContent = '—';
      return;
    }
    const e = parseDateTimeLocal(eVal);
    el.textContent = formatDuration(e - s);
  }

  async function editLast(type) {
    const { feeding, diaper, sleep } = await loadAll();
    let id = null;
    if (type === 'feeding' && feeding[0]) id = feeding[0].id;
    if (type === 'diaper' && diaper[0]) id = diaper[0].id;
    if (type === 'sleep') {
      const ongoing = sleep.find((r) => r.endAt == null);
      const last = sleep[0];
      if (ongoing) id = ongoing.id;
      else if (last) id = last.id;
    }
    if (!id) {
      showToast('暂无记录可编辑');
      return;
    }
    if (!isToday(
      type === 'sleep'
        ? (await BabyDB.sleep.get(id)).startAt
        : (await (type === 'feeding' ? BabyDB.feeding : BabyDB.diaper).get(id)).at
    )) {
      showToast('仅可编辑今天的记录');
      return;
    }
    state.returnView = 'home';
    openEdit(type, id);
  }

  // —— 事件绑定 ——
  function bindEvents() {
    document.getElementById('feeding-quick').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-ml]');
      if (!btn) return;
      openFeedingConfirm(Number(btn.dataset.ml));
    });

    document.getElementById('btn-custom-ml').addEventListener('click', () => {
      openFeedingConfirm(null);
    });

    document.getElementById('diaper-quick').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-type]');
      if (!btn) return;
      openDiaperConfirm(btn.dataset.type);
    });

    document.getElementById('btn-sleep-action').addEventListener('click', async () => {
      const mode = document.getElementById('btn-sleep-action').dataset.mode;
      if (mode === 'end') await openSleepEndConfirm();
      else await openSleepStartConfirm();
    });

    document.querySelectorAll('.edit-last').forEach((btn) => {
      btn.addEventListener('click', () => editLast(btn.dataset.type));
    });

    document.getElementById('today-tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (!tab) return;
      state.todayTab = tab.dataset.tab;
      renderTodayList();
    });

    document.getElementById('day-tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (!tab) return;
      state.dayTab = tab.dataset.tab;
      renderDayView();
    });

    document.getElementById('link-summary').addEventListener('click', (e) => {
      e.preventDefault();
      showView('view-summary');
      renderSummary();
    });

    document.getElementById('btn-seed-demo').addEventListener('click', async () => {
      const empty = await BabyDB.isEmpty();
      await importDemoAndRefresh(empty);
    });

    document.getElementById('btn-clear-data').addEventListener('click', async () => {
      if (!confirm('确定清空全部喂奶、尿布、睡觉记录？此操作不可恢复。')) return;
      await BabyDB.clearAll();
      localStorage.removeItem('baby-feed-demo-imported');
      showToast('已清空全部数据');
      await refresh();
    });

    document.getElementById('summary-back').addEventListener('click', () => {
      showView('view-home');
    });

    document.getElementById('day-back').addEventListener('click', () => {
      showView('view-summary');
      renderSummary();
    });

    document.getElementById('summary-list').addEventListener('click', (e) => {
      const row = e.target.closest('.summary-row');
      if (!row) return;
      const d = new Date();
      d.setDate(d.getDate() - Number(row.dataset.offset));
      state.dayViewDate = d;
      state.dayTab = 'feeding';
      showView('view-day');
      renderDayView();
    });

    document.getElementById('today-list').addEventListener('click', (e) => {
      const btn = e.target.closest('.edit-record');
      if (!btn) return;
      state.returnView = 'home';
      openEdit(btn.dataset.type, btn.dataset.id);
    });

    document.getElementById('day-list').addEventListener('click', (e) => {
      const btn = e.target.closest('.edit-record');
      if (!btn) return;
      state.returnView = 'day';
      openEdit(btn.dataset.type, btn.dataset.id);
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal(`modal-${btn.dataset.close}`);
      });
    });

    ['modal-sleep-end-start', 'modal-sleep-end-end'].forEach((id) => {
      document.getElementById(id).addEventListener('change', updateSleepEndDuration);
    });

    document.getElementById('confirm-feeding').addEventListener('click', async () => {
      const at = getDatetimeInput('modal-feeding-time');
      const ml = Number(document.getElementById('modal-feeding-ml').value);
      if (!ml || ml < 1) {
        showToast('请输入有效奶量');
        return;
      }
      await BabyDB.feeding.add({ at, amountMl: ml });
      closeModal('modal-feeding');
      showToast(`✓ 已记录${ml}ml`);
      refresh();
    });

    document.getElementById('confirm-diaper').addEventListener('click', async () => {
      const at = getDatetimeInput('modal-diaper-time');
      const type = state.pending.diaperType;
      await BabyDB.diaper.add({ at, type });
      closeModal('modal-diaper');
      showToast(`✓ 已记录${DIAPER_LABEL[type]}`);
      refresh();
    });

    document.getElementById('confirm-sleep-start').addEventListener('click', async () => {
      const startAt = getDatetimeInput('modal-sleep-start-time');
      const ongoing = await BabyDB.sleep.getOngoing();
      if (ongoing) {
        showToast('已有进行中的睡眠');
        closeModal('modal-sleep-start');
        return;
      }
      await BabyDB.sleep.addStart({ startAt });
      closeModal('modal-sleep-start');
      showToast('✓ 已开始睡觉');
      refresh();
    });

    document.getElementById('confirm-sleep-end').addEventListener('click', async () => {
      const id = state.pending.ongoingSleepId;
      const startAt = getDatetimeInput('modal-sleep-end-start');
      const endAt = getDatetimeInput('modal-sleep-end-end');
      if (endAt <= startAt) {
        showToast('结束时间须晚于开始时间');
        return;
      }
      await BabyDB.sleep.endOngoing(id, endAt);
      closeModal('modal-sleep-end');
      showToast(`✓ 已结束睡觉，${formatDuration(endAt - startAt)}`);
      refresh();
    });

    document.querySelectorAll('.edit-back').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.returnView === 'day') showView('view-day');
        else showView('view-home');
        refresh();
      });
    });

    document.getElementById('edit-feeding-save').addEventListener('click', async () => {
      const at = parseDateTimeLocal(document.getElementById('edit-feeding-time').value);
      const amountMl = Number(document.getElementById('edit-feeding-ml').value);
      const note = document.getElementById('edit-feeding-note').value;
      await BabyDB.feeding.update(state.editId, { at, amountMl, note });
      showToast('已保存');
      showView(state.returnView === 'day' ? 'view-day' : 'view-home');
      refresh();
    });

    document.getElementById('edit-feeding-delete').addEventListener('click', async () => {
      if (!confirm('确定删除这条喂奶记录？')) return;
      await BabyDB.feeding.remove(state.editId);
      showToast('已删除');
      showView(state.returnView === 'day' ? 'view-day' : 'view-home');
      refresh();
    });

    document.getElementById('edit-diaper-save').addEventListener('click', async () => {
      const at = parseDateTimeLocal(document.getElementById('edit-diaper-time').value);
      const type = document.querySelector('input[name="edit-diaper-type"]:checked').value;
      await BabyDB.diaper.update(state.editId, { at, type });
      showToast('已保存');
      showView(state.returnView === 'day' ? 'view-day' : 'view-home');
      refresh();
    });

    document.getElementById('edit-diaper-delete').addEventListener('click', async () => {
      if (!confirm('确定删除这条尿布记录？')) return;
      await BabyDB.diaper.remove(state.editId);
      showToast('已删除');
      showView(state.returnView === 'day' ? 'view-day' : 'view-home');
      refresh();
    });

    document.getElementById('edit-sleep-start').addEventListener('change', updateEditSleepDuration);
    document.getElementById('edit-sleep-end').addEventListener('change', updateEditSleepDuration);

    document.getElementById('edit-sleep-save').addEventListener('click', async () => {
      const startAt = parseDateTimeLocal(document.getElementById('edit-sleep-start').value);
      const endVal = document.getElementById('edit-sleep-end').value;
      const endAt = endVal ? parseDateTimeLocal(endVal) : null;
      await BabyDB.sleep.update(state.editId, { startAt, endAt });
      showToast('已保存');
      showView(state.returnView === 'day' ? 'view-day' : 'view-home');
      refresh();
    });

    document.getElementById('edit-sleep-delete').addEventListener('click', async () => {
      if (!confirm('确定删除这条睡觉记录？')) return;
      await BabyDB.sleep.remove(state.editId);
      showToast('已删除');
      showView(state.returnView === 'day' ? 'view-day' : 'view-home');
      refresh();
    });

    window.addEventListener('hashchange', routeFromHash);
  }

  function routeFromHash() {
    const h = (location.hash || '#home').slice(1);
    const map = {
      home: 'view-home',
      summary: 'view-summary',
      day: 'view-day',
    };
    const id = map[h] || 'view-home';
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
    if (id === 'view-summary') renderSummary();
  }

  function startTick() {
    clearInterval(tickTimer);
    tickTimer = setInterval(() => {
      if (document.getElementById('view-home').classList.contains('active')) {
        renderHomeCards();
      }
    }, 60000);
  }

  async function importDemoAndRefresh(replace) {
    const ok = await BabySeed.importDemo({ replace });
    if (ok) {
      showToast('✓ 演示数据已导入');
      await refresh();
    }
    return ok;
  }

  async function maybeOfferDemo() {
    if (BabySeed.wasOffered()) return;
    if (!(await BabyDB.isEmpty())) return;
    BabySeed.markOffered();
    setTimeout(async () => {
      if (!(await BabyDB.isEmpty())) return;
      if (confirm('暂无记录。是否导入演示数据以便体验功能？')) {
        await importDemoAndRefresh(true);
      }
    }, 600);
  }

  async function init() {
    await BabyDB.init();
    bindEvents();
    routeFromHash();
    await refresh();
    startTick();
    maybeOfferDemo();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
