import { LocalizedNumberInput } from './LocalizedNumberInput';
import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Wind,
  Play,
  Pause,
  RotateCcw,
  Clock,
  Activity,
  Layers,
  Award,
  ShieldCheck,
  CheckCircle2,
  Droplets,
  Zap,
  Info,
  ChevronDown,
  ChevronUp,
  Share2,
  Sliders,
  Scale,
} from 'lucide-react';
import { PyramidNote, CalculationResult } from '../types/perfume';
import { SupportedLanguage } from '../types/i18n';
import { formatNum } from '../utils/calculations';
import { useLanguage } from '../context/LanguageContext';
import { LText, makeT, fmt, pickArEn } from '../لغات/localize';
import {
  enrichPyramidNote,
  sortNotesByTierOrder,
  generateCustomSprayScenario,
  getNoteActivityAtMinute,
  EvolutionScenarioStage,
} from '../utils/volatilityHelper';
import { PerfumeSpraySimulator } from './PerfumeSpraySimulator';


const S = {
  clip_tpl: {
    ar: `🧪 عرض توضيحي لطبقات العطر ({vol} مل - تركيز {conc}%):\n{story}\n\nنقطة العرض الحالية [{time}]:\n• مؤشر عرض نسبي (غير مقاس): {rating} ({projection}/100)\n• ما تعرضه الرسوم: {happens}\n• الرائحة الفعلية: لا يستنتجها النموذج ({perception})\n• ملاحظة للاختبار: {advice}\n\nنسب الطبقات المدخلة:\n- القمة ({top}%): {top_notes}\n- القلب ({heart}%): {heart_notes}\n- القاعدة ({base}%): {base_notes}`,
    en: `🧪 Illustrative fragrance-tier scenario ({vol}ml — {conc}%):\n{story}\n\nCurrent display point [{time}]:\n• Relative display index (not measured): {rating} ({projection}/100)\n• What the animation shows: {happens}\n• Actual scent: not inferred by this model ({perception})\n• Testing note: {advice}\n\nEntered tier percentages:\n- Top ({top}%): {top_notes}\n- Heart ({heart}%): {heart_notes}\n- Base ({base}%): {base_notes}`,
    fr: `🧪 Scénario indicatif des catégories olfactives ({vol} ml — {conc} %) :\n{story}\n\nPoint d’affichage [{time}] :\n• Indice visuel relatif (non mesuré) : {rating} ({projection}/100)\n• Ce que montre l’animation : {happens}\n• Odeur réelle : ce modèle ne la déduit pas ({perception})\n• Conseil de test : {advice}\n\nPourcentages des catégories saisies :\n- Tête ({top} %) : {top_notes}\n- Cœur ({heart} %) : {heart_notes}\n- Fond ({base} %) : {base_notes}`,
    es: `🧪 Escenario ilustrativo de categorías olfativas ({vol} ml — {conc} %):\n{story}\n\nPunto de visualización [{time}]:\n• Índice visual relativo (no medido): {rating} ({projection}/100)\n• Lo que muestra la animación: {happens}\n• Aroma real: este modelo no lo deduce ({perception})\n• Nota de prueba: {advice}\n\nPorcentajes de las categorías ingresadas:\n- Salida ({top}%): {top_notes}\n- Corazón ({heart}%): {heart_notes}\n- Fondo ({base}%): {base_notes}`,
    it: `🧪 Scenario illustrativo delle categorie olfattive ({vol} ml — {conc}%):\n{story}\n\nPunto di visualizzazione [{time}]:\n• Indice visivo relativo (non misurato): {rating} ({projection}/100)\n• Cosa mostra l’animazione: {happens}\n• Odore reale: il modello non lo deduce ({perception})\n• Nota per la prova: {advice}\n\nPercentuali delle categorie inserite:\n- Testa ({top}%): {top_notes}\n- Cuore ({heart}%): {heart_notes}\n- Fondo ({base}%): {base_notes}`,
    de: `🧪 Illustratives Szenario der Duftkategorien ({vol} ml — {conc} %):\n{story}\n\nAktueller Anzeigepunkt [{time}]:\n• Relativer visueller Index (nicht gemessen): {rating} ({projection}/100)\n• Was die Animation zeigt: {happens}\n• Tatsächlicher Duft: wird von diesem Modell nicht abgeleitet ({perception})\n• Hinweis zum Testen: {advice}\n\nAnteile der eingegebenen Kategorien:\n- Kopf ({top} %): {top_notes}\n- Herz ({heart} %): {heart_notes}\n- Basis ({base} %): {base_notes}`,
    ru: `🧪 Иллюстративный сценарий категорий нот ({vol} мл — {conc}%):\n{story}\n\nТекущая точка отображения [{time}]:\n• Относительный визуальный индекс (не измерен): {rating} ({projection}/100)\n• Что показывает анимация: {happens}\n• Реальный запах: модель его не выводит ({perception})\n• Примечание для тестирования: {advice}\n\nДоли введённых категорий:\n- Верх ({top}%): {top_notes}\n- Сердце ({heart}%): {heart_notes}\n- База ({base}%): {base_notes}`,
    zh: `🧪 香调类别示意情景（{vol}ml — {conc}%）：\n{story}\n\n当前示意点【{time}】：\n• 相对视觉指数（非实测）：{rating}（{projection}/100）\n• 动画展示内容：{happens}\n• 实际气味：模型不会推断（{perception}）\n• 测试提示：{advice}\n\n输入的类别比例：\n- 前调（{top}%）：{top_notes}\n- 中调（{heart}%）：{heart_notes}\n- 后调（{base}%）：{base_notes}`,
    tr: `🧪 Koku kategorileri için gösterim amaçlı senaryo ({vol} ml — %{conc}):\n{story}\n\nMevcut gösterim noktası [{time}]:\n• Göreli görsel indeks (ölçülmemiş): {rating} ({projection}/100)\n• Animasyonun gösterdiği: {happens}\n• Gerçek koku: model tarafından çıkarılamaz ({perception})\n• Test notu: {advice}\n\nGirilen kategori yüzdeleri:\n- Üst (%{top}): {top_notes}\n- Kalp (%{heart}): {heart_notes}\n- Dip (%{base}): {base_notes}`,
    fa: `🧪 نمایش نمایشیِ رده‌های بویایی ({vol} میلی‌لیتر — {conc}٪):\n{story}\n\nنقطهٔ نمایشی کنونی [{time}]:\n• شاخص بصری نسبی (اندازه‌گیری‌نشده): {rating} ({projection}/100)\n• آنچه انیمیشن نشان می‌دهد: {happens}\n• بوی واقعی: از این مدل استنباط نمی‌شود ({perception})\n• یادداشت آزمون: {advice}\n\nدرصد رده‌های واردشده:\n- ابتدایی ({top}٪): {top_notes}\n- میانی ({heart}٪): {heart_notes}\n- پایانی ({base}٪): {base_notes}`
  },
  badge_1: { ar: 'تصنيف طبقة القمة (ليس زمناً مقاساً)', en: 'Top-tier label (not a measured time)', fr: 'Classement tête (durée non mesurée)', es: 'Categoría de salida (tiempo no medido)', it: 'Categoria di testa (tempo non misurato)', de: 'Kopfnoten-Kategorie (keine gemessene Zeit)', ru: 'Категория верхних нот (время не измерено)', zh: '前调类别（非实测时间）', tr: 'Üst nota kategorisi (ölçülmüş süre değildir)', fa: 'دستهٔ نت‌های آغازین (زمان اندازه‌گیری‌شده نیست)' },
  badge_2: { ar: 'تصنيف نسبي أعلى (توضيحي)', en: 'Higher relative tier (illustrative)', fr: 'Catégorie relative supérieure (indicative)', es: 'Categoría relativa superior (ilustrativa)', it: 'Categoria relativa superiore (illustrativa)', de: 'Höhere relative Kategorie (illustrativ)', ru: 'Более высокая относительная категория (иллюстративно)', zh: '较高相对类别（示意）', tr: 'Daha yüksek göreli kategori (görsel)', fa: 'دسته‌بندی نسبی بالاتر (نمایشی)' },
  badge_3: { ar: 'تصنيف طبقة القلب (ليس زمناً مقاساً)', en: 'Heart-tier label (not a measured time)', fr: 'Classement cœur (durée non mesurée)', es: 'Categoría de corazón (tiempo no medido)', it: 'Categoria di cuore (tempo non misurato)', de: 'Herznoten-Kategorie (keine gemessene Zeit)', ru: 'Категория нот сердца (время не измерено)', zh: '中调类别（非实测时间）', tr: 'Kalp nota kategorisi (ölçülmüş süre değildir)', fa: 'دستهٔ نت‌های میانی (زمان اندازه‌گیری‌شده نیست)' },
  badge_4: { ar: 'تصنيف نسبي أقل (توضيحي)', en: 'Lower relative tier (illustrative)', fr: 'Catégorie relative inférieure (indicative)', es: 'Categoría relativa inferior (ilustrativa)', it: 'Categoria relativa inferiore (illustrativa)', de: 'Niedrigere relative Kategorie (illustrativ)', ru: 'Более низкая относительная категория (иллюстративно)', zh: '较低相对类别（示意）', tr: 'Daha düşük göreli kategori (görsel)', fa: 'دسته‌بندی نسبی پایین‌تر (نمایشی)' },
  badge_5: { ar: 'تصنيف طبقة القاعدة (ليس زمناً مقاساً)', en: 'Base-tier label (not a measured time)', fr: 'Classement fond (durée non mesurée)', es: 'Categoría de fondo (tiempo no medido)', it: 'Categoria di fondo (tempo non misurato)', de: 'Basisnoten-Kategorie (keine gemessene Zeit)', ru: 'Категория базовых нот (время не измерено)', zh: '后调类别（非实测时间）', tr: 'Dip nota kategorisi (ölçülmüş süre değildir)', fa: 'دستهٔ نت‌های پایانی (زمان اندازه‌گیری‌شده نیست)' },
  atomized: { ar: 'بدأ العرض البصري للرش', en: 'Spray visual begins', fr: 'Début de la visualisation du spray', es: 'Comienza la visualización del spray', it: 'Inizio della visualizzazione dello spray', de: 'Sprühvisualisierung beginnt', ru: 'Начало визуализации распыления', zh: '喷雾示意开始', tr: 'Püskürtme gösterimi başladı', fa: 'آغاز نمایش بصری اسپری' },
  atomized_desc_tpl: { ar: 'بدأت رسوم الرش التوضيحية. «{n}» مثال من طبقة القمة المدخلة؛ لا تحاكي الرسوم القطرات أو مسافة الانتشار أو التبخر.', en: 'The illustrative spray animation has started. “{n}” is an example from the entered top tier; the animation does not model droplets, travel distance, or evaporation.', fr: 'L’animation indicative du spray a commencé. « {n} » est un exemple de la catégorie de tête saisie ; elle ne modélise ni les gouttelettes, ni la distance de diffusion, ni l’évaporation.', es: 'Comenzó la animación ilustrativa del spray. «{n}» es un ejemplo de la categoría de salida ingresada; no se modelan gotas, distancia de difusión ni evaporación.', it: 'È iniziata l’animazione illustrativa dello spray. «{n}» è un esempio della categoria di testa inserita; l’animazione non modella gocce, distanza di diffusione o evaporazione.', de: 'Die illustrative Sprühanimation hat begonnen. „{n}“ ist ein Beispiel aus der eingegebenen Kopfnoten-Kategorie; Tröpfchen, Ausbreitungsdistanz und Verdunstung werden nicht modelliert.', ru: 'Началась иллюстративная анимация распыления. «{n}» — пример из введённой категории верхних нот; размер капель, расстояние распространения и испарение не моделируются.', zh: '喷雾示意动画已开始。“{n}”是输入前调类别中的示例；动画不模拟液滴、传播距离或挥发。', tr: 'Gösterim amaçlı püskürtme animasyonu başladı. “{n}”, girilen üst nota kategorisinden bir örnektir; animasyon damlaları, yayılma mesafesini veya buharlaşmayı modellemez.', fa: 'انیمیشن نمایشی اسپری آغاز شد. «{n}» نمونه\u200cای از ردهٔ ابتداییِ واردشده است؛ انیمیشن قطره\u200cها، فاصلهٔ انتشار یا تبخیر را مدل نمی\u200cکند.' },
  badge_top: { ar: 'هرم الفئات العطرية وجدول عرض توضيحي', en: 'Fragrance-tier chart and illustrative timeline', fr: 'Pyramide des catégories olfactives et chronologie indicative', es: 'Pirámide de categorías olfativas y cronología ilustrativa', it: 'Piramide delle categorie olfattive e sequenza illustrativa', de: 'Duftkategorien-Pyramide und illustrative Zeitleiste', ru: 'Пирамида категорий нот и иллюстративная шкала', zh: '香调类别金字塔与示意时间线', tr: 'Koku kategorisi piramidi ve gösterim amaçlı zaman çizelgesi', fa: 'هرم رده\u200cهای بویایی و خط زمانی نمایشی' },
  page_desc_tpl: { ar: 'الكتلة المحسوبة للمركز ({w} جم) وفق المدخلات الحالية. تُعرض النسب حسب تصنيفات القمة والقلب والقاعدة؛ الجدول والمؤشرات توضيحية عامة غير معايرة، وليست قياسات أو تنبؤات للمواد.', en: 'Calculated concentrate mass ({w}g) from the current inputs. Ratios are grouped by entered top, heart, and base labels; the timeline and indices are generic, uncalibrated illustrations—not ingredient measurements or predictions.', fr: 'Masse calculée du concentré ({w} g) à partir des paramètres saisis. Les proportions sont regroupées selon les catégories tête, cœur et fond ; la chronologie et les indices sont indicatifs, génériques et non calibrés, pas des mesures ni des prédictions pour les ingrédients.', es: 'Masa calculada del concentrado ({w} g) según los datos actuales. Las proporciones se agrupan por las categorías ingresadas de salida, corazón y fondo; la cronología y los índices son ilustrativos, genéricos y no calibrados, no mediciones ni predicciones de los ingredientes.', it: 'Massa calcolata del concentrato ({w} g) in base agli input attuali. Le proporzioni sono raggruppate secondo le categorie inserite di testa, cuore e fondo; sequenza e indici sono indicativi, generici e non calibrati, non misure o previsioni degli ingredienti.', de: 'Berechnete Konzentratmasse ({w} g) anhand der aktuellen Eingaben. Die Anteile sind nach den eingegebenen Kategorien Kopf, Herz und Basis gruppiert; Zeitleiste und Indizes sind allgemeine, nicht kalibrierte Illustrationen – keine Messungen oder Vorhersagen zu den Inhaltsstoffen.', ru: 'Расчётная масса концентрата ({w} г) по текущим входным данным. Доли сгруппированы по введённым категориям верхних, сердечных и базовых нот; шкала и индексы — общие неоткалиброванные иллюстрации, а не измерения или прогнозы для ингредиентов.', zh: '根据当前输入计算的香精质量（{w}g）。比例按输入的前调、中调和后调类别分组；时间线和指数是通用、未校准的示意内容，并非原料测量值或预测。', tr: 'Mevcut girdilere göre hesaplanan konsantre kütlesi ({w} g). Oranlar girilen üst, kalp ve dip kategorilerine göre gruplanır; zaman çizelgesi ve indeksler genel, kalibre edilmemiş gösterimlerdir; malzeme ölçümü veya tahmini değildir.', fa: 'جرم محاسبه\u200cشدهٔ کنسانتره ({w} گرم) بر پایهٔ ورودی\u200cهای فعلی است. نسبت\u200cها بر اساس رده\u200cهای ابتدایی، میانی و پایانیِ واردشده گروه\u200cبندی می\u200cشوند؛ خط زمانی و شاخص\u200cها نمایشی، عمومی و کالیبره\u200cنشده\u200cاند و اندازه\u200cگیری یا پیش\u200cبینی مواد نیستند.' },
  simulator_tagline: { ar: 'عرض رش توضيحي ومؤشرات نموذج عامة غير معايرة', en: 'Illustrative spray view and generic, uncalibrated model indices', fr: 'Vue indicative du spray et indices génériques non calibrés', es: 'Vista ilustrativa del spray e índices genéricos no calibrados', it: 'Vista illustrativa dello spray e indici generici non calibrati', de: 'Illustrative Sprühansicht und allgemeine, nicht kalibrierte Modellindizes', ru: 'Иллюстративный вид распыления и общие неоткалиброванные индексы', zh: '喷雾示意视图与通用未校准模型指数', tr: 'Gösterim amaçlı püskürtme görünümü ve genel, kalibre edilmemiş model indeksleri', fa: 'نمایش نمایشی اسپری و شاخص‌های عمومیِ کالیبره‌نشده' },
  simulator_open: { ar: 'فتح العرض التوضيحي', en: 'Open illustrative view', fr: 'Ouvrir la vue indicative', es: 'Abrir vista ilustrativa', it: 'Apri la vista illustrativa', de: 'Illustrative Ansicht öffnen', ru: 'Открыть иллюстративный вид', zh: '打开示意视图', tr: 'Gösterim amaçlı görünümü aç', fa: 'بازکردن نمای نمایشی' },
  simulator_close: { ar: 'إخفاء العرض التوضيحي', en: 'Hide illustrative view', fr: 'Masquer la vue indicative', es: 'Ocultar vista ilustrativa', it: 'Nascondi la vista illustrativa', de: 'Illustrative Ansicht ausblenden', ru: 'Скрыть иллюстративный вид', zh: '隐藏示意视图', tr: 'Gösterim amaçlı görünümü gizle', fa: 'پنهان‌کردن نمای نمایشی' },
  simulate_cta: { ar: 'محاكاة رش العطر الآن 💨', en: 'Simulate Perfume Spray 💨', fr: 'Simuler la pulvérisation 💨', es: 'Simular pulverización 💨', it: 'Simula lo spray 💨', de: 'Sprühvorgang simulieren 💨', ru: 'Смоделировать распыление 💨', zh: '立即模拟喷洒 💨', tr: 'Püskürtmeyi simüle et 💨', fa: 'شبیه‌سازی اسپری عطر 💨' },
  copy_scenario_tooltip: { ar: 'نسخ ملخص السيناريو التخيلي', en: 'Copy scenario summary', fr: 'Copier le résumé du scénario', es: 'Copiar resumen del escenario', it: 'Copia riepilogo scenario', de: 'Szenario-Zusammenfassung kopieren', ru: 'Скопировать сводку сценария', zh: '复制情景摘要', tr: 'Senaryo özetini kopyala', fa: 'کپی خلاصه سناریو' },
  copied_ok: { ar: 'تم النسخ بنجاح!', en: 'Copied Successfully!', fr: 'Copié !', es: '¡Copiado!', it: 'Copiato!', de: 'Kopiert!', ru: 'Скопировано!', zh: '已复制！', tr: 'Kopyalandı!', fa: 'با موفقیت کپی شد!' },
  share_scenario: { ar: 'مشاركة السيناريو', en: 'Share Scenario', fr: 'Partager le scénario', es: 'Compartir escenario', it: 'Condividi scenario', de: 'Szenario teilen', ru: 'Поделиться сценарием', zh: '分享情景', tr: 'Senaryoyu paylaş', fa: 'همرسانی سناریو' },
  total_ratio: { ar: 'مجموع نسب الهرم:', en: 'Pyramid Total Ratio:', fr: 'Ratio total de la pyramide :', es: 'Proporción total:', it: 'Rapporto totale:', de: 'Gesamtverhältnis:', ru: 'Сумма долей:', zh: '金字塔总占比：', tr: 'Piramit toplam oranı:', fa: 'مجموع نسبت‌های هرم:' },
  balanced: { ar: '✓ موزون بالكامل 100%', en: '✓ Perfectly Balanced 100%', fr: '✓ Parfaitement équilibré 100 %', es: '✓ Perfectamente equilibrado 100%', it: '✓ Perfettamente bilanciato 100%', de: '✓ Perfekt ausbalanciert 100 %', ru: '✓ Идеальный баланс 100%', zh: '✓ 完美均衡 100%', tr: '✓ Mükemmel dengeli %100', fa: '✓ کاملاً متعادل ۱۰۰٪' },
  needs_adjust: { ar: '⚠ يحتاج ضبط للوصول لـ 100%', en: '⚠ Adjust to reach 100%', fr: '⚠ Ajustez pour atteindre 100 %', es: '⚠ Ajuste para llegar al 100%', it: '⚠ Regola per arrivare al 100%', de: '⚠ Auf 100 % anpassen', ru: '⚠ Отрегулируйте до 100%', zh: '⚠ 需调整至 100%', tr: '⚠ %100’e ulaşmak için ayarlayın', fa: '⚠ برای رسیدن به ۱۰۰٪ تنظیم کنید' },
  fastest_lbl: { ar: 'مثال من طبقة القمة المدخلة:', en: 'Example from the entered top tier:', fr: 'Exemple de la catégorie de tête saisie :', es: 'Ejemplo de la categoría de salida ingresada:', it: 'Esempio dalla categoria di testa inserita:', de: 'Beispiel aus der eingegebenen Kopfnoten-Kategorie:', ru: 'Пример из введённой категории верхних нот:', zh: '输入前调类别中的示例：', tr: 'Girilen üst nota kategorisinden örnek:', fa: 'نمونه\u200cای از ردهٔ ابتداییِ واردشده:' },
  fastest_desc: { ar: 'تصنيف فئة فقط؛ لا تتوفر بيانات تطاير أو مدة مقاسة للمادة.', en: 'Tier label only; no ingredient-specific volatility or time data is provided.', fr: 'Catégorie uniquement ; aucune donnée de volatilité ou de durée mesurée propre à la matière.', es: 'Solo es una categoría; no hay datos medidos de volatilidad ni de tiempo para el ingrediente.', it: 'Solo una categoria; non sono forniti dati misurati di volatilità o durata specifici per l’ingrediente.', de: 'Nur eine Kategorienangabe; es liegen keine materialspezifischen Messdaten zu Flüchtigkeit oder Zeit vor.', ru: 'Только категория; измеренных данных о летучести или времени для ингредиента нет.', zh: '仅为类别标签；未提供该原料的挥发性或时间测量数据。', tr: 'Yalnızca kategori etiketi; malzemeye özgü ölçülmüş uçuculuk veya süre verisi yoktur.', fa: 'فقط برچسب رده است؛ دادهٔ اندازه\u200cگیری\u200cشده\u200cای دربارهٔ فرّاریت یا زمان این ماده ارائه نشده است.' },
  anchor_lbl: { ar: 'مثال من طبقة القاعدة المدخلة:', en: 'Example from the entered base tier:', fr: 'Exemple de la catégorie de fond saisie :', es: 'Ejemplo de la categoría de fondo ingresada:', it: 'Esempio dalla categoria di fondo inserita:', de: 'Beispiel aus der eingegebenen Basisnoten-Kategorie:', ru: 'Пример из введённой категории базовых нот:', zh: '输入后调类别中的示例：', tr: 'Girilen dip nota kategorisinden örnek:', fa: 'نمونه\u200cای از ردهٔ پایانیِ واردشده:' },
  anchor_desc: { ar: 'تصنيف فئة فقط؛ لا تتوفر بيانات تثبيت أو مدة ثبات مقاسة للمادة.', en: 'Tier label only; no ingredient-specific fixation or wear-time data is provided.', fr: 'Catégorie uniquement ; aucune donnée mesurée de fixation ou de tenue propre à la matière.', es: 'Solo es una categoría; no hay datos medidos de fijación o duración para el ingrediente.', it: 'Solo una categoria; non sono forniti dati misurati di fissaggio o durata specifici per l’ingrediente.', de: 'Nur eine Kategorienangabe; es liegen keine materialspezifischen Messdaten zu Fixierung oder Haltbarkeit vor.', ru: 'Только категория; измеренных данных о фиксации или стойкости ингредиента нет.', zh: '仅为类别标签；未提供该原料定香或持久度的测量数据。', tr: 'Yalnızca kategori etiketi; malzemeye özgü ölçülmüş sabitleme veya kalıcılık verisi yoktur.', fa: 'فقط برچسب رده است؛ دادهٔ اندازه\u200cگیری\u200cشده\u200cای دربارهٔ تثبیت یا ماندگاری این ماده ارائه نشده است.' },
  count_lbl: { ar: 'عدد مكونات الزيت:', en: 'Oil Ingredients Count:', fr: 'Nombre d’ingrédients :', es: 'Número de ingredientes:', it: 'Numero di ingredienti:', de: 'Anzahl der Zutaten:', ru: 'Количество ингредиентов:', zh: '香材数量：', tr: 'Malzeme sayısı:', fa: 'تعداد مواد:' },
  notes_word: { ar: 'نوتة', en: 'notes', fr: 'notes', es: 'notas', it: 'note', de: 'Noten', ru: 'нот', zh: '个香材', tr: 'nota', fa: 'نت' },
  top_word: { ar: 'قمة', en: 'top', fr: 'tête', es: 'salida', it: 'testa', de: 'Kopf', ru: 'верх', zh: '前调', tr: 'üst', fa: 'ابتدایی' },
  heart_word: { ar: 'قلب', en: 'heart', fr: 'cœur', es: 'corazón', it: 'cuore', de: 'Herz', ru: 'сердце', zh: '中调', tr: 'kalp', fa: 'میانی' },
  base_word: { ar: 'قاعدة', en: 'base', fr: 'fond', es: 'fondo', it: 'fondo', de: 'Basis', ru: 'база', zh: '后调', tr: 'dip', fa: 'پایه' },
  pyramid_diagram_lbl: { ar: 'الرسم التخطيطي للهرم العطري (Fragrance Pyramid)', en: 'Fragrance Olfactory Pyramid Architecture', fr: 'Architecture de la pyramide olfactive', es: 'Arquitectura de la pirámide olfativa', it: 'Architettura della piramide olfattiva', de: 'Duftpyramiden-Architektur', ru: 'Структура ольфакторной пирамиды', zh: '香调金字塔结构图', tr: 'Koku piramidi mimarisi', fa: 'ساختار هرم بویایی' },
  diagram_desc: { ar: 'مرتّب حسب الطبقة التي اختارها المستخدم؛ ليس قياساً للتطاير', en: 'Ordered by the user-assigned tier; not a volatility measurement', fr: 'Classé selon la catégorie choisie par l’utilisateur ; pas une mesure de volatilité', es: 'Ordenado por la categoría elegida; no mide la volatilidad', it: 'Ordinato secondo la categoria scelta; non misura la volatilità', de: 'Nach der gewählten Kategorie geordnet; keine Flüchtigkeitsmessung', ru: 'Упорядочено по выбранной категории; не измерение летучести', zh: '按用户指定类别排序；并非挥发性测量', tr: 'Kullanıcının seçtiği kategoriye göre sıralanır; uçuculuk ölçümü değildir', fa: 'بر اساس ردهٔ انتخابی کاربر مرتب شده؛ اندازه‌گیری فرّاریت نیست' },
  full_pyramid: { ar: 'كامل الهرم', en: 'Full Pyramid', fr: 'Pyramide complète', es: 'Pirámide completa', it: 'Piramide completa', de: 'Ganze Pyramide', ru: 'Вся пирамида', zh: '完整金字塔', tr: 'Tüm piramit', fa: 'کل هرم' },
  layers_lbl: { ar: 'المخطط الهندسي لطبقات الهرم (انقر للتصفية)', en: 'Geometric Pyramid Architecture (Click to filter)', fr: 'Architecture géométrique (cliquer pour filtrer)', es: 'Arquitectura geométrica (clic para filtrar)', it: 'Architettura geometrica (clic per filtrare)', de: 'Geometrische Architektur (zum Filtern klicken)', ru: 'Геометрия пирамиды (клик для фильтра)', zh: '金字塔层结构（点击筛选）', tr: 'Geometrik mimari (filtrelemek için tıkla)', fa: 'ساختار لایه‌های هرم (کلیک برای فیلتر)' },
  active_phase_tpl: { ar: 'نقطة عرض النموذج عند ({m}د): ', en: 'Illustrative model point at ({m}m): ', fr: 'Point indicatif du modèle à ({m} min) : ', es: 'Punto ilustrativo del modelo a los ({m} min): ', it: 'Punto illustrativo del modello a ({m} min): ', de: 'Illustrativer Modellpunkt bei ({m} Min.): ', ru: 'Иллюстративная точка модели на отметке ({m} мин): ', zh: '模型示意点：第 {m} 分钟：', tr: 'Modelin gösterim noktası ({m} dk): ', fa: 'نقطهٔ نمایشی مدل در ({m} دقیقه): ' },
  apex_lbl: { ar: 'قمة الهرم (Apex) 💨', en: 'Apex (Top Notes) 💨', fr: 'Apex (notes de tête) 💨', es: 'Ápice (notas de salida) 💨', it: 'Apice (note di testa) 💨', de: 'Spitze (Kopfnoten) 💨', ru: 'Вершина (верхние ноты) 💨', zh: '顶端（前调）💨', tr: 'Tepe (üst notalar) 💨', fa: 'قله (نت‌های ابتدایی) 💨' },
  core_lbl: { ar: 'قلب العطر (Heart) 🌸', en: 'Core Bouquet (Heart) 🌸', fr: 'Bouquet central (cœur) 🌸', es: 'Ramo central (corazón) 🌸', it: 'Bouquet centrale (cuore) 🌸', de: 'Herzbouquet 🌸', ru: 'Ядро букета (сердце) 🌸', zh: '核心花束（中调）🌸', tr: 'Çekirdek buket (kalp) 🌸', fa: 'دسته‌گل مرکزی (قلب) 🌸' },
  deep_lbl: { ar: 'قاعدة العطر (Base) ⚓', en: 'Deep Base (Foundation) ⚓', fr: 'Fond profond ⚓', es: 'Fondo profundo ⚓', it: 'Fondo profondo ⚓', de: 'Tiefe Basis ⚓', ru: 'Глубокая база ⚓', zh: '深邃基底（后调）⚓', tr: 'Derin dip ⚓', fa: 'پایه عمیق ⚓' },
  top_notes_lbl: { ar: 'قمة العطر (Top)', en: 'Top Notes (Apex)', fr: 'Notes de tête', es: 'Notas de salida', it: 'Note di testa', de: 'Kopfnoten', ru: 'Верхние ноты', zh: '前调', tr: 'Üst notalar', fa: 'نت‌های ابتدایی' },
  top_notes_desc: { ar: 'تصنيف القمة الذي أدخله المستخدم', en: 'User-assigned top tier', fr: 'Catégorie de tête saisie', es: 'Categoría de salida ingresada', it: 'Categoria di testa inserita', de: 'Eingegebene Kopfnoten-Kategorie', ru: 'Введённая категория верхних нот', zh: '用户指定的前调类别', tr: 'Girilen üst nota kategorisi', fa: 'ردهٔ آغازین واردشده' },
  heart_notes_lbl: { ar: 'قلب العطر (Heart)', en: 'Heart Notes (Bloom)', fr: 'Notes de cœur', es: 'Notas de corazón', it: 'Note di cuore', de: 'Herznoten', ru: 'Ноты сердца', zh: '中调', tr: 'Kalp notaları', fa: 'نت‌های میانی' },
  heart_notes_desc: { ar: 'تصنيف القلب الذي أدخله المستخدم', en: 'User-assigned heart tier', fr: 'Catégorie de cœur saisie', es: 'Categoría de corazón ingresada', it: 'Categoria di cuore inserita', de: 'Eingegebene Herznoten-Kategorie', ru: 'Введённая категория нот сердца', zh: '用户指定的中调类别', tr: 'Girilen kalp nota kategorisi', fa: 'ردهٔ میانی واردشده' },
  base_notes_lbl: { ar: 'قاعدة العطر (Base)', en: 'Base Notes (Anchorage)', fr: 'Notes de fond', es: 'Notas de fondo', it: 'Note di fondo', de: 'Basisnoten', ru: 'Базовые ноты', zh: '后调', tr: 'Dip notaları', fa: 'نت‌های پایه' },
  base_notes_desc: { ar: 'تصنيف القاعدة الذي أدخله المستخدم', en: 'User-assigned base tier', fr: 'Catégorie de fond saisie', es: 'Categoría de fondo ingresada', it: 'Categoria di fondo inserita', de: 'Eingegebene Basisnoten-Kategorie', ru: 'Введённая категория базовых нот', zh: '用户指定的后调类别', tr: 'Girilen dip nota kategorisi', fa: 'ردهٔ پایانی واردشده' },
  top_active_badge: { ar: 'عرض توضيحي لطبقة القمة', en: 'Illustrative top-tier view', fr: 'Vue indicative de la catégorie de tête', es: 'Vista ilustrativa de la categoría de salida', it: 'Vista illustrativa della categoria di testa', de: 'Illustrative Kopfnoten-Ansicht', ru: 'Иллюстративное отображение верхних нот', zh: '前调类别示意', tr: 'Üst nota kategorisinin gösterimi', fa: 'نمای نمایشی ردهٔ آغازین' },
  top_section_desc: { ar: 'تصنيف قمة مُدخل؛ لا تتوفر بيانات تطاير أو توقيت خاصة بالمادة', en: 'Entered top tier; ingredient-specific volatility and timing data are unavailable', fr: 'Catégorie de tête saisie ; aucune donnée de volatilité ou de durée propre à la matière', es: 'Categoría de salida ingresada; no hay datos de volatilidad ni tiempo del ingrediente', it: 'Categoria di testa inserita; mancano dati specifici su volatilità e tempi', de: 'Eingegebene Kopfnoten-Kategorie; keine materialspezifischen Flüchtigkeits- oder Zeitdaten', ru: 'Введённая категория верхних нот; данных о летучести и времени для материала нет', zh: '输入的前调类别；没有原料专属的挥发性或时间数据', tr: 'Girilen üst nota kategorisi; malzemeye özgü uçuculuk ve süre verisi yok', fa: 'ردهٔ آغازین واردشده؛ دادهٔ اختصاصیِ فرّاریت یا زمان در دسترس نیست' },
  heart_active_badge: { ar: 'عرض توضيحي لطبقة القلب', en: 'Illustrative heart-tier view', fr: 'Vue indicative de la catégorie de cœur', es: 'Vista ilustrativa de la categoría de corazón', it: 'Vista illustrativa della categoria di cuore', de: 'Illustrative Herznoten-Ansicht', ru: 'Иллюстративное отображение нот сердца', zh: '中调类别示意', tr: 'Kalp nota kategorisinin gösterimi', fa: 'نمای نمایشی ردهٔ میانی' },
  heart_section_desc: { ar: 'تصنيف قلب مُدخل؛ لا تتوفر بيانات تطاير أو توقيت خاصة بالمادة', en: 'Entered heart tier; ingredient-specific volatility and timing data are unavailable', fr: 'Catégorie de cœur saisie ; aucune donnée de volatilité ou de durée propre à la matière', es: 'Categoría de corazón ingresada; no hay datos de volatilidad ni tiempo del ingrediente', it: 'Categoria di cuore inserita; mancano dati specifici su volatilità e tempi', de: 'Eingegebene Herznoten-Kategorie; keine materialspezifischen Flüchtigkeits- oder Zeitdaten', ru: 'Введённая категория нот сердца; данных о летучести и времени для материала нет', zh: '输入的中调类别；没有原料专属的挥发性或时间数据', tr: 'Girilen kalp nota kategorisi; malzemeye özgü uçuculuk ve süre verisi yok', fa: 'ردهٔ میانی واردشده؛ دادهٔ اختصاصیِ فرّاریت یا زمان در دسترس نیست' },
  base_active_badge: { ar: 'عرض توضيحي لطبقة القاعدة', en: 'Illustrative base-tier view', fr: 'Vue indicative de la catégorie de fond', es: 'Vista ilustrativa de la categoría de fondo', it: 'Vista illustrativa della categoria di fondo', de: 'Illustrative Basisnoten-Ansicht', ru: 'Иллюстративное отображение базовых нот', zh: '后调类别示意', tr: 'Dip nota kategorisinin gösterimi', fa: 'نمای نمایشی ردهٔ پایانی' },
  base_section_desc: { ar: 'تصنيف قاعدة مُدخل؛ لا تتوفر بيانات ثبات خاصة بالمادة أو التركيبة', en: 'Entered base tier; ingredient- and formula-specific longevity data are unavailable', fr: 'Catégorie de fond saisie ; aucune donnée de tenue propre à la matière ou à la formule', es: 'Categoría de fondo ingresada; no hay datos de duración del ingrediente o fórmula', it: 'Categoria di fondo inserita; mancano dati di durata specifici per materiale e formula', de: 'Eingegebene Basisnoten-Kategorie; keine materialspezifischen Haltbarkeitsdaten', ru: 'Введённая категория базовых нот; данных о стойкости материала или формулы нет', zh: '输入的后调类别；没有原料或配方专属的持久度数据', tr: 'Girilen dip nota kategorisi; malzeme veya formüle özgü kalıcılık verisi yok', fa: 'ردهٔ پایانی واردشده؛ دادهٔ ماندگاری ویژهٔ ماده یا فرمول در دسترس نیست' },
  no_top: { ar: 'لم يتم إدراج نوتات قمة بعد.', en: 'No top notes added yet.', fr: 'Aucune note de tête ajoutée.', es: 'Aún no hay notas de salida.', it: 'Nessuna nota di testa aggiunta.', de: 'Noch keine Kopfnoten hinzugefügt.', ru: 'Верхние ноты ещё не добавлены.', zh: '尚未添加前调香材。', tr: 'Henüz üst nota eklenmedi.', fa: 'هنوز نت ابتدایی اضافه نشده است.' },
  no_heart: { ar: 'لم يتم إدراج نوتات قلب بعد.', en: 'No heart notes added yet.', fr: 'Aucune note de cœur ajoutée.', es: 'Aún no hay notas de corazón.', it: 'Nessuna nota di cuore aggiunta.', de: 'Noch keine Herznoten hinzugefügt.', ru: 'Ноты сердца ещё не добавлены.', zh: '尚未添加中调香材。', tr: 'Henüz kalp notası eklenmedi.', fa: 'هنوز نت میانی اضافه نشده است.' },
  no_base: { ar: 'لم يتم إدراج نوتات قاعدة بعد.', en: 'No base notes added yet.', fr: 'Aucune note de fond ajoutée.', es: 'Aún no hay notas de fondo.', it: 'Nessuna nota di fondo aggiunta.', de: 'Noch keine Basisnoten hinzugefügt.', ru: 'Базовые ноты ещё не добавлены.', zh: '尚未添加后调香材。', tr: 'Henüz dip notası eklenmedi.', fa: 'هنوز نت پایه اضافه نشده است.' },
  lifespan_tpl: { ar: 'تلميح تصنيفي توضيحي: {v}', en: 'Illustrative tier hint: {v}', fr: 'Repère indicatif par catégorie : {v}', es: 'Indicación ilustrativa por categoría: {v}', it: 'Indicazione illustrativa per categoria: {v}', de: 'Illustrativer Kategorienhinweis: {v}', ru: 'Иллюстративная подсказка категории: {v}', zh: '类别示意提示：{v}', tr: 'Kategoriye dayalı görsel ipucu: {v}', fa: 'راهنمای نمایشی دسته‌بندی: {v}' },
  tenacity_tpl: { ar: 'تلميح تصنيفي توضيحي: {v}', en: 'Illustrative tier hint: {v}', fr: 'Repère indicatif par catégorie : {v}', es: 'Indicación ilustrativa por categoría: {v}', it: 'Indicazione illustrativa per categoria: {v}', de: 'Illustrativer Kategorienhinweis: {v}', ru: 'Иллюстративная подсказка категории: {v}', zh: '类别示意提示：{v}', tr: 'Kategoriye dayalı görsel ipucu: {v}', fa: 'راهنمای نمایشی دسته‌بندی: {v}' },
  presence_tpl: { ar: 'مؤشر النموذج عند ({m}د):', en: 'Model index at ({m}m):', fr: 'Indice du modèle à ({m} min) :', es: 'Índice del modelo a los ({m} min):', it: 'Indice del modello a ({m} min):', de: 'Modellindex bei ({m} Min.):', ru: 'Индекс модели на отметке ({m} мин):', zh: '模型在第 {m} 分钟的指数：', tr: 'Model indeksi ({m} dk):', fa: 'شاخص مدل در ({m} دقیقه):' },
  active_tpl: { ar: 'مؤشر النشاط النسبي: {v}/100', en: 'Relative activity index: {v}/100', fr: 'Indice d’activité relatif : {v}/100', es: 'Índice de actividad relativo: {v}/100', it: 'Indice di attività relativo: {v}/100', de: 'Relativer Aktivitätsindex: {v}/100', ru: 'Относительный индекс активности: {v}/100', zh: '相对活跃指数：{v}/100', tr: 'Göreli etkinlik indeksi: {v}/100', fa: 'شاخص فعالیت نسبی: {v}/100' },
  evaporated_tpl: { ar: 'مؤشر النموذج المكمل: {v}/100', en: 'Complementary model index: {v}/100', fr: 'Indice complémentaire du modèle : {v}/100', es: 'Índice complementario del modelo: {v}/100', it: 'Indice complementare del modello: {v}/100', de: 'Ergänzender Modellindex: {v}/100', ru: 'Дополнительный индекс модели: {v}/100', zh: '模型补充指数：{v}/100', tr: 'Tamamlayıcı model indeksi: {v}/100', fa: 'شاخص مکمل مدل: {v}/100' },
  scenario_lbl: { ar: 'عرض توضيحي للطبقات العطرية', en: 'Illustrative note-tier display', fr: 'Affichage indicatif des catégories de notes', es: 'Vista ilustrativa de las categorías olfativas', it: 'Visualizzazione illustrativa delle categorie di note', de: 'Illustrative Darstellung der Duftkategorien', ru: 'Иллюстративное отображение категорий нот', zh: '香调类别示意展示', tr: 'Nota kategorilerinin gösterim amaçlı sunumu', fa: 'نمایش نمایشی رده‌های نت' },
  scenario_desc: { ar: 'عرض عام يعتمد على تصنيفات الطبقات المدخلة؛ لا يتنبأ بالسلوك الكيميائي أو الرائحة أو تفاعل الجلد.', en: 'Generic display based on entered tiers; it does not predict chemistry, scent, or skin interactions.', fr: 'Affichage générique fondé sur les catégories saisies ; il ne prédit ni la chimie, ni l’odeur, ni les interactions avec la peau.', es: 'Vista genérica basada en las categorías ingresadas; no predice química, aroma ni interacciones con la piel.', it: 'Visualizzazione generica basata sulle categorie inserite; non prevede chimica, odore o interazioni con la pelle.', de: 'Allgemeine Darstellung anhand der eingegebenen Kategorien; keine Vorhersage von Chemie, Duft oder Hautinteraktionen.', ru: 'Общее отображение по введённым категориям; не предсказывает химию, запах или взаимодействие с кожей.', zh: '基于输入类别的通用展示；不预测化学行为、气味或皮肤相互作用。', tr: 'Girilen kategorilere dayalı genel gösterimdir; kimyayı, kokuyu veya cilt etkileşimini tahmin etmez.', fa: 'نمایی کلی بر اساس رده‌های واردشده است؛ شیمی، بو یا واکنش پوست را پیش‌بینی نمی‌کند.' },
  mins_tpl: { ar: '{m} دقيقة', en: '{m} mins', fr: '{m} min', es: '{m} min', it: '{m} min', de: '{m} Min.', ru: '{m} мин', zh: '{m} 分钟', tr: '{m} dk', fa: '{m} دقیقه' },
  hours_mins_tpl: { ar: '{h} ساعة و {m} د', en: '{h}h {m}m', fr: '{h} h {m} min', es: '{h}h {m}m', it: '{h}h {m}m', de: '{h} Std. {m} Min.', ru: '{h} ч {m} мин', zh: '{h}小时{m}分', tr: '{h} sa {m} dk', fa: '{h} ساعت و {m} دقیقه' },
  timeline_lbl: { ar: 'المؤقت الزمني للمحاكاة:', en: 'Simulation Timeline:', fr: 'Chronologie de la simulation :', es: 'Línea de tiempo:', it: 'Sequenza temporale:', de: 'Simulationszeitleiste:', ru: 'Таймлайн симуляции:', zh: '模拟时间轴：', tr: 'Simülasyon zaman çizelgesi:', fa: 'خط زمانی شبیه‌سازی:' },
  pause: { ar: 'إيقاف', en: 'Pause', fr: 'Pause', es: 'Pausa', it: 'Pausa', de: 'Pause', ru: 'Пауза', zh: '暂停', tr: 'Duraklat', fa: 'توقف' },
  play: { ar: 'تشغيل', en: 'Play', fr: 'Lecture', es: 'Reproducir', it: 'Riproduci', de: 'Abspielen', ru: 'Играть', zh: '播放', tr: 'Oynat', fa: 'پخش' },
  reset_tooltip: { ar: 'إعادة للبداية', en: 'Reset to start', fr: 'Recommencer', es: 'Reiniciar', it: 'Riavvia', de: 'Zum Start zurücksetzen', ru: 'Сброс к началу', zh: '重置到起点', tr: 'Başa dön', fa: 'بازگشت به شروع' },
  spray_word: { ar: 'الرش', en: 'Spray', fr: 'Pulvérisation', es: 'Pulverización', it: 'Spray', de: 'Sprühen', ru: 'Распыление', zh: '喷洒', tr: 'Püskürtme', fa: 'اسپری' },
  elapsed_tpl: { ar: 'الوقت الفعلي: {t}', en: 'Elapsed: {t}', fr: 'Écoulé : {t}', es: 'Transcurrido: {t}', it: 'Trascorso: {t}', de: 'Vergangen: {t}', ru: 'Прошло: {t}', zh: '已进行：{t}', tr: 'Geçen: {t}', fa: 'زمان سپری‌شده: {t}' },
  phase_lbl: { ar: 'الفئة المعروضة: ', en: 'Displayed tier: ', fr: 'Catégorie affichée : ', es: 'Categoría mostrada: ', it: 'Categoria visualizzata: ', de: 'Angezeigte Kategorie: ', ru: 'Показанная категория: ', zh: '显示类别：', tr: 'Gösterilen kategori: ', fa: 'ردهٔ نمایشی: ' },
  phase_top: { ar: 'طبقة القمة', en: 'Top tier', fr: 'Catégorie de tête', es: 'Categoría de salida', it: 'Categoria di testa', de: 'Kopfnoten-Kategorie', ru: 'Категория верхних нот', zh: '前调类别', tr: 'Üst nota kategorisi', fa: 'ردهٔ آغازین' },
  phase_heart: { ar: 'طبقة القلب', en: 'Heart tier', fr: 'Catégorie de cœur', es: 'Categoría de corazón', it: 'Categoria di cuore', de: 'Herznoten-Kategorie', ru: 'Категория нот сердца', zh: '中调类别', tr: 'Kalp nota kategorisi', fa: 'ردهٔ میانی' },
  phase_heart_base: { ar: 'طبقتا القلب والقاعدة', en: 'Heart and base tiers', fr: 'Catégories de cœur et de fond', es: 'Categorías de corazón y fondo', it: 'Categorie di cuore e fondo', de: 'Herz- und Basisnoten-Kategorien', ru: 'Категории нот сердца и базы', zh: '中调与后调类别', tr: 'Kalp ve dip nota kategorileri', fa: 'رده‌های میانی و پایانی' },
  phase_base: { ar: 'طبقة القاعدة', en: 'Base tier', fr: 'Catégorie de fond', es: 'Categoría de fondo', it: 'Categoria di fondo', de: 'Basisnoten-Kategorie', ru: 'Категория базовых нот', zh: '后调类别', tr: 'Dip nota kategorisi', fa: 'ردهٔ پایانی' },
  projection_metric_lbl: { ar: 'مؤشر عرض نسبي عام للانتشار؛ توضيحي وغير مقاس:', en: 'Generic relative projection display index; illustrative, not measured:', fr: 'Indice visuel relatif générique de projection ; indicatif et non mesuré :', es: 'Índice visual relativo genérico de proyección; ilustrativo, no medido:', it: 'Indice visivo relativo generico di proiezione; illustrativo, non misurato:', de: 'Allgemeiner relativer Projektionsindex; illustrativ, nicht gemessen:', ru: 'Общий относительный визуальный индекс шлейфа; иллюстративный, не измерен:', zh: '通用相对扩散视觉指数；仅为示意，非实测：', tr: 'Genel göreli yayılım görsel indeksi; gösterim amaçlıdır, ölçülmemiştir:', fa: 'شاخص بصری نسبیِ عمومی برای انتشار؛ نمایشی و اندازه\u200cگیری\u200cنشده:' },
  model_disclaimer: { ar: 'هذا عرض توضيحي بافتراضات عامة غير معايرة؛ لا يتنبأ بأداء مادي ولا يمثل قياسات مخبرية.', en: 'Illustrative display based on generic, uncalibrated assumptions; it is not a physical-performance prediction or laboratory measurement.', fr: 'Affichage indicatif fondé sur des hypothèses génériques non calibrées ; il ne prédit pas une performance physique et ne constitue pas une mesure de laboratoire.', es: 'Vista ilustrativa basada en supuestos genéricos no calibrados; no predice el rendimiento físico ni constituye una medición de laboratorio.', it: 'Visualizzazione indicativa basata su ipotesi generiche non calibrate; non prevede prestazioni fisiche né costituisce una misurazione di laboratorio.', de: 'Illustrative Darstellung auf Basis allgemeiner, nicht kalibrierter Annahmen; keine Vorhersage physischer Leistung und keine Labormessung.', ru: 'Иллюстративное отображение на основе общих некалиброванных допущений; не прогноз физического действия и не лабораторное измерение.', zh: '基于通用未校准假设的示意展示；不预测实际物理表现，也不是实验室测量。', tr: 'Genel ve kalibre edilmemiş varsayımlara dayalı gösterimdir; fiziksel performans tahmini veya laboratuvar ölçümü değildir.', fa: 'نمایشی بر پایهٔ فرض\u200cهای عمومی و کالیبره\u200cنشده است؛ پیش\u200cبینی عملکرد فیزیکی یا اندازه\u200cگیری آزمایشگاهی نیست.' },
  skin_tpl: { ar: 'مؤشر عرض سطحي توضيحي: {v}/100 (غير مقاس)', en: 'Illustrative surface index: {v}/100 (not measured)', fr: 'Indice de surface indicatif : {v}/100 (non mesuré)', es: 'Índice superficial ilustrativo: {v}/100 (no medido)', it: 'Indice superficiale illustrativo: {v}/100 (non misurato)', de: 'Illustrativer Oberflächenindex: {v}/100 (nicht gemessen)', ru: 'Иллюстративный индекс поверхности: {v}/100 (не измерен)', zh: '表面示意指数：{v}/100（非实测）', tr: 'Gösterim amaçlı yüzey indeksi: {v}/100 (ölçülmemiştir)', fa: 'شاخص نمایشی سطح: {v}/100 (اندازه‌گیری‌نشده)' },
  radar_lbl: { ar: 'تصور بصري نسبي للانتشار — ليس نصف قطر مقاساً', en: 'Relative projection visualization — not a measured radius', fr: 'Visualisation relative de la projection — aucun rayon mesuré', es: 'Visualización relativa de proyección — no es un radio medido', it: 'Visualizzazione relativa della proiezione — non è un raggio misurato', de: 'Relative Projektionsdarstellung — kein gemessener Radius', ru: 'Относительная визуализация шлейфа — радиус не измерен', zh: '相对扩散示意图 — 非实测半径', tr: 'Göreli yayılım görselleştirmesi — ölçülmüş yarıçap değildir', fa: 'نمایش نسبی انتشار — شعاع اندازه‌گیری‌شده نیست' },
  radius_3: { ar: 'مستوى عرض نسبي أعلى', en: 'Higher relative display level', fr: 'Niveau visuel relatif élevé', es: 'Nivel visual relativo alto', it: 'Livello visivo relativo alto', de: 'Hoher relativer Anzeigewert', ru: 'Высокий относительный уровень отображения', zh: '较高的相对显示级别', tr: 'Daha yüksek göreli gösterim düzeyi', fa: 'سطح نمایشی نسبی بالاتر' },
  radius_2: { ar: 'مستوى عرض نسبي متوسط', en: 'Moderate relative display level', fr: 'Niveau visuel relatif modéré', es: 'Nivel visual relativo moderado', it: 'Livello visivo relativo moderato', de: 'Mittlerer relativer Anzeigewert', ru: 'Умеренный относительный уровень отображения', zh: '中等相对显示级别', tr: 'Orta göreli gösterim düzeyi', fa: 'سطح نمایشی نسبی متوسط' },
  radius_12: { ar: 'مستوى عرض نسبي أقل', en: 'Lower relative display level', fr: 'Niveau visuel relatif plus faible', es: 'Nivel visual relativo más bajo', it: 'Livello visivo relativo inferiore', de: 'Niedrigerer relativer Anzeigewert', ru: 'Более низкий относительный уровень отображения', zh: '较低的相对显示级别', tr: 'Daha düşük göreli gösterim düzeyi', fa: 'سطح نمایشی نسبی پایین‌تر' },
  radius_05: { ar: 'مستوى عرض نسبي منخفض', en: 'Low relative display level', fr: 'Niveau visuel relatif faible', es: 'Nivel visual relativo bajo', it: 'Livello visivo relativo basso', de: 'Niedriger relativer Anzeigewert', ru: 'Низкий относительный уровень отображения', zh: '较低相对显示级别', tr: 'Düşük göreli gösterim düzeyi', fa: 'سطح نمایشی نسبی پایین' },
  skin_close: { ar: 'مستوى عرض نسبي منخفض جداً', en: 'Very low relative display level', fr: 'Niveau visuel relatif très faible', es: 'Nivel visual relativo muy bajo', it: 'Livello visivo relativo molto basso', de: 'Sehr niedriger relativer Anzeigewert', ru: 'Очень низкий относительный уровень отображения', zh: '很低的相对显示级别', tr: 'Çok düşük göreli gösterim düzeyi', fa: 'سطح نمایشی نسبی بسیار پایین' },
  burst: { ar: 'مؤشر بصري أعلى', en: 'Higher visual index', fr: 'Indice visuel plus élevé', es: 'Índice visual más alto', it: 'Indice visivo più alto', de: 'Höherer visueller Index', ru: 'Более высокий визуальный индекс', zh: '较高视觉指数', tr: 'Daha yüksek görsel indeks', fa: 'شاخص بصری بالاتر' },
  wide: { ar: 'مؤشر بصري متوسط', en: 'Moderate visual index', fr: 'Indice visuel modéré', es: 'Índice visual moderado', it: 'Indice visivo moderato', de: 'Mittlerer visueller Index', ru: 'Умеренный визуальный индекс', zh: '中等视觉指数', tr: 'Orta görsel indeks', fa: 'شاخص بصری متوسط' },
  intimate: { ar: 'مؤشر بصري أقل', en: 'Lower visual index', fr: 'Indice visuel plus faible', es: 'Índice visual más bajo', it: 'Indice visivo inferiore', de: 'Niedrigerer visueller Index', ru: 'Более низкий визуальный индекс', zh: '较低视觉指数', tr: 'Daha düşük görsel indeks', fa: 'شاخص بصری پایین‌تر' },
  skin: { ar: 'مؤشر بصري منخفض جداً', en: 'Very low visual index', fr: 'Indice visuel très faible', es: 'Índice visual muy bajo', it: 'Indice visivo molto basso', de: 'Sehr niedriger visueller Index', ru: 'Очень низкий визуальный индекс', zh: '很低视觉指数', tr: 'Çok düşük görsel indeks', fa: 'شاخص بصری بسیار پایین' },
  chemistry_lbl: { ar: 'ما الذي يعرضه النموذج (ليس قياساً كيميائياً)', en: 'What the model displays (not a chemical measurement)', fr: 'Ce que montre le modèle (pas une mesure chimique)', es: 'Lo que muestra el modelo (no es una medición química)', it: 'Cosa mostra il modello (non è una misura chimica)', de: 'Was das Modell darstellt (keine chemische Messung)', ru: 'Что показывает модель (не химическое измерение)', zh: '模型展示内容（非化学测量）', tr: 'Modelin gösterimi (kimyasal ölçüm değildir)', fa: 'آنچه مدل نمایش می‌دهد (اندازه‌گیری شیمیایی نیست)' },
  perception_lbl: { ar: 'الانطباع الشمي الفعلي يتطلب اختباراً واقعياً:', en: 'Actual olfactory perception requires real-world testing:', fr: 'La perception olfactive réelle nécessite un test en conditions réelles :', es: 'La percepción olfativa real requiere pruebas reales:', it: 'La percezione olfattiva reale richiede prove pratiche:', de: 'Der tatsächliche Geruchseindruck muss real getestet werden:', ru: 'Реальное восприятие запаха требует проверки на практике:', zh: '实际嗅觉感受需要真实测试：', tr: 'Gerçek koku algısı gerçek test gerektirir:', fa: 'ادراک بویایی واقعی به آزمون عملی نیاز دارد:' },
  advice_lbl: { ar: 'ملاحظة للاختبار العملي:', en: 'Practical testing note:', fr: 'Conseil de test pratique :', es: 'Nota para pruebas prácticas:', it: 'Nota per la prova pratica:', de: 'Hinweis zum Praxistest:', ru: 'Рекомендация по практической проверке:', zh: '实际测试提示：', tr: 'Pratik test notu:', fa: 'یادداشت برای آزمون عملی:' },
} satisfies Record<string, LText>;

