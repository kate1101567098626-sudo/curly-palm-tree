/* MOTORHAUS demo store — one source of truth for the website and the CRM.
   Persists in localStorage, syncs across tabs. No backend, no real data. */
(function () {
  'use strict';

  var KEY = 'motorhaus.demo.v1';
  var SEED = window.MH_SEED;
  if (!SEED) throw new Error('MOTORHAUS seed not loaded');

  var memory = null;
  var listeners = [];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function uid(prefix) { return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return iso(new Date()); }
  function addDays(dateStr, n) {
    var p = String(dateStr).slice(0, 10).split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0);
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  function timeMin(t) { var p = String(t || '09:00').split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function minTime(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function normalizePhone(p) { return String(p || '').replace(/[^\d]/g, ''); }
  function normalizePlate(p) { return String(p || '').toUpperCase().replace(/[^A-ZА-ЯІЇЄ0-9]/g, ''); }
  function normalizeVin(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  /* ---------- money ---------- */

  function calcEstimate(est) {
    var labor = 0, parts = 0, discount = 0, approved = 0;
    (est.items || []).forEach(function (it) {
      it.qty = Number(it.qty) || 0;
      it.labor = Number(it.labor) || 0;
      it.parts = Number(it.parts) || 0;
      it.discount = Number(it.discount) || 0;
      var base = it.qty * (it.labor + it.parts);
      it.sum = Math.round(base - it.discount);
      labor += it.qty * it.labor;
      parts += it.qty * it.parts;
      discount += it.discount;
      if (it.approved !== false) approved += it.sum;
    });
    est.laborSubtotal = Math.round(labor);
    est.partsSubtotal = Math.round(parts);
    est.discountTotal = Math.round(discount);
    est.subtotal = Math.round(labor + parts - discount);
    est.taxRate = Number(est.taxRate) || 0;
    est.tax = Math.round(est.subtotal * est.taxRate / 100);
    est.total = est.subtotal + est.tax;
    est.approvedTotal = Math.round(approved * (1 + est.taxRate / 100));
    return est;
  }

  function prepare(s) {
    s.estimates.forEach(function (e) {
      if (e.status === 'approved') e.items.forEach(function (it) { it.approved = true; });
      if (e.status === 'declined') e.items.forEach(function (it) { it.approved = false; });
      calcEstimate(e);
    });
    s.workorders.forEach(function (w) {
      w.tasks = w.tasks || [];
      w.parts = w.parts || [];
      if (!w.status) w.status = 'queued';
    });
    s.vehicles.forEach(function (v) {
      v.status = v.status || 'active';
      if (!s.history.filter(function (h) { return h.vehicleId === v.id; }).length && v.mileage) {
        // no synthetic history: keep the record honest
      }
    });
    return s;
  }

  function seedState() {
    var s = clone({
      version: SEED.version,
      createdAt: new Date().toISOString(),
      staff: SEED.staff,
      bays: SEED.bays,
      services: SEED.services,
      customers: SEED.customers,
      vehicles: SEED.vehicles,
      appointments: SEED.appointments,
      inspections: SEED.inspections,
      estimates: SEED.estimates,
      workorders: SEED.workorders,
      parts: SEED.parts,
      payments: SEED.payments,
      reminders: SEED.reminders,
      history: SEED.history,
      activity: SEED.activity,
      users: SEED.users,
      settings: SEED.settings
    });
    return prepare(s);
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === SEED.version && Array.isArray(parsed.customers)) return prepare(parsed);
      }
    } catch (e) { /* corrupted storage falls back to a fresh seed */ }
    var fresh = seedState();
    try { localStorage.setItem(KEY, JSON.stringify(fresh)); } catch (e) { memory = fresh; }
    return fresh;
  }

  function state() {
    if (memory) return memory;
    return read();
  }

  function commit(s, meta) {
    s.updatedAt = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { memory = s; }
    var detail = meta || {};
    listeners.slice().forEach(function (fn) {
      try { fn({ type: 'change', detail: detail }); } catch (e) { if (window.console) console.error(e); }
    });
    try { window.dispatchEvent(new CustomEvent('motorhaus:change', { detail: detail })); } catch (e) {}
  }

  function reset() {
    memory = null;
    try { localStorage.removeItem(KEY); } catch (e) {}
    var fresh = seedState();
    memory = fresh;
    try { localStorage.setItem(KEY, JSON.stringify(fresh)); } catch (e) {}
    listeners.slice().forEach(function (fn) { try { fn({ type: 'reset' }); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent('motorhaus:change', { detail: { type: 'reset' } })); } catch (e) {}
    return fresh;
  }

  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    memory = null;
    listeners.slice().forEach(function (fn) { try { fn({ type: 'external' }); } catch (err) {} });
    try { window.dispatchEvent(new CustomEvent('motorhaus:change', { detail: { type: 'external' } })); } catch (err) {}
  });

  function log(s, entity, kind, text, user) {
    s.activity.unshift({ id: uid('ac'), entity: entity, kind: kind, text: text, user: user || 'u1', at: new Date().toISOString() });
    if (s.activity.length > 160) s.activity.length = 160;
  }

  /* ---------- service helpers ---------- */

  function serviceById(id) { return find(state().services, id); }
  function serviceNames(ids) {
    var list = state().services;
    return (ids || []).map(function (id) {
      var s = find(list, id);
      return s ? s.short || s.name : id;
    }).filter(Boolean);
  }
  function durationOf(ids) {
    var list = state().services;
    return (ids || []).reduce(function (n, id) {
      var s = find(list, id);
      return n + (s ? s.duration : 60);
    }, 0) || 60;
  }
  function priceOf(ids) {
    var list = state().services;
    return (ids || []).reduce(function (n, id) {
      var s = find(list, id);
      return n + (s ? s.price : 0);
    }, 0);
  }

  /* ---------- conflict-aware scheduling ---------- */

  function overlaps(aStart, aDur, bStart, bDur) {
    return aStart < bStart + bDur && bStart < aStart + aDur;
  }

  function conflict(s, data, ignoreId) {
    var start = timeMin(data.time);
    var dur = Number(data.duration) || 60;
    return s.appointments.some(function (a) {
      if (a.id === ignoreId) return false;
      if (a.date !== data.date) return false;
      if (['cancelled', 'no_show'].indexOf(a.status) >= 0) return false;
      if (data.techId && a.techId === data.techId && overlaps(start, dur, timeMin(a.time), Number(a.duration) || 60)) {
        return { type: 'tech', techId: a.techId };
      }
      if (data.bayId && a.bayId === data.bayId && overlaps(start, dur, timeMin(a.time), Number(a.duration) || 60)) {
        return { type: 'bay', bayId: a.bayId };
      }
      return false;
    }) || null;
  }

  function freeResources(s, date, time, duration, techId) {
    var conflictList = s.appointments.filter(function (a) {
      if (a.date !== date) return false;
      if (['cancelled', 'no_show'].indexOf(a.status) >= 0) return false;
      return overlaps(timeMin(time), duration, timeMin(a.time), Number(a.duration) || 60);
    });
    var bays = s.bays.filter(function (b) { return !conflictList.some(function (a) { return a.bayId === b.id; }); });
    var techs = s.staff.filter(function (t) {
      return t.active && ['master', 'diagnostic', 'electric', 'mechanic', 'tire'].indexOf(t.role) >= 0 &&
        !conflictList.some(function (a) { return a.techId === t.id; }) &&
        (!techId || t.id === techId);
    });
    return { bays: bays, techs: techs };
  }

  function slots(date, opts) {
    opts = opts || {};
    var s = state();
    var dur = Number(opts.duration) || 60;
    var out = [];
    for (var m = 9 * 60; m <= 17 * 60; m += 30) {
      var t = minTime(m);
      var res = freeResources(s, date, t, dur, opts.techId);
      var past = date === today() && m <= (new Date().getHours() * 60 + new Date().getMinutes());
      out.push({ time: t, available: !past && res.bays.length > 0 && res.techs.length > 0, bays: res.bays.length, techs: res.techs.length });
    }
    return out;
  }

  /* ---------- customers & vehicles ---------- */

  function createCustomer(data) {
    var s = state();
    var c = {
      id: uid('c'), name: String(data.name || '').trim(), phone: data.phone || '', email: data.email || '',
      type: data.type === 'fleet' ? 'fleet' : 'private', source: data.source || 'CRM',
      since: data.since || today(), preferred: data.preferred || 'phone', consent: data.consent !== false,
      notes: data.notes || '', tags: data.tags || []
    };
    if (!c.name) throw new Error('Укажите имя клиента');
    s.customers.unshift(c);
    log(s, c.id, 'customer', 'Клиент создан: ' + c.name, data.user || 'u2');
    commit(s, { entity: 'customer', id: c.id, action: 'create' });
    return c;
  }

  function updateCustomer(id, patch) {
    var s = state();
    var c = find(s.customers, id);
    if (!c) return null;
    Object.keys(patch).forEach(function (k) { c[k] = patch[k]; });
    log(s, id, 'customer', 'Карточка клиента обновлена: ' + c.name, patch.user || 'u2');
    commit(s, { entity: 'customer', id: id, action: 'update' });
    return c;
  }

  function createVehicle(data) {
    var s = state();
    var v = {
      id: uid('v'), customerId: data.customerId || null, make: data.make || '', model: data.model || '',
      year: Number(data.year) || new Date().getFullYear(), body: data.body || '', engine: data.engine || '',
      fuel: data.fuel || 'Бензин', transmission: data.transmission || 'АКПП', plate: data.plate || '',
      vin: data.vin || '', mileage: Number(data.mileage) || 0, color: data.color || '',
      lastService: data.lastService || null, nextService: data.nextService || addDays(today(), 180),
      notes: data.notes || '', status: 'active'
    };
    if (!v.make || !v.model) throw new Error('Укажите марку и модель автомобиля');
    if (!v.customerId) throw new Error('Автомобиль должен быть привязан к клиенту');
    s.vehicles.unshift(v);
    log(s, v.id, 'vehicle', 'Автомобиль добавлен: ' + v.make + ' ' + v.model, data.user || 'u2');
    commit(s, { entity: 'vehicle', id: v.id, action: 'create' });
    return v;
  }

  function updateVehicle(id, patch) {
    var s = state();
    var v = find(s.vehicles, id);
    if (!v) return null;
    Object.keys(patch).forEach(function (k) {
      v[k] = ['year', 'mileage'].indexOf(k) >= 0 ? Number(patch[k]) || 0 : patch[k];
    });
    log(s, id, 'vehicle', 'Автомобиль обновлён: ' + v.make + ' ' + v.model, patch.user || 'u2');
    commit(s, { entity: 'vehicle', id: id, action: 'update' });
    return v;
  }

  /* ---------- appointments ---------- */

  function nextRef(s, prefix) {
    var year = new Date().getFullYear();
    var max = 0;
    var re = new RegExp('^' + prefix + '-' + year + '-(\\d+)$');
    var lists = prefix === 'MH' ? s.appointments : prefix === 'ЗН' ? s.workorders : [];
    lists.forEach(function (x) {
      var m = re.exec(x.ref || x.number || '');
      if (m) max = Math.max(max, +m[1]);
    });
    if (!max) max = prefix === 'MH' ? 2410 : 311;
    return prefix + '-' + year + '-' + String(max + 1).padStart(4, '0');
  }

  function createBooking(payload) {
    var s = state();
    var cust = payload.customer || {};
    var veh = payload.vehicle || {};
    var phoneN = normalizePhone(cust.phone);
    var email = String(cust.email || '').toLowerCase();
    var customer = s.customers.filter(function (c) {
      return (phoneN && normalizePhone(c.phone) === phoneN) || (email && String(c.email || '').toLowerCase() === email);
    })[0];
    var customerCreated = false;
    if (!customer) {
      customer = {
        id: uid('c'), name: cust.name, phone: cust.phone, email: cust.email || '',
        type: payload.customerType === 'fleet' ? 'fleet' : 'private', source: 'Сайт',
        since: today(), preferred: cust.preferred || 'phone', consent: !!cust.consent,
        notes: 'Создан из онлайн-записи motorhaus.demo.' + (cust.comment ? ' Комментарий: ' + cust.comment : ''),
        tags: ['Сайт']
      };
      s.customers.unshift(customer);
      customerCreated = true;
    }
    var plateN = normalizePlate(veh.plate);
    var vinN = normalizeVin(veh.vin);
    var vehicle = s.vehicles.filter(function (v) {
      if (v.customerId !== customer.id) return false;
      return (plateN && normalizePlate(v.plate) === plateN) || (vinN && normalizeVin(v.vin) === vinN);
    })[0];
    var vehicleCreated = false;
    if (!vehicle) {
      vehicle = {
        id: uid('v'), customerId: customer.id, make: veh.make, model: veh.model, year: Number(veh.year) || new Date().getFullYear(),
        body: veh.body || '—', engine: veh.engine || '—', fuel: veh.fuel || 'Бензин', transmission: veh.transmission || 'АКПП',
        plate: veh.plate || '', vin: veh.vin || '', mileage: Number(veh.mileage) || 0, color: veh.color || '',
        lastService: null, nextService: addDays(today(), 180), notes: 'Добавлен из онлайн-записи.', status: 'active'
      };
      s.vehicles.unshift(vehicle);
      vehicleCreated = true;
    } else if (Number(veh.mileage) > Number(vehicle.mileage || 0)) {
      vehicle.mileage = Number(veh.mileage);
    }

    var date = payload.date;
    var time = payload.time;
    var duration = Number(payload.duration) || durationOf(payload.serviceIds) || 60;
    if (!date || !time) throw new Error('Выберите дату и время');
    var techId = payload.techId || null;
    var bayId = payload.bayId || null;
    if (!techId || !bayId) {
      var free = freeResources(s, date, time, duration, techId);
      if (!techId && free.techs.length) techId = free.techs[0].id;
      if (!bayId && free.bays.length) bayId = free.bays[0].id;
    }
    var clash = conflict(s, { date: date, time: time, duration: duration, techId: techId, bayId: bayId });
    if (clash) throw new Error('Выбранное время уже занято. Пожалуйста, выберите другой слот.');

    var appt = {
      id: uid('a'), ref: nextRef(s, 'MH'), customerId: customer.id, vehicleId: vehicle.id,
      serviceIds: payload.serviceIds || [], date: date, time: time, duration: duration,
      techId: techId, bayId: bayId, status: 'new', source: 'Сайт',
      notes: [payload.customer && payload.customer.comment, payload.notes].filter(Boolean).join(' '),
      createdAt: new Date().toISOString(), website: true
    };
    s.appointments.unshift(appt);
    log(s, appt.id, 'appointment', 'Онлайн-запись ' + appt.ref + ': ' + serviceNames(appt.serviceIds).join(', ') + ' · ' + vehicle.make + ' ' + vehicle.model, 'site');
    commit(s, { entity: 'appointment', id: appt.id, action: 'create', origin: 'website' });
    return { appointment: appt, customer: customer, vehicle: vehicle, customerCreated: customerCreated, vehicleCreated: vehicleCreated };
  }

  function createAppointment(data) {
    var s = state();
    var duration = Number(data.duration) || durationOf(data.serviceIds) || 60;
    var clash = conflict(s, { date: data.date, time: data.time, duration: duration, techId: data.techId, bayId: data.bayId });
    if (clash) throw new Error(clash.type === 'tech' ? 'Техник уже занят в это время' : 'Бокс уже занят в это время');
    var appt = {
      id: uid('a'), ref: nextRef(s, 'MH'), customerId: data.customerId, vehicleId: data.vehicleId,
      serviceIds: data.serviceIds || [], date: data.date, time: data.time, duration: duration,
      techId: data.techId || null, bayId: data.bayId || null, status: data.status || 'confirmed',
      source: data.source || 'CRM', notes: data.notes || '', createdAt: new Date().toISOString()
    };
    s.appointments.unshift(appt);
    log(s, appt.id, 'appointment', 'Запись создана: ' + appt.ref, data.user || 'u2');
    commit(s, { entity: 'appointment', id: appt.id, action: 'create' });
    return appt;
  }

  function updateAppointment(id, patch) {
    var s = state();
    var a = find(s.appointments, id);
    if (!a) return null;
    var next = {
      date: patch.date || a.date, time: patch.time || a.time,
      duration: patch.duration != null ? Number(patch.duration) : a.duration,
      techId: patch.techId !== undefined ? patch.techId : a.techId,
      bayId: patch.bayId !== undefined ? patch.bayId : a.bayId
    };
    if (['cancelled', 'no_show'].indexOf(patch.status || a.status) < 0 && patch.status !== 'done') {
      var clash = conflict(s, next, id);
      if (clash) throw new Error(clash.type === 'tech' ? 'Техник уже занят в это время' : 'Бокс уже занят в это время');
    }
    Object.keys(patch).forEach(function (k) { a[k] = patch[k]; });
    if (patch.serviceIds) a.duration = durationOf(patch.serviceIds);
    log(s, id, 'appointment', 'Запись ' + a.ref + ' обновлена', patch.user || 'u2');
    commit(s, { entity: 'appointment', id: id, action: 'update' });
    return a;
  }

  function setAppointmentStatus(id, status, user) {
    var s = state();
    var a = find(s.appointments, id);
    if (!a) return null;
    if (status === 'confirmed' && (!a.techId || !a.bayId)) {
      var free = freeResources(s, a.date, a.time, a.duration, a.techId);
      if (!a.techId && free.techs.length) a.techId = free.techs[0].id;
      if (!a.bayId && free.bays.length) a.bayId = free.bays[0].id;
    }
    a.status = status;
    log(s, id, 'appointment', 'Запись ' + a.ref + ': статус «' + appointmentStatusLabel(status) + '»', user || 'u2');
    commit(s, { entity: 'appointment', id: id, action: 'status' });
    return a;
  }

  function appointmentStatusLabel(id) {
    return {
      new: 'Новая заявка', pending: 'Ожидает подтверждения', confirmed: 'Подтверждена',
      arrived: 'Автомобиль принят', in_progress: 'В работе', done: 'Завершена',
      cancelled: 'Отменена', no_show: 'Клиент не приехал'
    }[id] || id;
  }

  /* ---------- inspections ---------- */

  function saveInspection(data) {
    var s = state();
    var insp = data.id ? find(s.inspections, data.id) : s.inspections.filter(function (i) { return i.appointmentId && i.appointmentId === data.appointmentId; })[0];
    if (!insp) {
      insp = { id: uid('i'), createdAt: new Date().toISOString() };
      s.inspections.unshift(insp);
    }
    ['appointmentId', 'customerId', 'vehicleId', 'date', 'mileage', 'complaint', 'findings', 'urgency', 'techId', 'status', 'zones'].forEach(function (k) {
      if (data[k] !== undefined) insp[k] = k === 'mileage' ? Number(data[k]) || 0 : data[k];
    });
    if (!insp.date) insp.date = today();
    if (!insp.status) insp.status = 'draft';
    log(s, insp.id, 'inspection', 'Осмотр ' + (insp.status === 'done' ? 'завершён' : 'сохранён') + ': ' + (find(s.vehicles, insp.vehicleId) || {}).model, data.user || 'u3');
    commit(s, { entity: 'inspection', id: insp.id, action: 'save' });
    return insp;
  }

  /* ---------- estimates ---------- */

  function estimateNumber(s) {
    var max = 0;
    s.estimates.forEach(function (e) {
      var m = /-(\d+)$/.exec(e.number || '');
      if (m) max = Math.max(max, +m[1]);
    });
    return 'СМ-' + new Date().getFullYear() + '-' + String(Math.max(max + 1, 154)).padStart(4, '0');
  }

  function createEstimate(data) {
    var s = state();
    var est = {
      id: uid('e'), number: estimateNumber(s), customerId: data.customerId || null, vehicleId: data.vehicleId || null,
      appointmentId: data.appointmentId || null, inspectionId: data.inspectionId || null,
      status: 'draft', created: today(), decidedAt: null, manager: data.manager || 's6',
      note: data.note || 'Черновик сметы. Работы не начаты.', taxRate: Number(data.taxRate) || 0,
      items: (data.items || []).map(function (i) { return copyItem(i); })
    };
    calcEstimate(est);
    s.estimates.unshift(est);
    log(s, est.id, 'estimate', 'Смета ' + est.number + ' создана', data.user || 's6');
    commit(s, { entity: 'estimate', id: est.id, action: 'create' });
    return est;
  }

  function copyItem(i) {
    return {
      kind: i.kind === 'part' ? 'part' : 'labor', name: i.name || 'Позиция', qty: Number(i.qty) || 1,
      unit: i.unit || 'шт.', labor: Number(i.labor) || 0, parts: Number(i.parts) || 0,
      discount: Number(i.discount) || 0, partId: i.partId || null,
      approved: i.approved === false ? false : true, reason: i.reason || ''
    };
  }

  function updateEstimate(id, patch) {
    var s = state();
    var e = find(s.estimates, id);
    if (!e) return null;
    Object.keys(patch).forEach(function (k) { e[k] = patch[k]; });
    calcEstimate(e);
    log(s, id, 'estimate', 'Смета ' + e.number + ' обновлена', patch.user || 's6');
    commit(s, { entity: 'estimate', id: id, action: 'update' });
    return e;
  }

  function addEstimateItem(id, item) {
    var s = state();
    var e = find(s.estimates, id);
    if (!e) return null;
    e.items.push(copyItem(item));
    calcEstimate(e);
    commit(s, { entity: 'estimate', id: id, action: 'item' });
    return e;
  }

  function updateEstimateItem(id, index, patch) {
    var s = state();
    var e = find(s.estimates, id);
    if (!e || !e.items[index]) return null;
    Object.keys(patch).forEach(function (k) {
      e.items[index][k] = ['qty', 'labor', 'parts', 'discount'].indexOf(k) >= 0 ? Number(patch[k]) || 0 : patch[k];
    });
    calcEstimate(e);
    commit(s, { entity: 'estimate', id: id, action: 'item' });
    return e;
  }

  function removeEstimateItem(id, index) {
    var s = state();
    var e = find(s.estimates, id);
    if (!e) return null;
    e.items.splice(index, 1);
    calcEstimate(e);
    commit(s, { entity: 'estimate', id: id, action: 'item' });
    return e;
  }

  function decideEstimate(id, decision, opts) {
    opts = opts || {};
    var s = state();
    var e = find(s.estimates, id);
    if (!e) return null;
    if (['approved', 'partial', 'declined'].indexOf(decision) < 0) throw new Error('Недопустимое решение');
    if (e.status === 'approved' || e.status === 'declined') throw new Error('Смета уже закрыта');
    if (decision === 'partial') {
      var any = false;
      e.items.forEach(function (it, i) {
        var ok = opts.items ? !!opts.items[i] : it.approved !== false;
        it.approved = ok;
        if (!ok) { it.reason = opts.reason || 'Не согласовано клиентом'; } else { any = true; }
      });
      if (!any) throw new Error('Выберите хотя бы одну позицию для согласования');
      e.status = 'partial';
    } else if (decision === 'approved') {
      e.items.forEach(function (it) { it.approved = true; it.reason = ''; });
      e.status = 'approved';
    } else {
      e.items.forEach(function (it) { it.approved = false; it.reason = opts.reason || 'Отклонено клиентом'; });
      e.status = 'declined';
      e.declineReason = opts.reason || 'Отклонено клиентом';
    }
    e.decidedAt = today();
    calcEstimate(e);
    log(s, id, 'estimate', 'Смета ' + e.number + ': ' + ({ approved: 'согласована', partial: 'частично согласована', declined: 'отклонена' }[e.status]), opts.user || 'u2');

    if (e.status !== 'declined') {
      var wo = s.workorders.filter(function (w) { return w.estimateId === e.id; })[0];
      if (!wo) {
        var approvedItems = e.items.filter(function (it) { return it.approved !== false; });
        wo = {
          id: uid('w'), number: nextRef(s, 'ЗН'), customerId: e.customerId, vehicleId: e.vehicleId,
          appointmentId: e.appointmentId, estimateId: e.id, inspectionId: e.inspectionId,
          techId: null, bayId: e.appointmentId ? (find(s.appointments, e.appointmentId) || {}).techId : null,
          status: 'queued', created: today(), startedAt: null, dueAt: addDays(today(), 1), completedAt: null,
          mileage: (find(s.vehicles, e.vehicleId) || {}).mileage || 0,
          note: 'Создан автоматически после согласования сметы ' + e.number + '. Только согласованные работы.',
          tasks: approvedItems.filter(function (i) { return i.kind === 'labor'; }).map(function (i) { return { name: i.name, done: false, techId: null }; }),
          parts: approvedItems.filter(function (i) { return i.kind === 'part'; }).map(function (i) { return { partId: i.partId || null, name: i.name, qty: i.qty, price: i.parts }; }),
          laborHours: approvedItems.reduce(function (n, i) { return n + (i.kind === 'labor' ? 1 : 0); }, 0),
          autoCreated: true
        };
        if (!wo.bayId && e.appointmentId) wo.bayId = (find(s.appointments, e.appointmentId) || {}).bayId || null;
        s.workorders.unshift(wo);
        if (e.appointmentId) {
          var ap = find(s.appointments, e.appointmentId);
          if (ap && ['new', 'pending', 'confirmed', 'arrived'].indexOf(ap.status) >= 0) ap.status = 'in_progress';
        }
        log(s, wo.id, 'workorder', 'Создан заказ ' + wo.number + ' по согласованной смете ' + e.number, opts.user || 'u2');
      }
    }
    commit(s, { entity: 'estimate', id: id, action: 'decision' });
    return e;
  }

  /* ---------- work orders ---------- */

  function workOrderNumber(s) {
    var max = 0;
    s.workorders.forEach(function (w) { var m = /-(\d+)$/.exec(w.number || ''); if (m) max = Math.max(max, +m[1]); });
    return 'ЗН-' + new Date().getFullYear() + '-' + String(Math.max(max + 1, 312)).padStart(4, '0');
  }

  function createWorkOrder(data) {
    var s = state();
    var appt = data.appointmentId ? find(s.appointments, data.appointmentId) : null;
    var wo = {
      id: uid('w'), number: workOrderNumber(s), customerId: data.customerId || (appt ? appt.customerId : null),
      vehicleId: data.vehicleId || (appt ? appt.vehicleId : null), appointmentId: appt ? appt.id : null,
      estimateId: data.estimateId || null, inspectionId: data.inspectionId || null,
      techId: data.techId || (appt ? appt.techId : null), bayId: data.bayId || (appt ? appt.bayId : null),
      status: data.status || 'queued', created: today(), startedAt: null, dueAt: data.dueAt || addDays(today(), 1),
      completedAt: null, mileage: data.mileage || (find(s.vehicles, data.vehicleId || (appt ? appt.vehicleId : null)) || {}).mileage || 0,
      note: data.note || '', tasks: data.tasks || [], parts: data.parts || [], laborHours: 0
    };
    s.workorders.unshift(wo);
    if (appt && ['new', 'pending', 'confirmed', 'arrived'].indexOf(appt.status) >= 0) appt.status = 'in_progress';
    log(s, wo.id, 'workorder', 'Заказ создан: ' + wo.number, data.user || 'u2');
    commit(s, { entity: 'workorder', id: wo.id, action: 'create' });
    return wo;
  }

  function consumeParts(s, wo) {
    if (wo.partsConsumed) return [];
    var used = [];
    (wo.parts || []).forEach(function (p) {
      var part = p.partId ? find(s.parts, p.partId) : null;
      if (!part) return;
      part.stock = Math.max(0, Number(part.stock) - Number(p.qty || 0));
      used.push(part.name + ' × ' + p.qty);
      log(s, part.id, 'stock', 'Списано со склада: ' + part.name + ' × ' + p.qty + ' (' + wo.number + ')', 'system');
    });
    wo.partsConsumed = true;
    return used;
  }

  function finalizeWorkOrder(s, wo) {
    if (wo.finalizedAt) return;
    var v = find(s.vehicles, wo.vehicleId);
    var est = wo.estimateId ? find(s.estimates, wo.estimateId) : null;
    var total = est ? (est.status === 'partial' ? est.approvedTotal : est.total) : 0;
    var names = (wo.tasks || []).map(function (t) { return t.name; });
    if (v) {
      v.status = 'active';
      v.lastService = today();
      v.nextService = addDays(today(), 365);
      if (wo.mileage) v.mileage = Math.max(Number(v.mileage) || 0, Number(wo.mileage));
    }
    if (v) {
      s.history.unshift({
        id: uid('h'), vehicleId: v.id, date: today(), mileage: wo.mileage || (v ? v.mileage : 0),
        summary: names.length ? names.join('; ') : 'Работы по заказу ' + wo.number,
        parts: (wo.parts || []).map(function (p) {
          var part = p.partId ? find(s.parts, p.partId) : null;
          return part ? part.name : p.name;
        }).filter(Boolean),
        total: total, workOrderId: wo.id
      });
    }
    if (wo.appointmentId) {
      var a = find(s.appointments, wo.appointmentId);
      if (a) a.status = 'done';
    }
    wo.completedAt = new Date().toISOString();
    wo.finalizedAt = new Date().toISOString();
    if (v) {
      log(s, wo.id, 'workorder', 'Заказ ' + wo.number + ' выдан. История ' + v.make + ' ' + v.model + ' обновлена', 'u1');
    }
  }

  function updateWorkOrder(id, patch) {
    var s = state();
    var wo = find(s.workorders, id);
    if (!wo) return null;
    var prevStatus = wo.status;
    Object.keys(patch).forEach(function (k) { wo[k] = patch[k]; });
    if (patch.status && patch.status !== prevStatus) {
      if (['repair', 'qc', 'ready', 'handed'].indexOf(patch.status) >= 0) consumeParts(s, wo);
      if (patch.status === 'repair' && !wo.startedAt) wo.startedAt = new Date().toISOString();
      if (patch.status === 'handed') finalizeWorkOrder(s, wo);
      log(s, id, 'workorder', 'Заказ ' + wo.number + ': «' + workOrderStatusLabel(patch.status) + '»', patch.user || 'u3');
    }
    commit(s, { entity: 'workorder', id: id, action: 'update' });
    return wo;
  }

  function workOrderStatusLabel(id) {
    return {
      queued: 'Ожидает начала', diagnostics: 'Диагностика', parts: 'Ожидает запчасти',
      repair: 'В ремонте', qc: 'Контроль качества', ready: 'Готов к выдаче', handed: 'Выдан клиенту'
    }[id] || id;
  }

  function toggleWorkOrderTask(id, index) {
    var s = state();
    var wo = find(s.workorders, id);
    if (!wo || !wo.tasks[index]) return null;
    wo.tasks[index].done = !wo.tasks[index].done;
    commit(s, { entity: 'workorder', id: id, action: 'task' });
    return wo;
  }

  function addWorkOrderPart(id, partId, qty) {
    var s = state();
    var wo = find(s.workorders, id);
    var part = find(s.parts, partId);
    if (!wo || !part) return null;
    var existing = wo.parts.filter(function (p) { return p.partId === partId; })[0];
    var q = Number(qty) || 1;
    if (existing) existing.qty += q;
    else wo.parts.push({ partId: partId, name: part.name, qty: q, price: part.sell });
    if (wo.partsConsumed || ['repair', 'qc', 'ready', 'handed'].indexOf(wo.status) >= 0) {
      part.stock = Math.max(0, part.stock - q);
      log(s, part.id, 'stock', 'Списано: ' + part.name + ' × ' + q, 'u3');
    }
    commit(s, { entity: 'workorder', id: id, action: 'part' });
    return wo;
  }

  function removeWorkOrderPart(id, index) {
    var s = state();
    var wo = find(s.workorders, id);
    if (!wo || !wo.parts[index]) return null;
    var p = wo.parts[index];
    var part = p.partId ? find(s.parts, p.partId) : null;
    if (part && (wo.partsConsumed || ['repair', 'qc', 'ready', 'handed'].indexOf(wo.status) >= 0)) {
      part.stock += Number(p.qty) || 0;
    }
    wo.parts.splice(index, 1);
    commit(s, { entity: 'workorder', id: id, action: 'part' });
    return wo;
  }

  function convertAppointment(id, user) {
    var s = state();
    var a = find(s.appointments, id);
    if (!a) return null;
    var existing = s.workorders.filter(function (w) { return w.appointmentId === id; })[0];
    if (existing) return existing;
    return createWorkOrder({
      customerId: a.customerId, vehicleId: a.vehicleId, appointmentId: a.id,
      techId: a.techId, bayId: a.bayId, status: 'queued',
      note: 'Создан из записи ' + a.ref + '.',
      tasks: a.serviceIds.map(function (sid) { var sv = find(s.services, sid); return { name: sv ? sv.name : 'Работа', done: false, techId: a.techId }; }),
      user: user || 'u2'
    });
  }

  /* ---------- parts ---------- */

  function createPart(data) {
    var s = state();
    var p = {
      id: uid('pt'), sku: data.sku || 'SKU-' + Math.floor(Math.random() * 9000 + 1000), name: data.name || 'Запчасть',
      category: data.category || 'Прочее', fits: data.fits || '—', supplier: data.supplier || 'Demo Supplier',
      buy: Number(data.buy) || 0, sell: Number(data.sell) || 0, stock: Number(data.stock) || 0,
      min: Number(data.min) || 0, location: data.location || '—'
    };
    s.parts.unshift(p);
    log(s, p.id, 'part', 'Позиция склада добавлена: ' + p.name, data.user || 'u1');
    commit(s, { entity: 'part', id: p.id, action: 'create' });
    return p;
  }

  function updatePart(id, patch) {
    var s = state();
    var p = find(s.parts, id);
    if (!p) return null;
    Object.keys(patch).forEach(function (k) {
      p[k] = ['buy', 'sell', 'stock', 'min'].indexOf(k) >= 0 ? Number(patch[k]) || 0 : patch[k];
    });
    commit(s, { entity: 'part', id: id, action: 'update' });
    return p;
  }

  function adjustStock(id, delta, reason, user) {
    var s = state();
    var p = find(s.parts, id);
    if (!p) return null;
    p.stock = Math.max(0, Number(p.stock) + Number(delta));
    log(s, id, 'stock', 'Корректировка склада: ' + p.name + ' ' + (delta > 0 ? '+' : '') + delta + (reason ? ' · ' + reason : ''), user || 'u1');
    commit(s, { entity: 'part', id: id, action: 'stock' });
    return p;
  }

  /* ---------- payments ---------- */

  function invoiceNumber(s) {
    var max = 0;
    s.payments.forEach(function (p) { var m = /-(\d+)$/.exec(p.invoice || ''); if (m) max = Math.max(max, +m[1]); });
    return 'СЧ-' + new Date().getFullYear() + '-' + String(Math.max(max + 1, 920)).padStart(4, '0');
  }

  function invoiceForWorkOrder(workOrderId) {
    var s = state();
    var wo = find(s.workorders, workOrderId);
    if (!wo) return null;
    var existing = s.payments.filter(function (p) { return p.workOrderId === workOrderId; })[0];
    if (existing) return existing;
    var est = wo.estimateId ? find(s.estimates, wo.estimateId) : null;
    var amount = 0;
    if (est) amount = est.status === 'partial' ? est.approvedTotal : est.total;
    else {
      amount = (wo.parts || []).reduce(function (n, p) { return n + Number(p.price || 0) * Number(p.qty || 1); }, 0);
    }
    var payment = {
      id: uid('p'), invoice: invoiceNumber(s), customerId: wo.customerId, vehicleId: wo.vehicleId,
      workOrderId: wo.id, amount: amount, paid: 0, method: 'card', status: 'unpaid', date: today(),
      note: 'Счёт создан по заказу ' + wo.number + '.'
    };
    s.payments.unshift(payment);
    log(s, payment.id, 'payment', 'Счёт ' + payment.invoice + ' выставлен: ' + amount + ' ₴', 'u2');
    commit(s, { entity: 'payment', id: payment.id, action: 'create' });
    return payment;
  }

  function createPayment(data) {
    var s = state();
    var p = {
      id: uid('p'), invoice: data.invoice || invoiceNumber(s), customerId: data.customerId, vehicleId: data.vehicleId,
      workOrderId: data.workOrderId || null, amount: Number(data.amount) || 0, paid: Number(data.paid) || 0,
      method: data.method || 'card', status: data.status || 'unpaid', date: data.date || today(), note: data.note || ''
    };
    if (p.paid >= p.amount && p.amount > 0) p.status = 'paid';
    else if (p.paid > 0) p.status = 'partial';
    s.payments.unshift(p);
    log(s, p.id, 'payment', 'Платёж ' + p.invoice + ' создан', data.user || 'u2');
    commit(s, { entity: 'payment', id: p.id, action: 'create' });
    return p;
  }

  function updatePayment(id, patch) {
    var s = state();
    var p = find(s.payments, id);
    if (!p) return null;
    Object.keys(patch).forEach(function (k) {
      p[k] = ['amount', 'paid'].indexOf(k) >= 0 ? Number(patch[k]) || 0 : patch[k];
    });
    if (p.status !== 'refund') {
      p.status = p.paid >= p.amount && p.amount > 0 ? 'paid' : p.paid > 0 ? 'partial' : 'unpaid';
    }
    log(s, id, 'payment', 'Счёт ' + p.invoice + ': ' + paymentStatusLabel(p.status), patch.user || 'u2');
    commit(s, { entity: 'payment', id: id, action: 'update' });
    return p;
  }

  function paymentStatusLabel(id) {
    return { unpaid: 'Не оплачено', partial: 'Частично оплачено', paid: 'Оплачено', refund: 'Возврат' }[id] || id;
  }

  function markPaymentPaid(id, method) {
    var s = state();
    var p = find(s.payments, id);
    if (!p) return null;
    p.paid = p.amount;
    p.status = 'paid';
    p.method = method || p.method;
    p.date = today();
    log(s, id, 'payment', 'Оплата получена: ' + p.invoice + ' · ' + p.amount + ' ₴', 'u2');
    commit(s, { entity: 'payment', id: id, action: 'paid' });
    return p;
  }

  function refundPayment(id) {
    var s = state();
    var p = find(s.payments, id);
    if (!p) return null;
    p.status = 'refund';
    p.paid = 0;
    log(s, id, 'payment', 'Возврат по счёту ' + p.invoice, 'u1');
    commit(s, { entity: 'payment', id: id, action: 'refund' });
    return p;
  }

  /* ---------- reminders ---------- */

  function reminderTypeLabel(id) {
    return { oil: 'Масляный сервис', brake: 'Тормозная система', tire: 'Шины', maintenance: 'Плановое ТО', other: 'Другое' }[id] || id;
  }

  function createReminder(data) {
    var s = state();
    var r = {
      id: uid('r'), customerId: data.customerId, vehicleId: data.vehicleId, type: data.type || 'maintenance',
      due: data.due || addDays(today(), 30), mileage: Number(data.mileage) || 0, status: 'planned', note: data.note || ''
    };
    s.reminders.unshift(r);
    commit(s, { entity: 'reminder', id: r.id, action: 'create' });
    return r;
  }

  function updateReminder(id, patch) {
    var s = state();
    var r = find(s.reminders, id);
    if (!r) return null;
    Object.keys(patch).forEach(function (k) { r[k] = patch[k]; });
    commit(s, { entity: 'reminder', id: id, action: 'update' });
    return r;
  }

  function completeReminder(id) {
    var s = state();
    var r = find(s.reminders, id);
    if (!r) return null;
    r.status = 'done';
    log(s, id, 'reminder', 'Напоминание закрыто: ' + reminderTypeLabel(r.type), 'u2');
    commit(s, { entity: 'reminder', id: id, action: 'done' });
    return r;
  }

  function reminderToAppointment(id, date, time) {
    var s = state();
    var r = find(s.reminders, id);
    if (!r) return null;
    var serviceMap = { oil: 'sv1', brake: 'sv6', tire: 'sv10', maintenance: 'sv1', other: 'sv2' };
    var a = createAppointment({
      customerId: r.customerId, vehicleId: r.vehicleId, serviceIds: [serviceMap[r.type] || 'sv2'],
      date: date || r.due, time: time || '10:00', status: 'new', source: 'Напоминание',
      notes: 'Создано из напоминания: ' + reminderTypeLabel(r.type)
    });
    r.status = 'done';
    r.appointmentId = a.id;
    commit(s, { entity: 'reminder', id: id, action: 'appointment' });
    return a;
  }

  function updateSettings(patch) {
    var s = state();
    Object.keys(patch || {}).forEach(function (k) { s.settings[k] = patch[k]; });
    log(s, 'settings', 'settings', 'Настройки демо-сервиса обновлены', 'u1');
    commit(s, { entity: 'settings', action: 'update' });
    return s.settings;
  }

  /* ---------- derived views ---------- */

  function vehicleHistory(vehicleId) {
    return state().history.filter(function (h) { return h.vehicleId === vehicleId; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
  }

  function customerVehicles(customerId) {
    return state().vehicles.filter(function (v) { return v.customerId === customerId; });
  }

  function vehicleAppointments(vehicleId) {
    return state().appointments.filter(function (a) { return a.vehicleId === vehicleId; }).sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
  }

  function vehicleWorkOrders(vehicleId) {
    return state().workorders.filter(function (w) { return w.vehicleId === vehicleId; });
  }

  function vehicleEstimates(vehicleId) {
    return state().estimates.filter(function (e) { return e.vehicleId === vehicleId; });
  }

  function vehicleReminders(vehicleId) {
    return state().reminders.filter(function (r) { return r.vehicleId === vehicleId; });
  }

  function customerPayments(customerId) {
    return state().payments.filter(function (p) { return p.customerId === customerId; });
  }

  function technicianLoad(techId) {
    var s = state();
    var active = s.workorders.filter(function (w) {
      return w.techId === techId && ['queued', 'diagnostics', 'parts', 'repair', 'qc', 'ready'].indexOf(w.status) >= 0;
    });
    var todayAppts = s.appointments.filter(function (a) {
      return a.techId === techId && a.date === today() && ['cancelled', 'no_show', 'done'].indexOf(a.status) < 0;
    });
    var completed = s.workorders.filter(function (w) { return w.techId === techId && w.status === 'handed'; });
    return { active: active, appointments: todayAppts, completed: completed, load: Math.min(100, active.length * 22 + todayAppts.length * 14) };
  }

  function bayState(bayId) {
    var s = state();
    var wo = s.workorders.filter(function (w) { return w.bayId === bayId && ['repair', 'parts', 'qc', 'ready', 'diagnostics'].indexOf(w.status) >= 0; })[0];
    var appt = s.appointments.filter(function (a) {
      return a.bayId === bayId && a.date === today() && ['arrived', 'in_progress'].indexOf(a.status) >= 0;
    })[0];
    return { workOrder: wo || null, appointment: appt || null, busy: !!(wo || appt) };
  }

  function stats(periodDays) {
    var s = state();
    var days = Number(periodDays) || 30;
    var since = addDays(today(), -days);
    var until = today();
    var inPeriod = function (d) { return d && String(d).slice(0, 10) >= since && String(d).slice(0, 10) <= until; };
    var paid = s.payments.filter(function (p) { return p.status === 'paid' && inPeriod(p.date); });
    var revenue = paid.reduce(function (n, p) { return n + p.amount; }, 0);
    var completed = s.workorders.filter(function (w) { return w.status === 'handed' && (w.completedAt ? inPeriod(w.completedAt.slice(0, 10)) : inPeriod(w.created)); });
    var active = s.workorders.filter(function (w) { return ['queued', 'diagnostics', 'parts', 'repair', 'qc', 'ready'].indexOf(w.status) >= 0; });
    var todayAppts = s.appointments.filter(function (a) { return a.date === today() && a.status !== 'cancelled'; });
    var pendingEstimates = s.estimates.filter(function (e) { return e.status === 'pending'; });
    var approvedEstimates = s.estimates.filter(function (e) { return e.status === 'approved' || e.status === 'partial'; });
    var decided = s.estimates.filter(function (e) { return ['approved', 'partial', 'declined'].indexOf(e.status) >= 0; });
    var returning = s.customers.filter(function (c) {
      return s.appointments.filter(function (a) { return a.customerId === c.id && a.status === 'done'; }).length > 1;
    });
    var customersWithVisits = s.customers.filter(function (c) {
      return s.appointments.some(function (a) { return a.customerId === c.id; });
    });
    var woRevenue = 0, labor = 0, parts = 0;
    completed.forEach(function (w) {
      var e = w.estimateId ? find(s.estimates, w.estimateId) : null;
      var amount = e ? (e.status === 'partial' ? e.approvedTotal : e.total) : 0;
      woRevenue += amount;
      if (e) {
        e.items.forEach(function (it) {
          if (it.approved === false) return;
          labor += it.qty * it.labor;
          parts += it.qty * it.parts;
        });
      }
    });
    var avg = completed.length ? Math.round(woRevenue / completed.length) : 0;
    var conversionBase = s.appointments.filter(function (a) { return ['cancelled', 'no_show'].indexOf(a.status) < 0; });
    var convened = s.appointments.filter(function (a) { return ['arrived', 'in_progress', 'done'].indexOf(a.status) >= 0; });
    return {
      period: days, since: since, until: until,
      appointmentsToday: todayAppts.length,
      vehiclesInService: active.length,
      newRequests: s.appointments.filter(function (a) { return a.status === 'new'; }).length,
      pendingEstimates: pendingEstimates.length,
      workOrdersActive: active.length,
      completedServices: completed.length,
      revenue: revenue,
      averageOrder: avg,
      returningRate: customersWithVisits.length ? Math.round(returning.length / customersWithVisits.length * 100) : 0,
      approvalRate: decided.length ? Math.round(approvedEstimates.length / decided.length * 100) : 0,
      conversion: conversionBase.length ? Math.round(convened.length / conversionBase.length * 100) : 0,
      laborRevenue: Math.round(labor),
      partsRevenue: Math.round(parts),
      lowStock: s.parts.filter(function (p) { return p.stock <= p.min; }).length,
      unpaid: s.payments.filter(function (p) { return p.status === 'unpaid' || p.status === 'partial'; }).reduce(function (n, p) { return n + Math.max(0, p.amount - p.paid); }, 0),
      active: active,
      pendingEstimatesList: pendingEstimates
    };
  }

  function revenueSeries(days) {
    var s = state();
    var out = [];
    var n = Number(days) || 14;
    for (var i = n - 1; i >= 0; i--) {
      var d = addDays(today(), -i);
      var value = s.payments.filter(function (p) { return p.status === 'paid' && p.date === d; }).reduce(function (sum, p) { return sum + p.amount; }, 0);
      value += s.history.filter(function (h) { return h.date === d; }).reduce(function (sum, h) { return sum + h.total; }, 0);
      out.push({ date: d, value: value });
    }
    return out;
  }

  function analytics(filters) {
    filters = filters || {};
    var s = state();
    var days = Number(filters.days) || 30;
    var since = addDays(today(), -days);
    var wos = s.workorders.filter(function (w) {
      if (w.status !== 'handed') return false;
      var d = w.completedAt ? w.completedAt.slice(0, 10) : w.created;
      if (d < since) return false;
      if (filters.techId && w.techId !== filters.techId) return false;
      return true;
    });
    var categories = {};
    var labor = 0, parts = 0;
    wos.forEach(function (w) {
      var e = w.estimateId ? find(s.estimates, w.estimateId) : null;
      var css = w.appointmentId ? (find(s.appointments, w.appointmentId) || {}).serviceIds : [];
      var cat = 'Прочее';
      if (css && css.length) { var sv = find(s.services, css[0]); cat = sv ? sv.cat : 'Прочее'; }
      if (filters.category && cat !== filters.category) return;
      var amount = e ? (e.status === 'partial' ? e.approvedTotal : e.total) : 0;
      categories[cat] = (categories[cat] || 0) + amount;
      if (e) e.items.forEach(function (it) {
        if (it.approved === false) return;
        labor += it.qty * it.labor;
        parts += it.qty * it.parts;
      });
    });
    var techs = s.staff.filter(function (t) { return t.active && t.role !== 'advisor' && t.role !== 'manager'; }).map(function (t) {
      var own = wos.filter(function (w) { return w.techId === t.id; });
      var rev = own.reduce(function (n, w) {
        var e = w.estimateId ? find(s.estimates, w.estimateId) : null;
        return n + (e ? (e.status === 'partial' ? e.approvedTotal : e.total) : 0);
      }, 0);
      return { tech: t, completed: own.length, revenue: rev, load: technicianLoad(t.id).load };
    });
    var paid = s.payments.filter(function (p) { return p.status === 'paid' && p.date >= since; });
    var revenue = paid.reduce(function (n, p) { return n + p.amount; }, 0);
    return {
      days: days, workOrders: wos.length, revenue: revenue, labor: Math.round(labor), parts: Math.round(parts),
      average: wos.length ? Math.round((labor + parts) / wos.length) : 0,
      categories: categories, techs: techs, series: revenueSeries(Math.min(days, 30)),
      approvalRate: stats(days).approvalRate, conversion: stats(days).conversion,
      returningRate: stats(days).returningRate
    };
  }

  /* ---------- public API ---------- */

  window.MHStore = {
    key: KEY,
    get: state,
    subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
    reset: reset,
    exportJson: function () { return JSON.stringify(state(), null, 2); },
    today: today,
    addDays: addDays,
    find: find,
    customer: function (id) { return find(state().customers, id); },
    vehicle: function (id) { return find(state().vehicles, id); },
    appointment: function (id) { return find(state().appointments, id); },
    inspection: function (id) { return find(state().inspections, id); },
    estimate: function (id) { return find(state().estimates, id); },
    workOrder: function (id) { return find(state().workorders, id); },
    payment: function (id) { return find(state().payments, id); },
    part: function (id) { return find(state().parts, id); },
    reminder: function (id) { return find(state().reminders, id); },
    staff: function (id) { return find(state().staff, id); },
    bay: function (id) { return find(state().bays, id); },
    service: serviceById,
    serviceNames: serviceNames,
    durationOf: durationOf,
    priceOf: priceOf,
    slots: slots,
    freeResources: freeResources,
    createBooking: createBooking,
    createCustomer: createCustomer,
    updateCustomer: updateCustomer,
    createVehicle: createVehicle,
    updateVehicle: updateVehicle,
    createAppointment: createAppointment,
    updateAppointment: updateAppointment,
    setAppointmentStatus: setAppointmentStatus,
    appointmentStatusLabel: appointmentStatusLabel,
    saveInspection: saveInspection,
    createEstimate: createEstimate,
    updateEstimate: updateEstimate,
    addEstimateItem: addEstimateItem,
    updateEstimateItem: updateEstimateItem,
    removeEstimateItem: removeEstimateItem,
    decideEstimate: decideEstimate,
    createWorkOrder: createWorkOrder,
    updateWorkOrder: updateWorkOrder,
    toggleWorkOrderTask: toggleWorkOrderTask,
    addWorkOrderPart: addWorkOrderPart,
    removeWorkOrderPart: removeWorkOrderPart,
    convertAppointment: convertAppointment,
    workOrderStatusLabel: workOrderStatusLabel,
    createPart: createPart,
    updatePart: updatePart,
    adjustStock: adjustStock,
    invoiceForWorkOrder: invoiceForWorkOrder,
    createPayment: createPayment,
    updatePayment: updatePayment,
    markPaymentPaid: markPaymentPaid,
    refundPayment: refundPayment,
    paymentStatusLabel: paymentStatusLabel,
    updateSettings: updateSettings,
    createReminder: createReminder,
    updateReminder: updateReminder,
    completeReminder: completeReminder,
    reminderToAppointment: reminderToAppointment,
    reminderTypeLabel: reminderTypeLabel,
    vehicleHistory: vehicleHistory,
    customerVehicles: customerVehicles,
    vehicleAppointments: vehicleAppointments,
    vehicleWorkOrders: vehicleWorkOrders,
    vehicleEstimates: vehicleEstimates,
    vehicleReminders: vehicleReminders,
    customerPayments: customerPayments,
    technicianLoad: technicianLoad,
    bayState: bayState,
    stats: stats,
    analytics: analytics,
    revenueSeries: revenueSeries,
    log: function (entity, kind, text, user) {
      var s = state();
      log(s, entity, kind, text, user || 'u1');
      commit(s, { entity: entity, action: 'log' });
    }
  };
})();
