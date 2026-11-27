/* MOTORHAUS demo seed — fictional automotive service data.
   Shared by the public website and the CRM. All identities, plates,
   VINs, prices and contacts are demonstration-only. */
(function () {
  'use strict';

  var iso = function (d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  var day = function (off) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + off);
    return iso(d);
  };
  var month = function (off) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setMonth(d.getMonth() + off);
    return iso(d);
  };
  var nowIso = function (off) {
    var d = new Date();
    d.setMinutes(d.getMinutes() + (off || 0));
    return d.toISOString();
  };

  var STAFF = [
    { id: 's1', name: 'Артём Ковалёв', initials: 'АК', role: 'manager', title: 'Руководитель сервиса', specialty: 'Клиентский сервис и качество', phone: '+380 44 380 12 01', email: 'a.kovalev@motorhaus.demo', active: true },
    { id: 's2', name: 'Дмитрий Савельев', initials: 'ДС', role: 'master', title: 'Мастер-механик', specialty: 'Двигатель, трансмиссия', phone: '+380 44 380 12 02', email: 'd.savelev@motorhaus.demo', active: true },
    { id: 's3', name: 'Игорь Литвин', initials: 'ИЛ', role: 'diagnostic', title: 'Диагностик', specialty: 'Компьютерная диагностика, электроника', phone: '+380 44 380 12 03', email: 'i.litvin@motorhaus.demo', active: true },
    { id: 's4', name: 'Максим Бондарь', initials: 'МБ', role: 'electric', title: 'Автоэлектрик', specialty: 'Бортовая сеть, климат, мультимедиа', phone: '+380 44 380 12 04', email: 'm.bondar@motorhaus.demo', active: true },
    { id: 's5', name: 'Олег Гриценко', initials: 'ОГ', role: 'mechanic', title: 'Механик', specialty: 'Тормоза, подвеска, рулевое', phone: '+380 44 380 12 05', email: 'o.gritsenko@motorhaus.demo', active: true },
    { id: 's6', name: 'Нина Власова', initials: 'НВ', role: 'advisor', title: 'Сервис-консультант', specialty: 'Приёмка, сметы, коммуникация', phone: '+380 44 380 12 06', email: 'n.vlasova@motorhaus.demo', active: true },
    { id: 's7', name: 'Павел Крылов', initials: 'ПК', role: 'tire', title: 'Шиномонтажник', specialty: 'Шины, балансировка, геометрия', phone: '+380 44 380 12 07', email: 'p.krylov@motorhaus.demo', active: true },
    { id: 's8', name: 'Сергей Мельник', initials: 'СМ', role: 'qc', title: 'Контролёр качества', specialty: 'Финальная проверка и выдача', phone: '+380 44 380 12 08', email: 's.melnik@motorhaus.demo', active: true }
  ];

  var BAYS = [
    { id: 'b1', name: 'Бокс 01', type: 'Плановое ТО', equipment: 'Подъёмник 4 т · масляная станция' },
    { id: 'b2', name: 'Бокс 02', type: 'Диагностика', equipment: 'Стенд диагностики · подъёмник 4 т' },
    { id: 'b3', name: 'Бокс 03', type: 'Механический ремонт', equipment: 'Подъёмник 5 т · кран-балка' },
    { id: 'b4', name: 'Бокс 04', type: 'Тормоза и подвеска', equipment: 'Подъёмник 4 т · стенд развала' },
    { id: 'b5', name: 'Бокс 05', type: 'Шиномонтаж', equipment: 'Стенд Hunter · балансировка' }
  ];

  var SERVICES = [
    { id: 'sv1', cat: 'ТО', name: 'Плановое техническое обслуживание', short: 'Плановое ТО', icon: 'oil', price: 2400, duration: 120, desc: 'Замена масла и фильтров, контроль уровней, осмотр тормозов, подвески и приводов по регламенту.', popular: true },
    { id: 'sv2', cat: 'Диагностика', name: 'Компьютерная диагностика', short: 'Компьютерная диагностика', icon: 'scan', price: 1200, duration: 60, desc: 'Считывание ошибок всех блоков, анализ параметров, проверка адаптаций и сервисных интервалов.', popular: true },
    { id: 'sv3', cat: 'Диагностика', name: 'Диагностика двигателя', short: 'Диагностика двигателя', icon: 'engine', price: 1800, duration: 90, desc: 'Проверка компрессии, давления масла, топливной коррекции и механических шумов.', popular: false },
    { id: 'sv4', cat: 'Двигатель', name: 'Ремонт двигателя', short: 'Ремонт двигателя', icon: 'engine', price: 5400, duration: 480, desc: 'Дефектовка, ремонт ГБЦ, замена цепи или ремня ГРМ, устранение течей и посторонних шумов.', popular: false },
    { id: 'sv5', cat: 'Трансмиссия', name: 'Обслуживание трансмиссии', short: 'Трансмиссия', icon: 'gearbox', price: 3200, duration: 180, desc: 'Замена масла АКПП/МКПП, проверка гидроблока, адаптация и контроль температуры.', popular: false },
    { id: 'sv6', cat: 'Тормоза', name: 'Тормозная система', short: 'Тормозная система', icon: 'brake', price: 1800, duration: 120, desc: 'Диагностика дисков и колодок, замена жидкости, обслуживание суппортов и стояночного тормоза.', popular: true },
    { id: 'sv7', cat: 'Подвеска', name: 'Подвеска и рулевое управление', short: 'Подвеска и рулевое', icon: 'suspension', price: 1600, duration: 150, desc: 'Поиск стуков, проверка рычагов, амортизаторов, ступиц и рулевой рейки на стенде.', popular: false },
    { id: 'sv8', cat: 'Электрика', name: 'Автоэлектрика', short: 'Автоэлектрика', icon: 'bolt', price: 1400, duration: 90, desc: 'Поиск утечек тока, ремонт проводки, диагностика генератора, стартера и блоков управления.', popular: false },
    { id: 'sv9', cat: 'Климат', name: 'Кондиционирование', short: 'Кондиционирование', icon: 'snow', price: 1500, duration: 90, desc: 'Проверка герметичности, вакуумирование, заправка хладагентом и антибактериальная обработка.', popular: false },
    { id: 'sv10', cat: 'Шины', name: 'Шиномонтаж и балансировка', short: 'Шиномонтаж', icon: 'tire', price: 900, duration: 60, desc: 'Сезонная замена, балансировка колёс, проверка давления и состояния протектора.', popular: true },
    { id: 'sv11', cat: 'Жидкости', name: 'Замена технических жидкостей', short: 'Технические жидкости', icon: 'drop', price: 1100, duration: 60, desc: 'Тормозная жидкость, антифриз, масло ГУР и стеклоомыватель с контролем допусков.', popular: false },
    { id: 'sv12', cat: 'Запчасти', name: 'Подбор и установка запчастей', short: 'Запчасти и установка', icon: 'part', price: 700, duration: 60, desc: 'Подбор по VIN, проверка совместимости, установка и возврат старой детали по запросу.', popular: false }
  ];

  var CUSTOMERS = [
    { id: 'c1', name: 'Александр Морозов', phone: '+380 67 214 08 31', email: 'a.morozov@example.demo', type: 'private', source: 'Сайт', since: '2023-04-12', preferred: 'phone', consent: true, notes: 'Предпочитает подробное объяснение работ. Всегда согласовывает смету заранее.', tags: ['Постоянный', 'Premium'] },
    { id: 'c2', name: 'Марина Лебедева', phone: '+380 93 508 77 42', email: 'm.lebedeva@example.demo', type: 'private', source: 'Рекомендация', since: '2024-01-18', preferred: 'email', consent: true, notes: 'Корпоративный автомобиль, счёт на компанию. Согласование через email.', tags: ['Корпоративный'] },
    { id: 'c3', name: 'Сергей Даниленко', phone: '+380 50 322 19 64', email: 's.danylenko@example.demo', type: 'private', source: 'Google', since: '2022-09-03', preferred: 'phone', consent: true, notes: 'Внедорожник используется для поездок по области. Следит за регламентом.', tags: ['Постоянный'] },
    { id: 'c4', name: 'Ольга Ткаченко', phone: '+380 63 117 40 28', email: 'o.tkachenko@example.demo', type: 'private', source: 'Instagram', since: '2025-06-21', preferred: 'sms', consent: true, notes: 'Новый клиент. Первое обращение — шум климата и запах в салоне.', tags: ['Новый'] },
    { id: 'c5', name: 'Гранит-Логистик', phone: '+380 44 390 55 12', email: 'fleet@granitlog-demo.com', type: 'fleet', source: 'Партнёр', since: '2021-11-09', preferred: 'email', consent: true, notes: 'Корпоративный парк из трёх фургонов. Требуется единый счёт и ночная приёмка.', tags: ['Автопарк', 'B2B'] },
    { id: 'c6', name: 'Игорь Романов', phone: '+380 97 205 71 33', email: 'i.romanov@example.demo', type: 'private', source: 'Google', since: '2024-11-02', preferred: 'phone', consent: true, notes: 'Performance-автомобиль. Использует только регламентные расходники из сметы.', tags: ['Performance'] },
    { id: 'c7', name: 'Екатерина Сидорова', phone: '+380 68 440 12 08', email: 'e.sidorova@example.demo', type: 'private', source: 'Сайт', since: '2025-03-15', preferred: 'sms', consent: true, notes: 'Компактный городской автомобиль. Удобны утренние слоты.', tags: [] },
    { id: 'c8', name: 'Дмитрий Захарченко', phone: '+380 67 803 61 90', email: 'd.zakharchenko@example.demo', type: 'private', source: 'Рекомендация', since: '2023-08-27', preferred: 'phone', consent: true, notes: 'Семейный SUV, обслуживание по регламенту. Просит фото износа деталей.', tags: ['Постоянный', 'Premium'] },
    { id: 'c9', name: 'Наталья Гаврилюк', phone: '+380 99 312 45 76', email: 'n.gavrylyuk@example.demo', type: 'private', source: 'Instagram', since: '2025-01-09', preferred: 'email', consent: true, notes: 'Гибридный автомобиль. Уточнять допуски жидкостей перед работами.', tags: ['Гибрид'] },
    { id: 'c10', name: 'Андрей Мельник', phone: '+380 73 260 38 51', email: 'a.melnyk@example.demo', type: 'private', source: 'Google', since: '2024-07-30', preferred: 'phone', consent: true, notes: 'Обращается на плановые работы и сезонную смену шин.', tags: [] }
  ];

  var VEHICLES = [
    { id: 'v1', customerId: 'c1', make: 'BMW', model: '540i xDrive', year: 2019, body: 'Седан', engine: '3.0 л / 340 л.с.', fuel: 'Бензин', transmission: 'АКПП', plate: 'AA 1247 IK', vin: 'MH0DEMO0000000011', mileage: 98420, color: 'Графит', lastService: day(-212), nextService: day(3), notes: 'Цепь ГРМ и масляный сервис. Проверить опоры двигателя.' },
    { id: 'v2', customerId: 'c2', make: 'Audi', model: 'A6 45 TFSI', year: 2021, body: 'Седан', engine: '2.0 л / 265 л.с.', fuel: 'Бензин', transmission: 'АКПП', plate: 'KA 4082 IA', vin: 'MH0DEMO0000000022', mileage: 61280, color: 'Чёрный', lastService: day(-148), nextService: day(14), notes: 'Корпоративный автомобиль, счёт на юрлицо.' },
    { id: 'v3', customerId: 'c3', make: 'Toyota', model: 'Land Cruiser 200', year: 2019, body: 'Внедорожник', engine: '4.5 л / 309 л.с.', fuel: 'Дизель', transmission: 'АКПП', plate: 'AO 7714 IB', vin: 'MH0DEMO0000000033', mileage: 142610, color: 'Белый', lastService: day(-6), nextService: month(6), notes: 'Эксплуатация с прицепом, усиленный контроль тормозов.' },
    { id: 'v4', customerId: 'c4', make: 'Volvo', model: 'XC60 B5', year: 2022, body: 'Кроссовер', engine: '2.0 л / 250 л.с.', fuel: 'Бензин', transmission: 'АКПП', plate: 'KI 2190 IC', vin: 'MH0DEMO0000000044', mileage: 38410, color: 'Серебристый', lastService: day(-291), nextService: day(1), notes: 'Шум климатической установки, запах в салоне.' },
    { id: 'v5', customerId: 'c5', make: 'Ford', model: 'Transit Custom', year: 2020, body: 'Фургон', engine: '2.0 л / 130 л.с.', fuel: 'Дизель', transmission: 'МКПП', plate: 'AA 9081 IK', vin: 'MH0DEMO0000000055', mileage: 201340, color: 'Белый', lastService: day(-82), nextService: day(-4), notes: 'Автопарк. Ночная приёмка, единый счёт.' },
    { id: 'v6', customerId: 'c6', make: 'Porsche', model: 'Macan S', year: 2020, body: 'Кроссовер', engine: '3.0 л / 354 л.с.', fuel: 'Бензин', transmission: 'АКПП', plate: 'KA 5510 IA', vin: 'MH0DEMO0000000066', mileage: 54690, color: 'Тёмно-серый', lastService: day(-173), nextService: day(2), notes: 'Performance-обслуживание, только согласованные расходники.' },
    { id: 'v7', customerId: 'c7', make: 'MINI', model: 'Cooper S', year: 2018, body: 'Хэтчбек', engine: '2.0 л / 192 л.с.', fuel: 'Бензин', transmission: 'АКПП', plate: 'KI 4402 IB', vin: 'MH0DEMO0000000077', mileage: 87350, color: 'Красный', lastService: day(-412), nextService: day(0), notes: 'Сезонная смена шин и балансировка.' },
    { id: 'v8', customerId: 'c8', make: 'BMW', model: 'X5 xDrive40i', year: 2023, body: 'SUV', engine: '3.0 л / 381 л.с.', fuel: 'Бензин', transmission: 'АКПП', plate: 'AA 3318 IA', vin: 'MH0DEMO0000000088', mileage: 42190, color: 'Чёрный', lastService: day(-1), nextService: day(365), notes: 'Плановое ТО выполнено, готов к выдаче.' },
    { id: 'v9', customerId: 'c9', make: 'Lexus', model: 'RX 450h', year: 2021, body: 'Кроссовер', engine: '3.5 л / 313 л.с.', fuel: 'Гибрид', transmission: 'АКПП', plate: 'KA 7702 IC', vin: 'MH0DEMO0000000099', mileage: 71240, color: 'Перламутр', lastService: day(-201), nextService: day(5), notes: 'Гибридная система, проверка охлаждения инвертора.' },
    { id: 'v10', customerId: 'c10', make: 'Volkswagen', model: 'Golf 7', year: 2017, body: 'Хэтчбек', engine: '1.4 л / 150 л.с.', fuel: 'Бензин', transmission: 'DSG', plate: 'AO 6113 IK', vin: 'MH0DEMO0000000100', mileage: 127880, color: 'Белый', lastService: day(-89), nextService: day(21), notes: 'Проверить блок комфорта после установки сигнализации.' },
    { id: 'v11', customerId: 'c5', make: 'Mercedes-Benz', model: 'Sprinter 315', year: 2019, body: 'Фургон', engine: '2.0 л / 150 л.с.', fuel: 'Дизель', transmission: 'МКПП', plate: 'AA 9082 IK', vin: 'MH0DEMO0000000111', mileage: 232700, color: 'Белый', lastService: day(-34), nextService: day(3), notes: 'Ошибка EGR, сажевый фильтр. Частичное согласование работ.' },
    { id: 'v12', customerId: 'c5', make: 'Volkswagen', model: 'Crafter 35', year: 2022, body: 'Фургон', engine: '2.0 л / 140 л.с.', fuel: 'Дизель', transmission: 'МКПП', plate: 'AA 9083 IK', vin: 'MH0DEMO0000000122', mileage: 118430, color: 'Белый', lastService: day(-61), nextService: day(28), notes: 'Плановое ТО по регламенту автопарка.' }
  ];

  var APPOINTMENTS = [
    { id: 'a1', ref: 'MH-2401', customerId: 'c1', vehicleId: 'v1', serviceIds: ['sv2', 'sv3', 'sv4'], date: day(0), time: '09:00', duration: 180, techId: 's3', bayId: 'b3', status: 'in_progress', notes: 'Посторонний шум на холодную, проверить цепь ГРМ.', source: 'Сайт', createdAt: nowIso(-1440) },
    { id: 'a2', ref: 'MH-2402', customerId: 'c2', vehicleId: 'v2', serviceIds: ['sv6', 'sv11'], date: day(0), time: '11:30', duration: 120, techId: 's5', bayId: 'b4', status: 'confirmed', notes: 'Вибрация при торможении, замена жидкости.', source: 'Рекомендация', createdAt: nowIso(-2880) },
    { id: 'a3', ref: 'MH-2403', customerId: 'c4', vehicleId: 'v4', serviceIds: ['sv9'], date: day(0), time: '14:00', duration: 90, techId: 's4', bayId: 'b2', status: 'pending', notes: 'Шум и запах при включении климата.', source: 'Instagram', createdAt: nowIso(-700) },
    { id: 'a4', ref: 'MH-2404', customerId: 'c7', vehicleId: 'v7', serviceIds: ['sv10'], date: day(0), time: '16:30', duration: 60, techId: null, bayId: null, status: 'new', notes: 'Смена шин на зимний комплект.', source: 'Сайт', createdAt: nowIso(-90) },
    { id: 'a5', ref: 'MH-2405', customerId: 'c8', vehicleId: 'v8', serviceIds: ['sv1'], date: day(0), time: '08:30', duration: 120, techId: 's2', bayId: 'b1', status: 'done', notes: 'Плановое ТО, фото фильтров приложены.', source: 'Рекомендация', createdAt: nowIso(-4320) },
    { id: 'a6', ref: 'MH-2396', customerId: 'c3', vehicleId: 'v3', serviceIds: ['sv6'], date: day(-1), time: '10:00', duration: 150, techId: 's5', bayId: 'b4', status: 'done', notes: 'Передние тормозные диски и колодки.', source: 'Google', createdAt: nowIso(-6000) },
    { id: 'a7', ref: 'MH-2406', customerId: 'c6', vehicleId: 'v6', serviceIds: ['sv2', 'sv3'], date: day(1), time: '10:30', duration: 150, techId: 's3', bayId: 'b2', status: 'confirmed', notes: 'Проверка после трека, контроль температур.', source: 'Google', createdAt: nowIso(-1800) },
    { id: 'a8', ref: 'MH-2407', customerId: 'c9', vehicleId: 'v9', serviceIds: ['sv5'], date: day(1), time: '13:00', duration: 180, techId: 's2', bayId: 'b3', status: 'pending', notes: 'Регламентная замена жидкости гибридной трансмиссии.', source: 'Instagram', createdAt: nowIso(-900) },
    { id: 'a9', ref: 'MH-2408', customerId: 'c10', vehicleId: 'v10', serviceIds: ['sv8'], date: day(2), time: '12:00', duration: 90, techId: 's4', bayId: 'b2', status: 'confirmed', notes: 'Проверить блок комфорта и утечку тока.', source: 'Google', createdAt: nowIso(-2200) },
    { id: 'a10', ref: 'MH-2390', customerId: 'c1', vehicleId: 'v1', serviceIds: ['sv7'], date: day(-24), time: '09:30', duration: 120, techId: 's5', bayId: 'b4', status: 'done', notes: 'Диагностика подвески, заменены втулки стабилизатора.', source: 'Сайт', createdAt: nowIso(-36000) },
    { id: 'a11', ref: 'MH-2409', customerId: 'c5', vehicleId: 'v12', serviceIds: ['sv1', 'sv10'], date: day(3), time: '09:00', duration: 180, techId: 's7', bayId: 'b5', status: 'confirmed', notes: 'Автопарк, ночная приёмка. Счёт на юрлицо.', source: 'Партнёр', createdAt: nowIso(-1200) },
    { id: 'a12', ref: 'MH-2410', customerId: 'c5', vehicleId: 'v5', serviceIds: ['sv1'], date: day(4), time: '15:00', duration: 120, techId: null, bayId: null, status: 'new', notes: 'Плановое ТО фургона, уточнить слот.', source: 'Партнёр', createdAt: nowIso(-300) },
    { id: 'a13', ref: 'MH-2400', customerId: 'c5', vehicleId: 'v5', serviceIds: ['sv1'], date: day(0), time: '12:00', duration: 90, techId: 's2', bayId: 'b1', status: 'arrived', notes: 'Фургон принят, ключи у консультанта.', source: 'Партнёр', createdAt: nowIso(-2000) },
    { id: 'a14', ref: 'MH-2399', customerId: 'c2', vehicleId: 'v2', serviceIds: ['sv1'], date: day(-40), time: '11:00', duration: 120, techId: 's2', bayId: 'b1', status: 'done', notes: 'Плановое ТО, закрыто.', source: 'Рекомендация', createdAt: nowIso(-62000) }
  ];

  var INSPECTIONS = [
    {
      id: 'i1', appointmentId: 'a1', customerId: 'c1', vehicleId: 'v1', date: day(0), mileage: 98420,
      complaint: 'Посторонний металлический шум на холодном пуске, лёгкая вибрация на холостых.',
      findings: 'Натяжитель цепи ГРМ у предела хода, наблюдается утечка масла по передней крышке. Остальные системы в пределах допуска.',
      urgency: 'high', techId: 's3', status: 'done',
      zones: {
        engine: { state: 'repair', note: 'Цепь ГРМ, натяжитель, передняя крышка.' },
        transmission: { state: 'attention', note: 'Контроль адаптаций АКПП после ремонта.' },
        brakes: { state: 'ok', note: 'Износ 35%, жидкость в норме.' },
        suspension: { state: 'attention', note: 'Передние опоры двигателя с просадкой.' },
        tires: { state: 'ok', note: 'Протектор 5,8 мм, давление в норме.' },
        electrical: { state: 'ok', note: 'Ошибок нет, заряд в норме.' },
        body: { state: 'ok', note: 'Без замечаний.' }
      }
    },
    {
      id: 'i2', appointmentId: 'a6', customerId: 'c3', vehicleId: 'v3', date: day(-1), mileage: 142610,
      complaint: 'Вибрация при торможении на скорости выше 80 км/ч.',
      findings: 'Биение передних дисков, колодки изношены неравномерно. Задние тормоза в норме.',
      urgency: 'medium', techId: 's5', status: 'done',
      zones: {
        engine: { state: 'ok', note: 'Без замечаний.' },
        transmission: { state: 'ok', note: 'Без замечаний.' },
        brakes: { state: 'repair', note: 'Передние диски и колодки.' },
        suspension: { state: 'ok', note: 'Люфтов нет.' },
        tires: { state: 'ok', note: 'Протектор 6,4 мм.' },
        electrical: { state: 'ok', note: 'Без замечаний.' },
        body: { state: 'ok', note: 'Без замечаний.' }
      }
    },
    {
      id: 'i3', appointmentId: 'a5', customerId: 'c8', vehicleId: 'v8', date: day(0), mileage: 42190,
      complaint: 'Плановое ТО по регламенту.',
      findings: 'Все системы в норме. Воздушный фильтр загрязнён, заменён в рамках ТО.',
      urgency: 'low', techId: 's2', status: 'done',
      zones: {
        engine: { state: 'ok', note: 'Масло и фильтры заменены.' },
        transmission: { state: 'ok', note: 'Без замечаний.' },
        brakes: { state: 'ok', note: 'Износ 20%.' },
        suspension: { state: 'ok', note: 'Без замечаний.' },
        tires: { state: 'ok', note: 'Давление выставлено.' },
        electrical: { state: 'ok', note: 'Без замечаний.' },
        body: { state: 'ok', note: 'Без замечаний.' }
      }
    },
    {
      id: 'i4', appointmentId: 'a13', customerId: 'c5', vehicleId: 'v5', date: day(0), mileage: 201340,
      complaint: 'Плановое ТО автопарка, контроль перед ночным рейсом.',
      findings: 'Масло и фильтры подлежат замене. Задние тормозные колодки на пределе.',
      urgency: 'medium', techId: 's2', status: 'draft',
      zones: {
        engine: { state: 'attention', note: 'Масляный сервис просрочен на 1 200 км.' },
        transmission: { state: 'ok', note: 'Без замечаний.' },
        brakes: { state: 'repair', note: 'Задние колодки 2 мм.' },
        suspension: { state: 'ok', note: 'Без замечаний.' },
        tires: { state: 'ok', note: 'Протектор 4,5 мм.' },
        electrical: { state: 'ok', note: 'Без замечаний.' },
        body: { state: 'attention', note: 'Скол на лобовом стекле.' }
      }
    }
  ];

  var ESTIMATES = [
    {
      id: 'e1', number: 'СМ-2026-0142', customerId: 'c3', vehicleId: 'v3', appointmentId: 'a6', inspectionId: 'i2',
      status: 'approved', created: day(-2), decidedAt: day(-1), manager: 's6', note: 'Работы согласованы по телефону, смета подписана в демо-режиме.',
      items: [
        { kind: 'labor', name: 'Замена передних тормозных дисков и колодок', qty: 1, unit: 'компл.', labor: 1800, parts: 0, discount: 0 },
        { kind: 'part', name: 'Тормозной диск передний, комплект', qty: 1, unit: 'компл.', labor: 0, parts: 5480, discount: 0, partId: 'pt1' },
        { kind: 'part', name: 'Колодки тормозные передние', qty: 1, unit: 'компл.', labor: 0, parts: 2260, discount: 0, partId: 'pt2' },
        { kind: 'labor', name: 'Замена тормозной жидкости', qty: 1, unit: 'усл.', labor: 600, parts: 420, discount: 0 }
      ]
    },
    {
      id: 'e2', number: 'СМ-2026-0148', customerId: 'c8', vehicleId: 'v8', appointmentId: 'a5', inspectionId: 'i3',
      status: 'approved', created: day(0), decidedAt: day(0), manager: 's6', note: 'Плановое ТО согласовано клиентом в демо-кабинете.',
      items: [
        { kind: 'labor', name: 'Плановое ТО, регламент 40 000 км', qty: 1, unit: 'усл.', labor: 1600, parts: 0, discount: 0 },
        { kind: 'part', name: 'Масло моторное 5W-30, 6 л', qty: 1, unit: 'компл.', labor: 0, parts: 2880, discount: 0, partId: 'pt4' },
        { kind: 'part', name: 'Фильтр масляный', qty: 1, unit: 'шт.', labor: 0, parts: 520, discount: 0, partId: 'pt5' },
        { kind: 'part', name: 'Фильтр воздушный', qty: 1, unit: 'шт.', labor: 0, parts: 890, discount: 0, partId: 'pt6' }
      ]
    },
    {
      id: 'e3', number: 'СМ-2026-0151', customerId: 'c1', vehicleId: 'v1', appointmentId: 'a1', inspectionId: 'i1',
      status: 'pending', created: day(0), decidedAt: null, manager: 's6', note: 'Ожидает согласования клиента. Работы не начаты.',
      items: [
        { kind: 'labor', name: 'Замена цепи ГРМ и натяжителя', qty: 1, unit: 'усл.', labor: 5400, parts: 0, discount: 0 },
        { kind: 'part', name: 'Комплект цепи ГРМ', qty: 1, unit: 'компл.', labor: 0, parts: 8600, discount: 0, partId: 'pt7' },
        { kind: 'part', name: 'Прокладка передней крышки', qty: 1, unit: 'шт.', labor: 0, parts: 1340, discount: 0, partId: 'pt8' },
        { kind: 'labor', name: 'Масляный сервис', qty: 1, unit: 'усл.', labor: 900, parts: 2780, discount: 0 },
        { kind: 'part', name: 'Опора двигателя передняя', qty: 1, unit: 'шт.', labor: 0, parts: 2480, discount: 0, partId: 'pt9' }
      ]
    },
    {
      id: 'e4', number: 'СМ-2026-0139', customerId: 'c5', vehicleId: 'v5', appointmentId: 'a13', inspectionId: 'i4',
      status: 'approved', created: day(0), decidedAt: day(0), manager: 's6', note: 'Согласовано автопарком, единый счёт.',
      items: [
        { kind: 'labor', name: 'Плановое ТО фургона', qty: 1, unit: 'усл.', labor: 1400, parts: 0, discount: 0 },
        { kind: 'part', name: 'Масло дизельное 5W-30, 7 л', qty: 1, unit: 'компл.', labor: 0, parts: 3340, discount: 0, partId: 'pt10' },
        { kind: 'part', name: 'Фильтр топливный', qty: 1, unit: 'шт.', labor: 0, parts: 1780, discount: 0, partId: 'pt11' },
        { kind: 'labor', name: 'Замена задних тормозных колодок', qty: 1, unit: 'усл.', labor: 1200, parts: 0, discount: 0 },
        { kind: 'part', name: 'Колодки задние', qty: 1, unit: 'компл.', labor: 0, parts: 2140, discount: 0, partId: 'pt12' }
      ]
    },
    {
      id: 'e5', number: 'СМ-2026-0146', customerId: 'c5', vehicleId: 'v11', appointmentId: null, inspectionId: null,
      status: 'partial', created: day(-3), decidedAt: day(-2), manager: 's6', note: 'Клиент согласовал очистку EGR, замену сажевого фильтра перенёс на следующий визит.',
      items: [
        { kind: 'labor', name: 'Диагностика системы EGR', qty: 1, unit: 'усл.', labor: 1200, parts: 0, discount: 0, approved: true },
        { kind: 'labor', name: 'Очистка клапана EGR', qty: 1, unit: 'усл.', labor: 2600, parts: 0, discount: 0, approved: true },
        { kind: 'part', name: 'Прокладка EGR', qty: 1, unit: 'шт.', labor: 0, parts: 640, discount: 0, partId: 'pt13', approved: true },
        { kind: 'labor', name: 'Замена сажевого фильтра', qty: 1, unit: 'усл.', labor: 4200, parts: 0, discount: 0, approved: false, reason: 'Перенесено на следующий визит' },
        { kind: 'part', name: 'Сажевый фильтр', qty: 1, unit: 'шт.', labor: 0, parts: 28600, discount: 0, partId: 'pt14', approved: false, reason: 'Перенесено на следующий визит' }
      ]
    },
    {
      id: 'e6', number: 'СМ-2026-0152', customerId: 'c2', vehicleId: 'v2', appointmentId: 'a2', inspectionId: null,
      status: 'pending', created: day(0), decidedAt: null, manager: 's6', note: 'Предварительная смета по тормозной системе. Ожидает осмотра.',
      items: [
        { kind: 'labor', name: 'Диагностика тормозной системы', qty: 1, unit: 'усл.', labor: 900, parts: 0, discount: 0 },
        { kind: 'part', name: 'Диск тормозной передний', qty: 2, unit: 'шт.', labor: 0, parts: 4980, discount: 0, partId: 'pt1' },
        { kind: 'part', name: 'Колодки передние', qty: 1, unit: 'компл.', labor: 0, parts: 2380, discount: 0, partId: 'pt2' }
      ]
    },
    {
      id: 'e7', number: 'СМ-2026-0153', customerId: 'c6', vehicleId: 'v6', appointmentId: 'a7', inspectionId: null,
      status: 'draft', created: day(0), decidedAt: null, manager: 's6', note: 'Черновик. Будет уточнён после диагностики.',
      items: [
        { kind: 'labor', name: 'Расширенная диагностика после трека', qty: 1, unit: 'усл.', labor: 2400, parts: 0, discount: 0 }
      ]
    }
  ];

  var WORKORDERS = [
    {
      id: 'w1', number: 'ЗН-2026-0311', customerId: 'c1', vehicleId: 'v1', appointmentId: 'a1', estimateId: null, inspectionId: 'i1',
      techId: 's3', bayId: 'b3', status: 'diagnostics', created: day(0), startedAt: nowIso(-120), dueAt: day(1), completedAt: null,
      mileage: 98420, note: 'Диагностика перед сметой. Работы по ДВС не начинать до согласования.',
      tasks: [
        { name: 'Компьютерная диагностика всех блоков', done: true, techId: 's3' },
        { name: 'Проверка цепи ГРМ и давления масла', done: false, techId: 's3' },
        { name: 'Фотофиксация дефектов', done: true, techId: 's3' }
      ],
      parts: [], laborHours: 1.5
    },
    {
      id: 'w2', number: 'ЗН-2026-0308', customerId: 'c3', vehicleId: 'v3', appointmentId: 'a6', estimateId: 'e1', inspectionId: 'i2',
      techId: 's5', bayId: 'b4', status: 'qc', created: day(-1), startedAt: nowIso(-1500), dueAt: day(0), completedAt: null,
      mileage: 142610, note: 'Проверить биение после установки, контрольный тест-драйв.',
      tasks: [
        { name: 'Замена передних дисков и колодок', done: true, techId: 's5' },
        { name: 'Замена тормозной жидкости', done: true, techId: 's5' },
        { name: 'Контрольный тест-драйв', done: false, techId: 's8' }
      ],
      parts: [ { partId: 'pt1', qty: 1, price: 5480 }, { partId: 'pt2', qty: 1, price: 2260 } ],
      laborHours: 2.5
    },
    {
      id: 'w3', number: 'ЗН-2026-0310', customerId: 'c8', vehicleId: 'v8', appointmentId: 'a5', estimateId: 'e2', inspectionId: 'i3',
      techId: 's2', bayId: 'b1', status: 'ready', created: day(0), startedAt: nowIso(-600), dueAt: day(0), completedAt: nowIso(-60),
      mileage: 42190, note: 'Готов к выдаче. Клиент уведомлён в демо-режиме.',
      tasks: [
        { name: 'Масляный сервис', done: true, techId: 's2' },
        { name: 'Замена воздушного фильтра', done: true, techId: 's2' },
        { name: 'Финальный контроль качества', done: true, techId: 's8' }
      ],
      parts: [ { partId: 'pt4', qty: 1, price: 2880 }, { partId: 'pt5', qty: 1, price: 520 }, { partId: 'pt6', qty: 1, price: 890 } ],
      laborHours: 2
    },
    {
      id: 'w4', number: 'ЗН-2026-0309', customerId: 'c5', vehicleId: 'v5', appointmentId: 'a13', estimateId: 'e4', inspectionId: 'i4',
      techId: 's2', bayId: 'b1', status: 'parts', created: day(0), startedAt: nowIso(-400), dueAt: day(1), completedAt: null,
      mileage: 201340, note: 'Ожидание топливного фильтра и задних колодок.',
      tasks: [
        { name: 'Масляный сервис', done: true, techId: 's2' },
        { name: 'Замена топливного фильтра', done: false, techId: 's2' },
        { name: 'Замена задних колодок', done: false, techId: 's5' }
      ],
      parts: [ { partId: 'pt10', qty: 1, price: 3340 }, { partId: 'pt11', qty: 1, price: 1780 }, { partId: 'pt12', qty: 1, price: 2140 } ],
      laborHours: 2.5
    },
    {
      id: 'w5', number: 'ЗН-2026-0306', customerId: 'c5', vehicleId: 'v11', appointmentId: null, estimateId: 'e5', inspectionId: null,
      techId: 's4', bayId: 'b3', status: 'repair', created: day(-2), startedAt: nowIso(-2200), dueAt: day(0), completedAt: null,
      mileage: 232700, note: 'Только согласованные позиции. Сажевый фильтр не трогать.',
      tasks: [
        { name: 'Диагностика EGR', done: true, techId: 's4' },
        { name: 'Очистка клапана EGR', done: false, techId: 's4' }
      ],
      parts: [ { partId: 'pt13', qty: 1, price: 640 } ],
      laborHours: 2
    },
    {
      id: 'w6', number: 'ЗН-2026-0298', customerId: 'c10', vehicleId: 'v10', appointmentId: null, estimateId: null, inspectionId: null,
      techId: 's4', bayId: 'b2', status: 'queued', created: day(0), startedAt: null, dueAt: day(2), completedAt: null,
      mileage: 127880, note: 'Запланировано после подтверждения клиента.',
      tasks: [ { name: 'Диагностика утечки тока', done: false, techId: 's4' } ], parts: [], laborHours: 1
    },
    {
      id: 'w7', number: 'ЗН-2026-0291', customerId: 'c3', vehicleId: 'v3', appointmentId: null, estimateId: null, inspectionId: null,
      techId: 's5', bayId: 'b4', status: 'handed', created: day(-12), startedAt: nowIso(-26000), dueAt: day(-11), completedAt: nowIso(-24000),
      mileage: 139200, note: 'Закрыто, автомобиль выдан. История обновлена.',
      tasks: [ { name: 'Замена втулок стабилизатора', done: true, techId: 's5' } ], parts: [], laborHours: 1.5
    }
  ];

  var PARTS = [
    { id: 'pt1', sku: 'BRK-DSC-340', name: 'Тормозной диск передний 340 мм', category: 'Тормоза', fits: 'BMW 5 / X5, Audi A6', supplier: 'NordParts', buy: 3820, sell: 5480, stock: 6, min: 4, location: 'A-01' },
    { id: 'pt2', sku: 'BRK-PAD-19', name: 'Колодки тормозные передние', category: 'Тормоза', fits: 'BMW 5 / X5', supplier: 'NordParts', buy: 1540, sell: 2260, stock: 9, min: 6, location: 'A-02' },
    { id: 'pt4', sku: 'OIL-5W30-6', name: 'Масло моторное 5W-30, 6 л', category: 'Жидкости', fits: 'BMW, Audi, VW', supplier: 'LubriLine', buy: 2100, sell: 2880, stock: 18, min: 10, location: 'B-04' },
    { id: 'pt5', sku: 'FLT-OIL-77', name: 'Фильтр масляный', category: 'Фильтры', fits: 'BMW B58 / B48', supplier: 'FilterPro', buy: 340, sell: 520, stock: 22, min: 12, location: 'B-05' },
    { id: 'pt6', sku: 'FLT-AIR-31', name: 'Фильтр воздушный', category: 'Фильтры', fits: 'BMW X5 / 5', supplier: 'FilterPro', buy: 610, sell: 890, stock: 11, min: 8, location: 'B-06' },
    { id: 'pt7', sku: 'ENG-CHN-B58', name: 'Комплект цепи ГРМ B58', category: 'Двигатель', fits: 'BMW 540i / X5 40i', supplier: 'TechMotor', buy: 6400, sell: 8600, stock: 2, min: 2, location: 'C-01' },
    { id: 'pt8', sku: 'ENG-GSK-12', name: 'Прокладка передней крышки', category: 'Двигатель', fits: 'BMW B58', supplier: 'TechMotor', buy: 920, sell: 1340, stock: 4, min: 3, location: 'C-02' },
    { id: 'pt9', sku: 'ENG-MNT-08', name: 'Опора двигателя передняя', category: 'Двигатель', fits: 'BMW 5 / X5', supplier: 'TechMotor', buy: 1820, sell: 2480, stock: 3, min: 3, location: 'C-03' },
    { id: 'pt10', sku: 'OIL-5W30-7D', name: 'Масло дизельное 5W-30, 7 л', category: 'Жидкости', fits: 'Ford Transit, Sprinter', supplier: 'LubriLine', buy: 2460, sell: 3340, stock: 7, min: 8, location: 'B-07' },
    { id: 'pt11', sku: 'FLT-FUEL-42', name: 'Фильтр топливный', category: 'Фильтры', fits: 'Ford Transit 2.0', supplier: 'FilterPro', buy: 1260, sell: 1780, stock: 1, min: 4, location: 'B-08' },
    { id: 'pt12', sku: 'BRK-PAD-RE', name: 'Колодки задние', category: 'Тормоза', fits: 'Ford Transit', supplier: 'NordParts', buy: 1510, sell: 2140, stock: 5, min: 4, location: 'A-03' },
    { id: 'pt13', sku: 'EGR-GSK-15', name: 'Прокладка EGR', category: 'Двигатель', fits: 'Mercedes Sprinter 315', supplier: 'DieselWorks', buy: 420, sell: 640, stock: 3, min: 4, location: 'C-05' },
    { id: 'pt14', sku: 'DPF-SPR-315', name: 'Сажевый фильтр', category: 'Двигатель', fits: 'Mercedes Sprinter 315', supplier: 'DieselWorks', buy: 21400, sell: 28600, stock: 1, min: 1, location: 'D-01' },
    { id: 'pt15', sku: 'ELC-BAT-AGM', name: 'АКБ AGM 80 Ah', category: 'Электрика', fits: 'BMW, Volvo, VW', supplier: 'VoltPro', buy: 4100, sell: 5890, stock: 4, min: 3, location: 'E-01' },
    { id: 'pt16', sku: 'CLM-FLT-CAB', name: 'Фильтр салонный угольный', category: 'Климат', fits: 'Volvo XC60 / XC90', supplier: 'FilterPro', buy: 480, sell: 760, stock: 14, min: 10, location: 'B-09' }
  ];

  var PAYMENTS = [
    { id: 'p1', invoice: 'СЧ-2026-0912', customerId: 'c3', vehicleId: 'v3', workOrderId: 'w2', amount: 10100, paid: 10100, method: 'card', status: 'paid', date: day(-1), note: 'Оплата картой в сервисе.' },
    { id: 'p2', invoice: 'СЧ-2026-0915', customerId: 'c8', vehicleId: 'v8', workOrderId: 'w3', amount: 5890, paid: 3000, method: 'cash', status: 'partial', date: day(0), note: 'Аванс наличными, остаток при выдаче.' },
    { id: 'p3', invoice: 'СЧ-2026-0898', customerId: 'c3', vehicleId: 'v3', workOrderId: 'w7', amount: 8600, paid: 8600, method: 'card', status: 'paid', date: day(-11), note: 'Закрыто.' },
    { id: 'p4', invoice: 'СЧ-2026-0919', customerId: 'c5', vehicleId: 'v5', workOrderId: 'w4', amount: 12400, paid: 0, method: 'transfer', status: 'unpaid', date: day(0), note: 'Счёт на юрлицо, оплата по договору.' },
    { id: 'p5', invoice: 'СЧ-2026-0917', customerId: 'c5', vehicleId: 'v11', workOrderId: 'w5', amount: 7800, paid: 5000, method: 'card', status: 'partial', date: day(-1), note: 'Частичная оплата, остаток после работ.' },
    { id: 'p6', invoice: 'СЧ-2026-0918', customerId: 'c2', vehicleId: 'v2', workOrderId: null, amount: 2980, paid: 0, method: 'transfer', status: 'unpaid', date: day(0), note: 'Предварительный счёт на диагностику.' }
  ];

  var REMINDERS = [
    { id: 'r1', customerId: 'c1', vehicleId: 'v1', type: 'oil', due: day(3), mileage: 100000, status: 'planned', note: 'Масляный сервис через 1 580 км.' },
    { id: 'r2', customerId: 'c2', vehicleId: 'v2', type: 'brake', due: day(9), mileage: 64000, status: 'planned', note: 'Контроль тормозных дисков после диагностики.' },
    { id: 'r3', customerId: 'c5', vehicleId: 'v5', type: 'maintenance', due: day(-4), mileage: 202000, status: 'sent', note: 'Просрочено плановое ТО автопарка.' },
    { id: 'r4', customerId: 'c7', vehicleId: 'v7', type: 'tire', due: day(0), mileage: 87500, status: 'planned', note: 'Сезонная смена шин.' },
    { id: 'r5', customerId: 'c9', vehicleId: 'v9', type: 'maintenance', due: day(18), mileage: 76000, status: 'planned', note: 'Регламент 75 000 км, гибридная система.' },
    { id: 'r6', customerId: 'c8', vehicleId: 'v8', type: 'oil', due: day(210), mileage: 52000, status: 'planned', note: 'Следующее ТО через 10 000 км.' }
  ];

  var HISTORY = [
    { id: 'h1', vehicleId: 'v1', date: day(-212), mileage: 88300, summary: 'Плановое ТО, замена масла и фильтров. Диагностика подвески.', parts: ['Масло 5W-30', 'Фильтр масляный', 'Фильтр воздушный'], total: 6120, workOrderId: null },
    { id: 'h2', vehicleId: 'v1', date: day(-24), mileage: 95400, summary: 'Замена втулок стабилизатора, диагностика стуков.', parts: ['Втулки стабилизатора'], total: 3480, workOrderId: null },
    { id: 'h3', vehicleId: 'v3', date: day(-11), mileage: 139200, summary: 'Замена втулок стабилизатора, контроль развала.', parts: ['Втулки стабилизатора'], total: 8600, workOrderId: 'w7' },
    { id: 'h4', vehicleId: 'v3', date: day(-1), mileage: 142610, summary: 'Передние тормозные диски и колодки, тормозная жидкость.', parts: ['Диски передние', 'Колодки передние', 'Жидкость DOT 4'], total: 10100, workOrderId: 'w2' },
    { id: 'h5', vehicleId: 'v2', date: day(-40), mileage: 58400, summary: 'Плановое ТО, замена масла и салонного фильтра.', parts: ['Масло 5W-30', 'Фильтр салонный'], total: 4980, workOrderId: null },
    { id: 'h6', vehicleId: 'v8', date: day(0), mileage: 42190, summary: 'Плановое ТО 40 000 км, масло и фильтры.', parts: ['Масло 5W-30', 'Фильтр масляный', 'Фильтр воздушный'], total: 5890, workOrderId: 'w3' },
    { id: 'h7', vehicleId: 'v5', date: day(-82), mileage: 194800, summary: 'Плановое ТО, замена топливного фильтра.', parts: ['Масло дизельное', 'Фильтр топливный'], total: 8120, workOrderId: null },
    { id: 'h8', vehicleId: 'v10', date: day(-89), mileage: 119200, summary: 'Диагностика электрики, замена АКБ.', parts: ['АКБ AGM 80 Ah'], total: 7340, workOrderId: null }
  ];

  var ACTIVITY = [
    { id: 'ac1', at: nowIso(-35), kind: 'estimate', text: 'Смета СМ-2026-0152 создана для Марины Лебедевой', entity: 'e6', user: 's6' },
    { id: 'ac2', at: nowIso(-80), kind: 'appointment', text: 'Новая запись MH-2404: шиномонтаж, MINI Cooper S', entity: 'a4', user: 'site' },
    { id: 'ac3', at: nowIso(-120), kind: 'workorder', text: 'Заказ ЗН-2026-0311 переведён в диагностику', entity: 'w1', user: 's3' },
    { id: 'ac4', at: nowIso(-160), kind: 'payment', text: 'Получен аванс 3 000 ₴ по заказу ЗН-2026-0310', entity: 'p2', user: 's6' },
    { id: 'ac5', at: nowIso(-220), kind: 'inspection', text: 'Осмотр i4 сохранён: 2 зоны требуют внимания', entity: 'i4', user: 's2' },
    { id: 'ac6', at: nowIso(-360), kind: 'estimate', text: 'Смета СМ-2026-0146 частично согласована автопарком', entity: 'e5', user: 's6' },
    { id: 'ac7', at: nowIso(-500), kind: 'workorder', text: 'Заказ ЗН-2026-0308 переведён в контроль качества', entity: 'w2', user: 's5' },
    { id: 'ac8', at: nowIso(-900), kind: 'appointment', text: 'Запись MH-2406 подтверждена, бокс 02', entity: 'a7', user: 's6' }
  ];

  var USERS = [
    { id: 'u1', staffId: 's1', name: 'Артём Ковалёв', title: 'Руководитель сервиса', initials: 'АК' },
    { id: 'u2', staffId: 's6', name: 'Нина Власова', title: 'Сервис-консультант', initials: 'НВ' },
    { id: 'u3', staffId: 's3', name: 'Игорь Литвин', title: 'Диагностик', initials: 'ИЛ' }
  ];

  window.MH_SEED = {
    version: 1,
    today: day(0),
    staff: STAFF,
    bays: BAYS,
    services: SERVICES,
    customers: CUSTOMERS,
    vehicles: VEHICLES,
    appointments: APPOINTMENTS,
    inspections: INSPECTIONS,
    estimates: ESTIMATES,
    workorders: WORKORDERS,
    parts: PARTS,
    payments: PAYMENTS,
    reminders: REMINDERS,
    history: HISTORY,
    activity: ACTIVITY,
    users: USERS,
    settings: {
      company: 'MOTORHAUS',
      legal: 'MOTORHAUS Service & Engineering (демо)',
      phone: '+380 44 380 12 00',
      email: 'service@motorhaus.demo',
      address: 'Киев, ул. Инженерная, 12 (демонстрационный адрес)',
      hours: 'Пн–Сб 08:00–19:00',
      currency: '₴',
      taxRate: 0,
      demo: true
    }
  };
})();