interface FragrancePyramidGraphicProps {
  pyramidNotes: PyramidNote[];
  setPyramidNotes: React.Dispatch<React.SetStateAction<PyramidNote[]>>;
  result: CalculationResult;
  bottleVolumeMl?: number;
  concentrationPercent?: number;
  currentLang?: SupportedLanguage;
}

export const FragrancePyramidGraphic: React.FC<FragrancePyramidGraphicProps> = ({
  pyramidNotes,
  setPyramidNotes,
  result,
  bottleVolumeMl = 100,
  concentrationPercent = 20,
  currentLang: propLang,
}) => {
  const { currentLang: ctxLang, t } = useLanguage();
  const effectiveLang = propLang || ctxLang || 'ar';
  const isRTL = effectiveLang === 'ar' || effectiveLang === 'fa';
  const L = makeT(effectiveLang, S);

  // Enriched and volatility-sorted notes
  const enrichedNotes = pyramidNotes.map((note) => enrichPyramidNote(note, effectiveLang));
  const sortedNotes = sortNotesByTierOrder(enrichedNotes);

  const topNotes = sortedNotes.filter((n) => n.category === 'top');
  const heartNotes = sortedNotes.filter((n) => n.category === 'heart');
  const baseNotes = sortedNotes.filter((n) => n.category === 'base');

  const topPct = topNotes.reduce((acc, n) => acc + (n.percentageOfOil || 0), 0);
  const heartPct = heartNotes.reduce((acc, n) => acc + (n.percentageOfOil || 0), 0);
  const basePct = baseNotes.reduce((acc, n) => acc + (n.percentageOfOil || 0), 0);
  const totalPct = topPct + heartPct + basePct;
  const isBalanced100 = Math.abs(totalPct - 100) < 0.1;

  // Selected tier for inspection
  const [selectedTier, setSelectedTier] = useState<'all' | 'top' | 'heart' | 'base'>('all');

  // Simulation state: minutes elapsed (0 to 720)
  const [currentMinutes, setCurrentMinutes] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [sprayAnimationActive, setSprayAnimationActive] = useState<boolean>(false);
  const [copiedScenario, setCopiedScenario] = useState<boolean>(false);
  const [showSpraySimulator, setShowSpraySimulator] = useState<boolean>(true);

  // Scenario generation
  const scenario = generateCustomSprayScenario(pyramidNotes, bottleVolumeMl, concentrationPercent);
  const { stages } = scenario;

  // Determine active stage based on currentMinutes
  const activeStage = stages.reduce((prev, curr) => {
    return currentMinutes >= curr.timeMinutes ? curr : prev;
  }, stages[0]);

  // Animation timer
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentMinutes((prev) => {
          if (prev >= 720) {
            setIsPlaying(false);
            return 720;
          }
          const increment = playbackSpeed === 1 ? 5 : playbackSpeed === 2 ? 15 : 45;
          return Math.min(720, prev + increment);
        });
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, playbackSpeed]);

  const handleTriggerSpray = () => {
    setShowSpraySimulator(true);
    setSprayAnimationActive(true);
    setCurrentMinutes(0);
    setIsPlaying(true);
    setTimeout(() => {
      setSprayAnimationActive(false);
    }, 1800);
    setTimeout(() => {
      const simEl = document.getElementById('perfume-spray-simulator-section');
      if (simEl) {
        simEl.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  const handleResetSimulation = () => {
    setIsPlaying(false);
    setCurrentMinutes(0);
  };

  const handleUpdateNotePct = (id: string, pct: number) => {
    setPyramidNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, percentageOfOil: Math.max(0, pct) } : n))
    );
  };

  const handleCopyScenario = () => {
    const text = fmt(L('clip_tpl'), {
      vol: bottleVolumeMl,
      conc: concentrationPercent,
      story: pickArEn(effectiveLang, scenario.summaryStory, scenario.summaryStoryEn || scenario.summaryStory),
      time: pickArEn(effectiveLang, activeStage.timeLabelAr, activeStage.timeLabelEn || activeStage.timeLabelAr),
      rating: pickArEn(effectiveLang, activeStage.projectionDisplayLabel, activeStage.projectionDisplayLabelEn || activeStage.projectionDisplayLabel),
      projection: activeStage.projectionDisplayIndexPct,
      happens: pickArEn(effectiveLang, activeStage.whatHappensTextAr, activeStage.whatHappensTextEn || activeStage.whatHappensTextAr),
      perception: pickArEn(effectiveLang, activeStage.olfactoryPerceptionTextAr, activeStage.olfactoryPerceptionTextEn || activeStage.olfactoryPerceptionTextAr),
      advice: pickArEn(effectiveLang, activeStage.adviceForWearerAr, activeStage.adviceForWearerEn || activeStage.adviceForWearerAr),
      top: topPct,
      heart: heartPct,
      base: basePct,
      top_notes: topNotes.map((n) => `${pickArEn(effectiveLang, n.nameAr, n.nameEn || n.nameAr)} ${n.percentageOfOil}%`).join(', '),
      heart_notes: heartNotes.map((n) => `${pickArEn(effectiveLang, n.nameAr, n.nameEn || n.nameAr)} ${n.percentageOfOil}%`).join(', '),
      base_notes: baseNotes.map((n) => `${pickArEn(effectiveLang, n.nameAr, n.nameEn || n.nameAr)} ${n.percentageOfOil}%`).join(', '),
    });

    navigator.clipboard.writeText(text);
    setCopiedScenario(true);
    setTimeout(() => setCopiedScenario(false), 2500);
  };

  const getNoteWeightGrams = (pct: number) => {
    return (result.oilWeightGrams * pct) / 100;
  };

  const getNoteVolumeMl = (pct: number) => {
    return (result.oilVolumeMl * pct) / 100;
  };

  // Relative tier-display color badge
  const getTierDisplayBadge = (rank: number) => {
    if (rank <= 2) {
      return {
        bg: 'bg-amber-100 text-amber-900 border-amber-300',
        text: L('badge_1'),
        highlight: 'text-amber-600',
      };
    } else if (rank <= 4) {
      return {
        bg: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        text: L('badge_2'),
        highlight: 'text-emerald-600',
      };
    } else if (rank <= 6) {
      return {
        bg: 'bg-sky-100 text-sky-900 border-sky-300',
        text: L('badge_3'),
        highlight: 'text-sky-600',
      };
    } else if (rank <= 8) {
      return {
        bg: 'bg-indigo-100 text-indigo-900 border-indigo-300',
        text: L('badge_4'),
        highlight: 'text-indigo-600',
      };
    } else {
      return {
        bg: 'bg-stone-900 text-amber-300 border-stone-700',
        text: L('badge_5'),
        highlight: 'text-amber-400',
      };
    }
  };

  // Active layer illumination during simulation
  const isTopActive = currentMinutes < 45;
  const isHeartActive = currentMinutes >= 15 && currentMinutes < 300;
  const isBaseActive = currentMinutes >= 120;

  return (
    <div className="space-y-8">
      {/* Visual Pyramid Top Banner & Interactive Controls */}
      <div className="bg-gradient-to-r from-stone-950 via-stone-900 to-amber-950 text-white p-6 sm:p-8 rounded-3xl border border-amber-500/30 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-orange-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Spray Particle Mist Effect */}
        {sprayAnimationActive && (
          <div className="absolute inset-0 bg-stone-950/85 backdrop-blur-sm flex items-center justify-center z-30 animate-in fade-in zoom-in-95 duration-200 pointer-events-none">
            <div className="text-center space-y-3 p-6 max-w-md">
              <div className="flex items-center justify-center gap-2 text-4xl animate-bounce">
                <span>💨</span>
                <span className="animate-spin text-amber-300">✨</span>
                <span>💧</span>
              </div>
              <div className="text-amber-300 font-extrabold text-xl font-serif-luxury tracking-wide drop-shadow-md">
                {L('atomized')}
              </div>
              <p className="text-xs text-stone-200 leading-relaxed font-sans">
                {fmt(L('atomized_desc_tpl'), { n: pickArEn(effectiveLang, scenario.topTierExampleName, scenario.topTierExampleNameEn || scenario.topTierExampleName) })}
              </p>
              <div className="flex justify-center gap-1.5 pt-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-300 animate-pulse" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-200" />
              </div>
            </div>
          </div>
        )}

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {L('badge_top')}
              </span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold font-serif-luxury tracking-wide text-white">
              {t('pyramid_title', 'الهرم العطري وسيناريو ما بعد الرش')}
            </h3>
            <p className="text-stone-300 text-xs sm:text-sm leading-relaxed">
              {fmt(L('page_desc_tpl'), { w: formatNum(result.oilWeightGrams) })}
            </p>
          </div>

          {/* Quick Spray Simulation CTA */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <button
              type="button"
              onClick={handleTriggerSpray}
              className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-sm shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer group"
            >
              <Wind className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span>{L('simulate_cta')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyScenario}
              className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-stone-200 text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer"
              title={L('copy_scenario_tooltip')}
            >
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {copiedScenario
                  ? L('copied_ok')
                  : L('share_scenario')}
              </span>
            </button>
          </div>
        </div>

        {/* Live Metrics Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 mt-6 border-t border-white/10 text-xs">
          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-stone-400 block text-[11px]">{L('total_ratio')}</span>
            <span
              className={`font-mono-numbers text-base font-bold ${
                isBalanced100 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {formatNum(totalPct, 1)}%
            </span>
            <span className="text-[10px] text-stone-400 block mt-0.5">
              {isBalanced100
                ? L('balanced')
                : L('needs_adjust')}
            </span>
          </div>

          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-stone-400 block text-[11px]">{L('fastest_lbl')}</span>
            <span className="text-amber-300 font-semibold truncate block">
              {pickArEn(effectiveLang, scenario.topTierExampleName, scenario.topTierExampleNameEn || scenario.topTierExampleName)}
            </span>
            <span className="text-[10px] text-stone-400 block mt-0.5">
              {L('fastest_desc')}
            </span>
          </div>

          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-stone-400 block text-[11px]">{L('anchor_lbl')}</span>
            <span className="text-amber-300 font-semibold truncate block">
              {pickArEn(effectiveLang, scenario.baseTierExampleName, scenario.baseTierExampleNameEn || scenario.baseTierExampleName)}
            </span>
            <span className="text-[10px] text-stone-400 block mt-0.5">
              {L('anchor_desc')}
            </span>
          </div>

          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-stone-400 block text-[11px]">{L('count_lbl')}</span>
            <span className="text-white font-mono-numbers text-base font-bold">
              {pyramidNotes.length} {L('notes_word')}
            </span>
            <span className="text-[10px] text-stone-400 block mt-0.5">
              {topNotes.length} {L('top_word')} · {heartNotes.length} {L('heart_word')} · {baseNotes.length} {L('base_word')}
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ILLUSTRATIVE SPRAY ANIMATION & RELATIVE MODEL-INDEX VIEW                       */}
      {/* ========================================================================= */}
      <div id="perfume-spray-simulator-section" className="scroll-mt-6 space-y-3">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
            <span>{L('simulator_tagline')}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowSpraySimulator(!showSpraySimulator)}
            className="text-xs font-semibold text-amber-700 hover:text-amber-900 cursor-pointer flex items-center gap-1 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-300/40 transition-colors"
          >
            <span>{showSpraySimulator ? L('simulator_close') : L('simulator_open')}</span>
            {showSpraySimulator ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showSpraySimulator && (
          <div className="animate-in fade-in duration-300">
            <PerfumeSpraySimulator
              pyramidNotes={pyramidNotes}
              bottleVolumeMl={bottleVolumeMl}
              concentrationPercent={concentrationPercent}
              result={result}
              currentLang={effectiveLang}
            />
          </div>
        )}
      </div>

      {/* Main Grid: Visual Graphic Pyramid (Left) + Interactive Scenario Simulation (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* ========================================================= */}
        {/* LEFT COLUMN: THE GRAPHIC PYRAMID WITH EMBEDDED INGREDIENTS */}
        {/* ========================================================= */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 sm:p-7 space-y-6">
            
            {/* Pyramid Section Header & Tier Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <Layers className="w-4 h-4 text-amber-600" />
                  <span>{L('pyramid_diagram_lbl')}</span>
                </span>
                <span className="text-[11px] text-stone-500 block">
                  {L('diagram_desc')}
                </span>
              </div>

              {/* Tier Filter Tabs */}
              <div className="inline-flex p-1 bg-stone-100 rounded-xl text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setSelectedTier('all')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    selectedTier === 'all'
                      ? 'bg-white text-stone-900 shadow-xs font-bold'
                      : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {L('full_pyramid')}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTier('top')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    selectedTier === 'top'
                      ? 'bg-amber-500 text-stone-950 shadow-xs font-bold'
                      : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {L('top_word')} ({formatNum(topPct, 1)}%)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTier('heart')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    selectedTier === 'heart'
                      ? 'bg-stone-800 text-white shadow-xs font-bold'
                      : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {L('heart_word')} ({formatNum(heartPct, 1)}%)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTier('base')}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    selectedTier === 'base'
                      ? 'bg-amber-950 text-amber-300 shadow-xs font-bold'
                      : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {L('base_word')} ({formatNum(basePct, 1)}%)
                </button>
              </div>
            </div>

            {/* THE VISUAL GRAPHIC PYRAMID STRUCTURE */}
            <div className="space-y-5">

              {/* 3D Geometric Isometric Pyramid Diagram */}
              <div className="bg-gradient-to-b from-stone-900 via-stone-950 to-stone-900 p-4 sm:p-5 rounded-2xl border border-amber-500/25 shadow-lg relative overflow-hidden text-center">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300 pb-3 mb-2 border-b border-stone-800">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{L('layers_lbl')}</span>
                  </span>
                  <span className="text-[11px] text-stone-400 font-mono-numbers">
                    {fmt(L('active_phase_tpl'), { m: currentMinutes })}
                    <span className="text-amber-400 font-bold">
                      {isTopActive
                        ? L('apex_lbl')
                        : isHeartActive
                        ? L('core_lbl')
                        : L('deep_lbl')}
                    </span>
                  </span>
                </div>

                <div className="relative max-w-[340px] mx-auto py-2">
                  <svg viewBox="0 0 320 230" className="w-full h-auto drop-shadow-2xl select-none">
                    <defs>
                      <linearGradient id="apexGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fbbf24" />
                        <stop offset="100%" stopColor="#d97706" />
                      </linearGradient>
                      <linearGradient id="heartGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f472b6" />
                        <stop offset="100%" stopColor="#be185d" />
                      </linearGradient>
                      <linearGradient id="baseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#d97706" />
                        <stop offset="100%" stopColor="#78350f" />
                      </linearGradient>
                      <filter id="glowGold" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur stdDeviation="5" result="blur" />
                        <feComposite in="SourceGraphic" in2="blur" operator="over" />
                      </filter>
                    </defs>

                    {/* TIER 1: APEX TRIANGLE (Top) */}
                    <polygon
                      points="160,15 215,80 105,80"
                      fill="url(#apexGrad)"
                      stroke="#fde68a"
                      strokeWidth={isTopActive ? '3.5' : '1'}
                      filter={isTopActive ? 'url(#glowGold)' : undefined}
                      className="cursor-pointer transition-all hover:opacity-90"
                      onClick={() => setSelectedTier('top')}
                    />
                    <text x="160" y="52" textAnchor="middle" fill="#1c1917" fontSize="11" fontWeight="800">
                      {L('top_notes_lbl')}
                    </text>
                    <text x="160" y="68" textAnchor="middle" fill="#451a03" fontSize="10" fontWeight="700">
                      {formatNum(topPct, 1)}% · {L('top_notes_desc')}
                    </text>

                    {/* TIER 2: HEART TRAPEZOID */}
                    <polygon
                      points="102,86 218,86 260,150 60,150"
                      fill="url(#heartGrad)"
                      stroke="#fbcfe8"
                      strokeWidth={isHeartActive ? '3.5' : '1'}
                      filter={isHeartActive ? 'url(#glowGold)' : undefined}
                      className="cursor-pointer transition-all hover:opacity-90"
                      onClick={() => setSelectedTier('heart')}
                    />
                    <text x="160" y="115" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">
                      {L('heart_notes_lbl')}
                    </text>
                    <text x="160" y="132" textAnchor="middle" fill="#fdf2f8" fontSize="11" fontWeight="700">
                      {formatNum(heartPct, 1)}% · {L('heart_notes_desc')}
                    </text>

                    {/* TIER 3: BASE TRAPEZOID */}
                    <polygon
                      points="58,156 262,156 308,220 12,220"
                      fill="url(#baseGrad)"
                      stroke="#fed7aa"
                      strokeWidth={isBaseActive ? '3.5' : '1'}
                      filter={isBaseActive ? 'url(#glowGold)' : undefined}
                      className="cursor-pointer transition-all hover:opacity-90"
                      onClick={() => setSelectedTier('base')}
                    />
                    <text x="160" y="185" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="800">
                      {L('base_notes_lbl')}
                    </text>
                    <text x="160" y="203" textAnchor="middle" fill="#fef3c7" fontSize="11" fontWeight="700">
                      {formatNum(basePct, 1)}% · {L('base_notes_desc')}
                    </text>
                  </svg>
                </div>
              </div>

              {/* TIER 1 LIST: TOP NOTES */}
              {(selectedTier === 'all' || selectedTier === 'top') && (
                <div
                  className={`p-5 rounded-2xl border transition-all space-y-4 ${
                    isTopActive
                      ? 'bg-amber-500/10 border-amber-400 shadow-md ring-2 ring-amber-400/20'
                      : 'bg-stone-50/80 border-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-500 text-stone-950 font-extrabold text-sm flex items-center justify-center shadow-xs">
                        1
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-sm text-stone-900">
                            {t('pyramid_top_title', 'النوتات الافتتاحية (العليا - Top Notes)')}
                          </h4>
                          {isTopActive && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold animate-pulse">
                              {L('top_active_badge')}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-stone-600">
                          {L('top_section_desc')}
                        </span>
                      </div>
                    </div>

                    <div className="text-left font-mono-numbers">
                      <div className="text-base font-extrabold text-amber-900">
                        {formatNum(topPct, 1)}%
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {formatNum(getNoteWeightGrams(topPct))} g · {formatNum(getNoteVolumeMl(topPct))} ml
                      </div>
                    </div>
                  </div>

                  {/* Notes embedded inside Top Tier */}
                  {topNotes.length === 0 ? (
                    <div className="text-center py-4 text-stone-400 text-xs italic">
                      {L('no_top')}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {topNotes.map((note, idx) => {
                        const badge = getTierDisplayBadge(note.tierDisplayRank || 2);
                        const weight = getNoteWeightGrams(note.percentageOfOil);
                        const volume = getNoteVolumeMl(note.percentageOfOil);
                        const displayName = pickArEn(effectiveLang, note.nameAr, note.nameEn || note.nameAr);

                        return (
                          <div
                            key={note.id}
                            className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs hover:border-amber-400 transition-all space-y-2 group"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  #{idx + 1}
                                </span>
                                <div className="truncate">
                                  <div className="text-xs font-bold text-stone-900 group-hover:text-amber-800 transition-colors">
                                    {displayName}
                                    {note.nameEn && isRTL && (
                                      <span className="text-[10px] text-stone-400 font-normal mr-1.5 font-sans">
                                        ({note.nameEn})
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] text-stone-500 font-medium">
                                      {note.scentFamily}
                                    </span>
                                    <span className="text-[9px] text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                      {note.labQualityDataStatus}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <div className="text-left font-mono-numbers">
                                  <div className="text-xs font-extrabold text-amber-900">
                                    {formatNum(weight)} g
                                  </div>
                                  <div className="text-[10px] text-stone-400">
                                    {formatNum(volume)} ml
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 bg-stone-50 px-2 py-1 rounded-lg border border-stone-200">
                                  <LocalizedNumberInput
                                    lang={effectiveLang}
                                    min={0}
                                    max={100}
                                    value={note.percentageOfOil}
                                    onValue={(n) => handleUpdateNotePct(note.id, n || 0)}
                                    className="w-11 text-center font-mono-numbers text-xs font-bold text-stone-900 bg-transparent focus:outline-none"
                                  />
                                  <span className="text-[10px] font-bold text-stone-600">%</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-stone-100 text-stone-500">
                              <span className="flex items-center gap-1">
                                <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${badge.bg}`}>
                                  {badge.text}
                                </span>
                                <span>{fmt(L('lifespan_tpl'), { v: note.tierTimeHint })}</span>
                              </span>
                              <span className="text-stone-400">
                                {note.relativeProjectionHint}
                              </span>
                            </div>

                            {/* Dynamic Note Activity */}
                            {(() => {
                              const activity = getNoteActivityAtMinute(note.tierDisplayRank || 2, currentMinutes);
                              return (
                                <div className="p-2 rounded-lg bg-stone-50 border border-stone-100 text-[10px] space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-stone-700 flex items-center gap-1">
                                      <Activity className="w-3 h-3 text-amber-600" />
                                      <span>{fmt(L('presence_tpl'), { m: currentMinutes })}</span>
                                    </span>
                                    <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${activity.statusBadgeClass}`}>
                                      {pickArEn(effectiveLang, activity.statusTextAr, activity.statusTextEn)}
                                    </span>
                                  </div>
                                  <div className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                                    <div
                                      className="bg-amber-500 h-full rounded-full transition-all duration-300"
                                      style={{ width: `${activity.relativeActivityIndexPct}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-between text-stone-400 text-[9px] font-mono-numbers">
                                    <span>{fmt(L('active_tpl'), { v: activity.relativeActivityIndexPct })}</span>
                                    <span>{fmt(L('evaporated_tpl'), { v: activity.complementaryIndexPct })}</span>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TIER 2 LIST: HEART NOTES */}
              {(selectedTier === 'all' || selectedTier === 'heart') && (
                <div
                  className={`p-5 rounded-2xl border transition-all space-y-4 ${
                    isHeartActive
                      ? 'bg-rose-500/10 border-rose-400 shadow-md ring-2 ring-rose-400/20'
                      : 'bg-stone-50/80 border-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-stone-800 text-white font-extrabold text-sm flex items-center justify-center shadow-xs">
                        2
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-sm text-stone-900">
                            {t('pyramid_heart_title', 'نوتات القلب (الوسطى - Heart Notes)')}
                          </h4>
                          {isHeartActive && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-200 text-rose-950 text-[10px] font-bold animate-pulse">
                              {L('heart_active_badge')}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-stone-600">
                          {L('heart_section_desc')}
                        </span>
                      </div>
                    </div>

                    <div className="text-left font-mono-numbers">
                      <div className="text-base font-extrabold text-stone-900">
                        {formatNum(heartPct, 1)}%
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {formatNum(getNoteWeightGrams(heartPct))} g · {formatNum(getNoteVolumeMl(heartPct))} ml
                      </div>
                    </div>
                  </div>

                  {/* Notes embedded inside Heart Tier */}
                  {heartNotes.length === 0 ? (
                    <div className="text-center py-4 text-stone-400 text-xs italic">
                      {L('no_heart')}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {heartNotes.map((note, idx) => {
                        const badge = getTierDisplayBadge(note.tierDisplayRank || 5);
                        const weight = getNoteWeightGrams(note.percentageOfOil);
                        const volume = getNoteVolumeMl(note.percentageOfOil);
                        const displayName = pickArEn(effectiveLang, note.nameAr, note.nameEn || note.nameAr);

                        return (
                          <div
                            key={note.id}
                            className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs hover:border-stone-400 transition-all space-y-2 group"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-5 h-5 rounded-full bg-stone-200 text-stone-900 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  #{idx + 1}
                                </span>
                                <div className="truncate">
                                  <div className="text-xs font-bold text-stone-900 group-hover:text-amber-800 transition-colors">
                                    {displayName}
                                    {note.nameEn && isRTL && (
                                      <span className="text-[10px] text-stone-400 font-normal mr-1.5 font-sans">
                                        ({note.nameEn})
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] text-stone-500 font-medium">
                                      {note.scentFamily}
                                    </span>
                                    <span className="text-[9px] text-stone-700 bg-stone-100 px-1.5 py-0.2 rounded border border-stone-200">
                                      {note.labQualityDataStatus}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <div className="text-left font-mono-numbers">
                                  <div className="text-xs font-extrabold text-stone-900">
                                    {formatNum(weight)} g
                                  </div>
                                  <div className="text-[10px] text-stone-400">
                                    {formatNum(volume)} ml
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 bg-stone-50 px-2 py-1 rounded-lg border border-stone-200">
                                  <LocalizedNumberInput
                                    lang={effectiveLang}
                                    min={0}
                                    max={100}
                                    value={note.percentageOfOil}
                                    onValue={(n) => handleUpdateNotePct(note.id, n || 0)}
                                    className="w-11 text-center font-mono-numbers text-xs font-bold text-stone-900 bg-transparent focus:outline-none"
                                  />
                                  <span className="text-[10px] font-bold text-stone-600">%</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-stone-100 text-stone-500">
                              <span className="flex items-center gap-1">
                                <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${badge.bg}`}>
                                  {badge.text}
                                </span>
                                <span>{fmt(L('lifespan_tpl'), { v: note.tierTimeHint })}</span>
                              </span>
                              <span className="text-stone-400">
                                {note.relativeProjectionHint}
                              </span>
                            </div>

                            {/* Dynamic Activity */}
                            {(() => {
                              const activity = getNoteActivityAtMinute(note.tierDisplayRank || 5, currentMinutes);
                              return (
                                <div className="p-2 rounded-lg bg-stone-50 border border-stone-100 text-[10px] space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-stone-700 flex items-center gap-1">
                                      <Activity className="w-3 h-3 text-rose-600" />
                                      <span>{fmt(L('presence_tpl'), { m: currentMinutes })}</span>
                                    </span>
                                    <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${activity.statusBadgeClass}`}>
                                      {pickArEn(effectiveLang, activity.statusTextAr, activity.statusTextEn)}
                                    </span>
                                  </div>
                                  <div className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                                    <div
                                      className="bg-rose-500 h-full rounded-full transition-all duration-300"
                                      style={{ width: `${activity.relativeActivityIndexPct}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-between text-stone-400 text-[9px] font-mono-numbers">
                                    <span>{fmt(L('active_tpl'), { v: activity.relativeActivityIndexPct })}</span>
                                    <span>{fmt(L('evaporated_tpl'), { v: activity.complementaryIndexPct })}</span>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TIER 3 LIST: BASE NOTES */}
              {(selectedTier === 'all' || selectedTier === 'base') && (
                <div
                  className={`p-5 rounded-2xl border transition-all space-y-4 ${
                    isBaseActive
                      ? 'bg-amber-950/20 border-amber-600 shadow-md ring-2 ring-amber-600/20'
                      : 'bg-stone-900 border-stone-800 text-white'
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-stone-800">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-500 text-stone-950 font-extrabold text-sm flex items-center justify-center shadow-xs">
                        3
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-sm text-amber-200">
                            {t('pyramid_base_title', 'نوتات القاعدة (الأساسية - Base Notes)')}
                          </h4>
                          {isBaseActive && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-bold animate-pulse">
                              {L('base_active_badge')}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-stone-400">
                          {L('base_section_desc')}
                        </span>
                      </div>
                    </div>

                    <div className="text-left font-mono-numbers">
                      <div className="text-base font-extrabold text-amber-400">
                        {formatNum(basePct, 1)}%
                      </div>
                      <div className="text-[10px] text-stone-400">
                        {formatNum(getNoteWeightGrams(basePct))} g · {formatNum(getNoteVolumeMl(basePct))} ml
                      </div>
                    </div>
                  </div>

                  {/* Notes embedded inside Base Tier */}
                  {baseNotes.length === 0 ? (
                    <div className="text-center py-4 text-stone-500 text-xs italic">
                      {L('no_base')}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {baseNotes.map((note, idx) => {
                        const badge = getTierDisplayBadge(note.tierDisplayRank || 9);
                        const weight = getNoteWeightGrams(note.percentageOfOil);
                        const volume = getNoteVolumeMl(note.percentageOfOil);
                        const displayName = pickArEn(effectiveLang, note.nameAr, note.nameEn || note.nameAr);

                        return (
                          <div
                            key={note.id}
                            className="bg-stone-950/80 p-3.5 rounded-xl border border-stone-800 shadow-xs hover:border-amber-500/50 transition-all space-y-2 group"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-5 h-5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  #{idx + 1}
                                </span>
                                <div className="truncate">
                                  <div className="text-xs font-bold text-stone-100 group-hover:text-amber-300 transition-colors">
                                    {displayName}
                                    {note.nameEn && isRTL && (
                                      <span className="text-[10px] text-stone-400 font-normal mr-1.5 font-sans">
                                        ({note.nameEn})
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] text-stone-400 font-medium">
                                      {note.scentFamily}
                                    </span>
                                    <span className="text-[9px] text-amber-400 bg-amber-950/80 px-1.5 py-0.2 rounded border border-amber-800/60">
                                      {note.labQualityDataStatus}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <div className="text-left font-mono-numbers">
                                  <div className="text-xs font-extrabold text-amber-400">
                                    {formatNum(weight)} g
                                  </div>
                                  <div className="text-[10px] text-stone-400">
                                    {formatNum(volume)} ml
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 bg-stone-900 px-2 py-1 rounded-lg border border-stone-700">
                                  <LocalizedNumberInput
                                    lang={effectiveLang}
                                    min={0}
                                    max={100}
                                    value={note.percentageOfOil}
                                    onValue={(n) => handleUpdateNotePct(note.id, n || 0)}
                                    className="w-11 text-center font-mono-numbers text-xs font-bold text-amber-300 bg-transparent focus:outline-none"
                                  />
                                  <span className="text-[10px] font-bold text-amber-400">%</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-stone-800 text-stone-400">
                              <span className="flex items-center gap-1">
                                <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${badge.bg}`}>
                                  {badge.text}
                                </span>
                                <span>{fmt(L('tenacity_tpl'), { v: note.tierTimeHint })}</span>
                              </span>
                              <span className="text-stone-400">
                                {note.relativeProjectionHint}
                              </span>
                            </div>

                            {/* Dynamic Activity */}
                            {(() => {
                              const activity = getNoteActivityAtMinute(note.tierDisplayRank || 9, currentMinutes);
                              return (
                                <div className="p-2 rounded-lg bg-stone-900 border border-stone-800 text-[10px] space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-stone-300 flex items-center gap-1">
                                      <Activity className="w-3 h-3 text-amber-400" />
                                      <span>{fmt(L('presence_tpl'), { m: currentMinutes })}</span>
                                    </span>
                                    <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${activity.statusBadgeClass}`}>
                                      {pickArEn(effectiveLang, activity.statusTextAr, activity.statusTextEn)}
                                    </span>
                                  </div>
                                  <div className="w-full bg-stone-800 h-1.5 rounded-full overflow-hidden">
                                    <div
                                      className="bg-amber-400 h-full rounded-full transition-all duration-300"
                                      style={{ width: `${activity.relativeActivityIndexPct}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-between text-stone-500 text-[9px] font-mono-numbers">
                                    <span>{fmt(L('active_tpl'), { v: activity.relativeActivityIndexPct })}</span>
                                    <span>{fmt(L('evaporated_tpl'), { v: activity.complementaryIndexPct })}</span>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT COLUMN: IMAGINARY POST-SPRAY EVOLUTION SCENARIO & LIVE SIMULATOR */}
        {/* ========================================================================= */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-sm p-6 space-y-6">
            
            {/* Header */}
            <div className="border-b border-stone-100 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <Wind className="w-4 h-4 text-amber-600" />
                  <span>
                    {L('scenario_lbl')}
                  </span>
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-mono-numbers font-medium">
                  {currentMinutes < 60
                    ? fmt(L('mins_tpl'), { m: currentMinutes })
                    : fmt(L('hours_mins_tpl'), { h: Math.floor(currentMinutes / 60), m: currentMinutes % 60 })}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 mt-1">
                {L('scenario_desc')}
              </p>
            </div>

            {/* Interactive Timeline Scrubber & Player Controls */}
            <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200/80 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-800 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-700" />
                  <span>{L('timeline_lbl')}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white transition-colors cursor-pointer flex items-center gap-1 text-[11px]"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? L('pause') : L('play')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetSimulation}
                    className="p-1.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors cursor-pointer"
                    title={L('reset_tooltip')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={playbackSpeed}
                    onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                    className="px-2 py-1 bg-white border border-stone-300 rounded text-[10px] font-mono-numbers text-stone-800 focus:outline-none"
                  >
                    <option value={1}>1x Speed</option>
                    <option value={2}>2x Speed</option>
                    <option value={5}>5x Speed</option>
                  </select>
                </div>
              </div>

              {/* Slider Scrubber */}
              <div className="space-y-1">
                <input
                  type="range"
                  min="0"
                  max="720"
                  step="5"
                  value={currentMinutes}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentMinutes(Number(e.target.value));
                  }}
                  className="w-full accent-amber-600 cursor-pointer h-2 bg-stone-200 rounded-lg appearance-none"
                />
                <div className="flex justify-between text-[9px] text-stone-400 font-mono-numbers">
                  <span>0m ({L('spray_word')})</span>
                  <span>1h</span>
                  <span>4h</span>
                  <span>8h</span>
                  <span>12h+</span>
                </div>
              </div>

              {/* Quick Jump Buttons */}
              <div className="grid grid-cols-5 gap-1 pt-1">
                {stages.map((stg) => (
                  <button
                    key={stg.id}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentMinutes(stg.timeMinutes);
                    }}
                    className={`p-1 rounded text-[9px] text-center transition-all cursor-pointer truncate ${
                      activeStage.id === stg.id
                        ? 'bg-amber-700 text-white font-bold shadow-xs'
                        : 'bg-white border border-stone-200 text-stone-600 hover:bg-amber-50'
                    }`}
                  >
                    {stg.timeMinutes === 0
                      ? L('spray_word')
                      : stg.timeMinutes < 60
                      ? `${stg.timeMinutes}m`
                      : `${Math.round(stg.timeMinutes / 60)}h`}
                  </button>
                ))}
              </div>

              {/* Fine Control Steppers */}
              <div className="flex items-center justify-between gap-1 pt-2 border-t border-stone-200/60 text-[10px]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentMinutes((prev) => Math.max(0, prev - 15));
                    }}
                    className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-mono transition-colors cursor-pointer border border-stone-200"
                  >
                    -15m
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentMinutes((prev) => Math.min(720, prev + 15));
                    }}
                    className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-mono transition-colors cursor-pointer border border-stone-200"
                  >
                    +15m
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setCurrentMinutes((prev) => Math.min(720, prev + 60));
                    }}
                    className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-mono transition-colors cursor-pointer border border-stone-200"
                  >
                    +60m
                  </button>
                </div>
                <span className="text-[10px] text-stone-500 font-mono">
                  {fmt(L('elapsed_tpl'), { t: currentMinutes < 60 ? fmt(L('mins_tpl'), { m: currentMinutes }) : fmt(L('hours_mins_tpl'), { h: Math.floor(currentMinutes / 60), m: currentMinutes % 60 }) })}
                </span>
              </div>
            </div>

            {/* DYNAMIC ILLUSTRATIVE STAGE DISPLAY CARD */}
            <div className="space-y-4">
              
              <p className="text-[10px] leading-relaxed text-amber-800" role="note">
                {L('model_disclaimer')}
              </p>

              {/* Stage Badge & Title */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                    {pickArEn(effectiveLang, activeStage.timeLabelAr, activeStage.timeLabelEn || activeStage.timeLabelAr)}
                  </span>
                  <span className="text-[10px] text-stone-500 font-semibold">
                    {L('phase_lbl')}
                    {activeStage.displayedTier === 'top'
                      ? L('phase_top')
                      : activeStage.displayedTier === 'heart'
                      ? L('phase_heart')
                      : activeStage.displayedTier === 'heart_base'
                      ? L('phase_heart_base')
                      : L('phase_base')}
                  </span>
                </div>

                <h4 className="font-bold text-stone-900 text-sm font-serif-luxury">
                  {pickArEn(effectiveLang, activeStage.stageNameAr, activeStage.stageNameEn || activeStage.stageNameAr)}
                </h4>
                <p className="text-[11px] text-amber-900/90 font-medium">
                  {pickArEn(effectiveLang, activeStage.stageSubtitleAr, activeStage.stageSubtitleEn || activeStage.stageSubtitleAr)}
                </p>
              </div>

              {/* Relative projection display index */}
              <div className="space-y-2 p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-800 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-amber-700" />
                    <span>{L('projection_metric_lbl')}</span>
                  </span>
                  <span className="font-bold text-amber-900 text-[11px]">
                    {pickArEn(effectiveLang, activeStage.projectionDisplayLabel, activeStage.projectionDisplayLabelEn || activeStage.projectionDisplayLabel)} ({activeStage.projectionDisplayIndexPct}/100)
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-stone-200 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-amber-700 transition-all duration-300"
                    style={{ width: `${activeStage.projectionDisplayIndexPct}%` }}
                  />
                </div>

                <div className="flex justify-between items-center text-[10px] text-stone-500 pt-0.5">
                  <span>
                    {fmt(L('skin_tpl'), { v: activeStage.surfaceDisplayIndexPct ?? 0 })}
                  </span>
                  <span>
                    {pickArEn(effectiveLang, activeStage.displayStateAr, activeStage.displayStateEn || activeStage.displayStateAr)}
                  </span>
                </div>
              </div>

              {/* Relative projection visualization */}
              <div className="bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950 rounded-2xl p-4 border border-stone-800 text-white space-y-3 relative overflow-hidden shadow-inner">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" />
                    <span>{L('radar_lbl')}</span>
                  </span>
                  <span className="font-mono-numbers text-xs text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded-lg border border-amber-800/80 font-bold">
                    {currentMinutes === 0
                      ? L('radius_3')
                      : currentMinutes <= 30
                      ? L('radius_2')
                      : currentMinutes <= 120
                      ? L('radius_12')
                      : currentMinutes <= 360
                      ? L('radius_05')
                      : L('skin_close')}
                  </span>
                </div>

                {/* Animated Radar concentric circles */}
                <div className="relative w-40 h-40 mx-auto flex items-center justify-center my-1 select-none">
                  {/* Higher-index ring */}
                  <div
                    className={`absolute w-40 h-40 rounded-full border border-dashed transition-all duration-700 flex items-center justify-center ${
                      activeStage.projectionDisplayIndexPct >= 85
                        ? 'border-amber-400/60 bg-amber-500/10 shadow-lg shadow-amber-500/20'
                        : 'border-stone-800/50'
                    }`}
                  >
                    <span className="absolute top-1 text-[8px] text-stone-500 font-mono">{L('burst')}</span>
                  </div>

                  {/* Middle-index ring */}
                  <div
                    className={`absolute w-28 h-28 rounded-full border border-dashed transition-all duration-700 flex items-center justify-center ${
                      activeStage.projectionDisplayIndexPct >= 60
                        ? 'border-amber-400/80 bg-amber-400/15 shadow-md shadow-amber-400/20'
                        : 'border-stone-800/60'
                    }`}
                  >
                    <span className="absolute top-1 text-[8px] text-stone-400 font-mono">{L('wide')}</span>
                  </div>

                  {/* Lower-index ring */}
                  <div
                    className={`absolute w-16 h-16 rounded-full border border-dashed transition-all duration-700 flex items-center justify-center ${
                      activeStage.projectionDisplayIndexPct >= 35
                        ? 'border-amber-300 bg-amber-300/20'
                        : 'border-stone-800'
                    }`}
                  >
                    <span className="absolute top-0.5 text-[8px] text-stone-400 font-mono">{L('intimate')}</span>
                  </div>

                  {/* Center Silhouette */}
                  <div className="relative z-10 w-9 h-9 rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 text-stone-950 font-bold text-xs flex items-center justify-center shadow-lg shadow-amber-500/50 border border-amber-200">
                    👤
                  </div>
                </div>

                <div className="flex items-center justify-between text-[9px] text-stone-400 pt-1 border-t border-stone-800 font-mono">
                  <span>{L('burst')}</span>
                  <span>{L('wide')}</span>
                  <span>{L('intimate')}</span>
                  <span>{L('skin')}</span>
                </div>
              </div>

              {/* Narrative 1: What happens */}
              <div className="space-y-1.5 p-3.5 rounded-xl bg-white border border-stone-200/90">
                <span className="text-[11px] font-bold text-stone-900 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-600" />
                  <span>{L('chemistry_lbl')}</span>
                </span>
                <p className="text-xs text-stone-700 leading-relaxed">
                  {pickArEn(effectiveLang, activeStage.whatHappensTextAr, activeStage.whatHappensTextEn || activeStage.whatHappensTextAr)}
                </p>
              </div>

              {/* Narrative 2: Olfactory Perception */}
              <div className="space-y-1.5 p-3.5 rounded-xl bg-stone-900 text-white border border-stone-800">
                <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>
                    {L('perception_lbl')}
                  </span>
                </span>
                <p className="text-xs text-stone-200 leading-relaxed">
                  {pickArEn(effectiveLang, activeStage.olfactoryPerceptionTextAr, activeStage.olfactoryPerceptionTextEn || activeStage.olfactoryPerceptionTextAr)}
                </p>
              </div>

              {/* Perfumer Advice Box */}
              <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-900 block text-[11px]">
                    {L('advice_lbl')}
                  </span>
                  <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                    {pickArEn(effectiveLang, activeStage.adviceForWearerAr, activeStage.adviceForWearerEn || activeStage.adviceForWearerAr)}
                  </p>
                </div>
              </div>

            </div>

          </div>
        </div>

      </div>
    </div>
  );
};
