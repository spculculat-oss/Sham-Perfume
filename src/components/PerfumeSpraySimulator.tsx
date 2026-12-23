import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Wind,
  Sparkles,
  Droplets,
  Zap,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Activity,
  Flame,
  Thermometer,
  Eye,
  Maximize2,
  Minimize2,
  Waves,
  Crosshair,
  Volume2,
  VolumeX,
  Info,
  Sliders,
  CheckCircle2,
  Atom,
} from 'lucide-react';
import { PyramidNote, CalculationResult } from '../types/perfume';
import { SupportedLanguage } from '../types/i18n';
import { formatNum } from '../utils/calculations';
import { useLanguage } from '../context/LanguageContext';
import { LText, makeT, fmt, pickArEn } from '../لغات/localize';
import { uiLabel } from '../لغات/uiTextL10n';
import {
  calculateEvaporationKinetics,
  EvaporationKinetics,
  enrichPyramidNote,
  sortNotesByTierOrder,
  generateCustomSprayScenario,
} from '../utils/volatilityHelper';

interface PerfumeSpraySimulatorProps {
  pyramidNotes: PyramidNote[];
  bottleVolumeMl?: number;
  concentrationPercent?: number;
  result?: CalculationResult;
  currentLang?: SupportedLanguage;
  onClose?: () => void;
}

const S = {
  sim_badge: {
    ar: 'محاكي بصري توضيحي لرش العطر',
    en: 'Illustrative perfume-spray visualizer',
    fr: 'Visualisation indicative de la pulvérisation du parfum',
    es: 'Visualizador ilustrativo de pulverización de perfume',
    it: 'Visualizzazione illustrativa dello spray del profumo',
    de: 'Illustrative Parfüm-Sprühvisualisierung',
    ru: 'Иллюстративная визуализация распыления парфюма',
    zh: '香水喷雾示意可视化',
    tr: 'Parfüm püskürtme gösterimi',
    fa: 'نمایش بصریِ نمایشی اسپری عطر',
  },
  sim_title: {
    ar: 'عرض الرذاذ ومؤشرات النموذج التوضيحية',
    en: 'Spray animation and illustrative model indices',
    fr: 'Animation du spray et indices indicatifs du modèle',
    es: 'Animación del spray e índices ilustrativos del modelo',
    it: 'Animazione spray e indici illustrativi del modello',
    de: 'Sprühanimation und illustrative Modellindizes',
    ru: 'Анимация распыления и иллюстративные индексы модели',
    zh: '喷雾动画与模型示意指数',
    tr: 'Püskürtme animasyonu ve gösterim amaçlı model indeksleri',
    fa: 'انیمیشن اسپری و شاخص‌های نمایشی مدل',
  },
  sim_desc: {
    ar: 'يعرض رسوماً زمنية مبسطة مبنية على تصنيفات ومدخلات عامة. القيم افتراضية وغير معايرة، ولا تمثل قياسات أو تنبؤات للتبخر أو الفوحان أو الثبات أو تفاعل الجلد.',
    en: 'A simplified timeline driven by generic tiers and inputs. Values are uncalibrated illustrations, not measurements or predictions of evaporation, projection, longevity, or skin interactions.',
    fr: 'Chronologie simplifiée fondée sur des catégories et des paramètres génériques. Les valeurs sont indicatives et non calibrées ; elles ne mesurent ni ne prédisent l’évaporation, le sillage, la tenue ou les interactions cutanées.',
    es: 'Línea temporal simplificada basada en categorías y datos genéricos. Los valores son ilustrativos y no calibrados; no miden ni predicen evaporación, proyección, duración o interacciones con la piel.',
    it: 'Sequenza semplificata basata su categorie e input generici. I valori sono illustrativi e non calibrati; non misurano né prevedono evaporazione, scia, durata o interazioni cutanee.',
    de: 'Vereinfachte Zeitleiste mit allgemeinen Kategorien und Eingaben. Die Werte sind illustrative, nicht kalibrierte Annahmen – keine Messungen oder Vorhersagen zu Verdunstung, Projektion, Haltbarkeit oder Hautreaktionen.',
    ru: 'Упрощённая шкала на основе общих категорий и входных данных. Значения иллюстративны и не откалиброваны; это не измерения и не прогнозы испарения, шлейфа, стойкости или взаимодействия с кожей.',
    zh: '基于通用类别和输入的简化时间展示。数值为未校准示意值，并非挥发、扩散、持久度或皮肤相互作用的测量或预测。',
    tr: 'Genel kategoriler ve girdilerle oluşturulan basitleştirilmiş zaman çizelgesi. Değerler kalibre edilmemiş gösterimlerdir; buharlaşma, yayılım, kalıcılık veya cilt etkileşimi ölçümü ya da tahmini değildir.',
    fa: 'نمای زمانی ساده‌شده بر پایهٔ دسته‌ها و ورودی‌های عمومی است. مقادیر نمایشی و کالیبره‌نشده‌اند؛ اندازه‌گیری یا پیش‌بینی تبخیر، انتشار، ماندگاری یا واکنش پوست نیستند.',
  },
  btn_spray: { ar: 'تشغيل رسوم الرش', en: 'Play spray animation', fr: 'Lire l’animation du spray', es: 'Reproducir animación del spray', it: 'Riproduci l’animazione spray', de: 'Sprühanimation abspielen', ru: 'Воспроизвести анимацию распыления', zh: '播放喷雾示意动画', tr: 'Püskürtme animasyonunu oynat', fa: 'پخش انیمیشن اسپری' },
  btn_continuous: { ar: 'تكرار رسوم الرش', en: 'Loop spray animation', fr: 'Répéter l’animation du spray', es: 'Repetir la animación del spray', it: 'Ripeti l’animazione spray', de: 'Sprühanimation wiederholen', ru: 'Повторять анимацию распыления', zh: '循环播放喷雾示意动画', tr: 'Püskürtme animasyonunu döngüye al', fa: 'تکرار انیمیشن اسپری' },
  view_panoramic: {
    ar: 'عرض توضيحي لمسار الرذاذ والجلد',
    en: 'Illustrative spray-to-skin view',
    fr: 'Vue indicative du spray vers la peau',
    es: 'Vista ilustrativa del spray hacia la piel',
    it: 'Vista illustrativa dallo spray alla pelle',
    de: 'Illustrative Sprüh-zu-Haut-Ansicht',
    ru: 'Иллюстративный вид распыления на кожу',
    zh: '喷雾至皮肤示意视图',
    tr: 'Cilde püskürtme gösterimi',
    fa: 'نمای نمایشی اسپری روی پوست',
  },
  view_micro: {
    ar: 'عرض جلدي توضيحي (غير مجهري)',
    en: 'Illustrative skin view (not a microscope)',
    fr: 'Vue indicative de la peau (pas une vue microscopique)',
    es: 'Vista ilustrativa de la piel (no microscópica)',
    it: 'Vista illustrativa della pelle (non microscopica)',
    de: 'Illustrative Hautansicht (keine Mikroskopie)',
    ru: 'Иллюстративный вид кожи (не микроскопия)',
    zh: '皮肤示意图（非显微图像）',
    tr: 'Gösterim amaçlı cilt görünümü (mikroskobik değildir)',
    fa: 'نمای نمایشی پوست (میکروسکوپی نیست)',
  },
  view_aura: {
    ar: 'عرض بصري نسبي للانتشار',
    en: 'Relative projection illustration',
    fr: 'Illustration relative de la projection',
    es: 'Ilustración relativa de proyección',
    it: 'Illustrazione relativa della proiezione',
    de: 'Relative Projektionsdarstellung',
    ru: 'Иллюстрация относительного шлейфа',
    zh: '相对扩散示意图',
    tr: 'Göreli yayılım gösterimi',
    fa: 'نمایش نسبی انتشار',
  },
  target_wrist: {
    ar: 'معصم اليد (Pulse Wrist)',
    en: 'Pulse Wrist',
    fr: 'Poignet (point de pulsation)',
    es: 'Muñeca (punto de pulso)',
    it: 'Polso (punto di pulsazione)',
    de: 'Handgelenk (Pulspunkt)',
    ru: 'Запястье (пульсовая точка)',
    zh: '手腕脉搏点',
    tr: 'Bilek (nabız noktası)',
    fa: 'مچ دست (نقطه نبض)',
  },
  target_neck: {
    ar: 'العنق والرقبة (Carotid Neck)',
    en: 'Carotid Neck',
    fr: 'Cou (carotide)',
    es: 'Cuello (carótida)',
    it: 'Collo (carotide)',
    de: 'Hals (Halsschlagader)',
    ru: 'Шея (сонная артерия)',
    zh: '颈部脉搏处',
    tr: 'Boyun (şah damarı)',
    fa: 'گردن و رگ خواب',
  },
  target_elbow: {
    ar: 'ثنية الكوع (Inner Elbow)',
    en: 'Inner Elbow',
    fr: 'Pli du coude',
    es: 'Pliegue del codo',
    it: 'Interno gomito',
    de: 'Armbeuge',
    ru: 'Сгиб локтя',
    zh: '手肘内侧',
    tr: 'Dirsek içi',
    fa: 'گودی آرنج',
  },
  timeline_start: { ar: '0د · البداية', en: '0m · start', fr: '0 min · départ', es: '0 min · inicio', it: '0 min · inizio', de: '0 Min. · Start', ru: '0 мин · начало', zh: '0分钟 · 起点', tr: '0 dk · başlangıç', fa: '۰ دقیقه · شروع' },
  timeline_top: { ar: '15د · القمة', en: '15m · top', fr: '15 min · tête', es: '15 min · salida', it: '15 min · testa', de: '15 Min. · Kopf', ru: '15 мин · верх', zh: '15分钟 · 前调', tr: '15 dk · üst', fa: '۱۵ دقیقه · ابتدایی' },
  timeline_heart: { ar: '1س · القلب', en: '1h · heart', fr: '1 h · cœur', es: '1 h · corazón', it: '1 h · cuore', de: '1 Std. · Herz', ru: '1 ч · сердце', zh: '1小时 · 中调', tr: '1 sa · kalp', fa: '۱ ساعت · میانی' },
  timeline_heart_base: { ar: '3س · القلب والقاعدة', en: '3h · heart/base', fr: '3 h · cœur/fond', es: '3 h · corazón/fondo', it: '3 h · cuore/fondo', de: '3 Std. · Herz/Basis', ru: '3 ч · сердце/база', zh: '3小时 · 中调/后调', tr: '3 sa · kalp/dip', fa: '۳ ساعت · میانی/پایانی' },
  timeline_base: { ar: '8س · القاعدة', en: '8h · base', fr: '8 h · fond', es: '8 h · fondo', it: '8 h · fondo', de: '8 Std. · Basis', ru: '8 ч · база', zh: '8小时 · 后调', tr: '8 sa · dip', fa: '۸ ساعت · پایانی' },
  timeline_later: { ar: '12س · لاحقاً', en: '12h · later', fr: '12 h · plus tard', es: '12 h · posterior', it: '12 h · più tardi', de: '12 Std. · später', ru: '12 ч · позднее', zh: '12小时 · 后续', tr: '12 sa · daha sonra', fa: '۱۲ ساعت · بعدتر' },
  timeline_note: { ar: 'الأوقات وتسميات الطبقات نقاط عرض افتراضية؛ لا تمثل انتقالات مرصودة أو تقديراً لثبات العطر.', en: 'Times and tier labels mark illustrative points only—not observed transitions or wear-time estimates.', fr: 'Les heures et catégories indiquent des points de présentation indicatifs, pas des transitions observées ni une durée de tenue.', es: 'Las horas y categorías son puntos ilustrativos; no indican transiciones observadas ni estimaciones de duración.', it: 'Orari e categorie indicano punti illustrativi, non transizioni osservate o stime di durata.', de: 'Zeiten und Kategorien markieren illustrative Punkte, keine beobachteten Übergänge oder Haltbarkeitswerte.', ru: 'Время и категории обозначают иллюстративные точки, а не наблюдаемые переходы или оценку стойкости.', zh: '时间和类别仅标示示意点，并非观测到的变化或持久度估计。', tr: 'Saatler ve kategoriler yalnızca gösterim noktalarıdır; gözlemlenmiş geçiş veya kalıcılık tahmini değildir.', fa: 'زمان‌ها و رده‌ها فقط نقاط نمایشی‌اند؛ گذار مشاهده‌شده یا برآورد ماندگاری نیستند.' },
  skin_temp_lbl: {
    ar: 'مدخل حرارة الجلد الافتراضي:',
    en: 'Illustrative skin-temperature input:',
    fr: 'Température cutanée indicative :',
    es: 'Temperatura cutánea ilustrativa:',
    it: 'Temperatura cutanea illustrativa:',
    de: 'Illustrative Hauttemperatur-Eingabe:',
    ru: 'Иллюстративная температура кожи:',
    zh: '示意皮肤温度输入：',
    tr: 'Gösterim amaçlı cilt sıcaklığı girdisi:',
    fa: 'دمای نمایشی پوست:',
  },
  timeline_lbl: { ar: 'الخط الزمني التوضيحي للنموذج:', en: 'Illustrative model timeline:', fr: 'Chronologie indicative du modèle :', es: 'Cronología ilustrativa del modelo:', it: 'Cronologia illustrativa del modello:', de: 'Illustrative Modell-Zeitleiste:', ru: 'Иллюстративная шкала модели:', zh: '模型示意时间线：', tr: 'Gösterim amaçlı model zaman çizelgesi:', fa: 'خط زمانی نمایشی مدل:' },
  play: { ar: 'تشغيل العرض', en: 'Play display', fr: 'Lancer l’affichage', es: 'Reproducir vista', it: 'Avvia visualizzazione', de: 'Anzeige abspielen', ru: 'Запустить отображение', zh: '播放示意', tr: 'Gösterimi oynat', fa: 'پخش نمایش' },
  pause: { ar: 'إيقاف العرض', en: 'Pause display', fr: 'Mettre en pause l’affichage', es: 'Pausar vista', it: 'Metti in pausa la visualizzazione', de: 'Anzeige pausieren', ru: 'Приостановить отображение', zh: '暂停示意', tr: 'Gösterimi duraklat', fa: 'مکث نمایش' },
  telemetry_spray_state: {
    ar: 'حالة رسوم الرش التوضيحية',
    en: 'Illustrative spray animation status',
    fr: 'État de la pulvérisation',
    es: 'Estado de pulverización',
    it: 'Stato dello spruzzo',
    de: 'Sprühstatus',
    ru: 'Статус распыления',
    zh: '喷雾释放状态',
    tr: 'Püskürtme durumu',
    fa: 'وضعیت پرتاب اسپری',
  },
  telemetry_alcohol_flash: { ar: 'مؤشر طور الناقل التوضيحي', en: 'Illustrative carrier-phase index', fr: 'Indice indicatif de phase porteuse', es: 'Índice ilustrativo de fase portadora', it: 'Indice illustrativo della fase vettore', de: 'Illustrativer Trägerphasenindex', ru: 'Иллюстративный индекс фазы-носителя', zh: '载体阶段示意指数', tr: 'Gösterim amaçlı taşıyıcı faz indeksi', fa: 'شاخص نمایشی فاز حامل' },
  telemetry_skin_oil: { ar: 'مؤشر الوجود النسبي للزيت', en: 'Relative oil-presence index', fr: 'Indice relatif de présence de l’huile', es: 'Índice relativo de presencia de aceite', it: 'Indice relativo della presenza di olio', de: 'Relativer Ölpräsenzindex', ru: 'Относительный индекс присутствия масла', zh: '油相相对存在指数', tr: 'Göreli yağ varlığı indeksi', fa: 'شاخص نسبی حضور روغن' },
  telemetry_evap_rate: { ar: 'مؤشر نشاط التبخر النسبي', en: 'Relative evaporation-activity index', fr: 'Indice relatif d’activité d’évaporation', es: 'Índice relativo de actividad de evaporación', it: 'Indice relativo di attività evaporativa', de: 'Relativer Verdunstungsaktivitätsindex', ru: 'Относительный индекс активности испарения', zh: '相对挥发活跃指数', tr: 'Göreli buharlaşma etkinliği indeksi', fa: 'شاخص نسبی فعالیت تبخیر' },
  telemetry_sillage: { ar: 'مؤشر العرض النسبي للانتشار', en: 'Relative projection display index', fr: 'Indice visuel relatif de projection', es: 'Índice visual relativo de proyección', it: 'Indice visivo relativo di proiezione', de: 'Relativer visueller Projektionsindex', ru: 'Относительный визуальный индекс шлейфа', zh: '相对扩散视觉指数', tr: 'Göreli yayılım görsel indeksi', fa: 'شاخص بصری نسبی انتشار' },
  model_caveat: { ar: 'كل القيم مؤشرات توضيحية مبنية على افتراضات عامة غير معايرة؛ ليست قياسات أو تنبؤات فيزيائية.', en: 'All values are illustrative indices based on generic, uncalibrated assumptions—not physical measurements or predictions.', fr: 'Toutes les valeurs sont des indices indicatifs fondés sur des hypothèses génériques non calibrées ; ce ne sont ni des mesures ni des prédictions physiques.', es: 'Todos los valores son índices ilustrativos basados en supuestos genéricos no calibrados; no son mediciones ni predicciones físicas.', it: 'Tutti i valori sono indici illustrativi basati su ipotesi generiche non calibrate; non sono misure né previsioni fisiche.', de: 'Alle Werte sind illustrative Indizes aus allgemeinen, nicht kalibrierten Annahmen – keine physikalischen Messungen oder Vorhersagen.', ru: 'Все значения — иллюстративные индексы на основе общих некалиброванных допущений, а не физические измерения или прогнозы.', zh: '所有数值均为基于通用未校准假设的示意指数，并非物理测量或预测。', tr: 'Tüm değerler genel ve kalibre edilmemiş varsayımlara dayalı gösterim indeksleridir; fiziksel ölçüm veya tahmin değildir.', fa: 'همهٔ مقادیر شاخص\u200cهای نمایشی بر پایهٔ فرض\u200cهای کلی و کالیبره\u200cنشده\u200cاند؛ اندازه\u200cگیری یا پیش\u200cبینی فیزیکی نیستند.' },
  relative_index_note: { ar: 'مؤشر نسبي من 100؛ لا يمثل كمية أو قياساً مادياً.', en: 'Relative index out of 100; not a physical quantity or measurement.', fr: 'Indice relatif sur 100 ; ce n’est pas une quantité ni une mesure physique.', es: 'Índice relativo sobre 100; no es una magnitud ni una medición física.', it: 'Indice relativo su 100; non è una quantità o misurazione fisica.', de: 'Relativer Index von 100; keine physikalische Größe oder Messung.', ru: 'Относительный индекс из 100; не физическая величина и не измерение.', zh: '相对指数满分为 100；不是物理量或实测值。', tr: '100 üzerinden göreli indeks; fiziksel bir miktar veya ölçüm değildir.', fa: 'شاخص نسبی از ۱۰۰؛ کمیت یا اندازه‌گیری فیزیکی نیست.' },
  relative_level_high: { ar: 'مؤشر نسبي أعلى', en: 'Higher relative index', fr: 'Indice relatif élevé', es: 'Índice relativo alto', it: 'Indice relativo alto', de: 'Höherer relativer Index', ru: 'Высокий относительный индекс', zh: '较高相对指数', tr: 'Daha yüksek göreli indeks', fa: 'شاخص نسبی بالاتر' },
  relative_level_medium: { ar: 'مؤشر نسبي متوسط', en: 'Moderate relative index', fr: 'Indice relatif modéré', es: 'Índice relativo moderado', it: 'Indice relativo moderato', de: 'Mittlerer relativer Index', ru: 'Умеренный относительный индекс', zh: '中等相对指数', tr: 'Orta göreli indeks', fa: 'شاخص نسبی متوسط' },
  relative_level_low: { ar: 'مؤشر نسبي أقل', en: 'Lower relative index', fr: 'Indice relatif faible', es: 'Índice relativo bajo', it: 'Indice relativo basso', de: 'Niedrigerer relativer Index', ru: 'Низкий относительный индекс', zh: '较低相对指数', tr: 'Daha düşük göreli indeks', fa: 'شاخص نسبی پایین‌تر' },
  relative_tier_mix: { ar: 'توزيع عرض نسبي توضيحي للفئات المدخلة — ليس تركيب بخار', en: 'Illustrative relative display allocation of entered tiers—not vapor composition', fr: 'Répartition visuelle relative indicative des catégories saisies — pas une composition de vapeur', es: 'Distribución visual relativa ilustrativa de las categorías ingresadas; no es composición de vapor', it: 'Ripartizione visiva relativa illustrativa delle categorie inserite — non è una composizione di vapore', de: 'Illustrative relative Anzeigeverteilung der eingegebenen Kategorien – keine Dampfzusammensetzung', ru: 'Иллюстративное относительное распределение введённых категорий — не состав пара', zh: '输入类别的相对示意分配 — 并非蒸气组成', tr: 'Girilen kategorilerin gösterim amaçlı göreli dağılımı — buhar bileşimi değildir', fa: 'توزیع نسبی نمایشیِ رده‌های واردشده — ترکیب بخار نیست' },
  surface_index_canvas: { ar: 'مؤشر عرض سطحي نسبي (غير مقاس): {v}/100', en: 'Relative surface display index (not measured): {v}/100', fr: 'Indice visuel relatif de surface (non mesuré) : {v}/100', es: 'Índice visual relativo de superficie (no medido): {v}/100', it: 'Indice visivo relativo di superficie (non misurato): {v}/100', de: 'Relativer visueller Oberflächenindex (nicht gemessen): {v}/100', ru: 'Относительный визуальный индекс поверхности (не измерен): {v}/100', zh: '相对表面视觉指数（非实测）：{v}/100', tr: 'Göreli yüzey görsel indeksi (ölçülmemiştir): {v}/100', fa: 'شاخص بصری نسبی سطح (اندازه‌گیری‌نشده): {v}/100' },
  tier_legend: { ar: 'تصنيفات الطبقات المدخلة (ليست قياسات تطاير):', en: 'Entered tier labels (not volatility measurements):', fr: 'Catégories saisies (pas des mesures de volatilité) :', es: 'Categorías ingresadas (no son mediciones de volatilidad):', it: 'Categorie inserite (non sono misurazioni della volatilità):', de: 'Eingegebene Kategorien (keine Flüchtigkeitsmessungen):', ru: 'Введённые категории (не измерения летучести):', zh: '输入的类别标签（非挥发性测量）：', tr: 'Girilen kategori etiketleri (uçuculuk ölçümü değildir):', fa: 'رده‌های واردشده (اندازه‌گیری فرّاریت نیستند):' },
  fast: { ar: 'سريع', en: 'Fast', fr: 'Rapide', es: 'Rápido', it: 'Veloce', de: 'Schnell', ru: 'Быстро', zh: '快速', tr: 'Hızlı', fa: 'سریع' },
  legend_top: {
    ar: 'طبقة القمة المدخلة — تصنيف، لا قياس تطاير',
    en: 'Entered top tier — a label, not a volatility measurement',
    fr: 'Catégorie de tête saisie — étiquette, pas une mesure de volatilité',
    es: 'Categoría de salida ingresada; no es una medición de volatilidad',
    it: 'Categoria di testa inserita; non è una misurazione della volatilità',
    de: 'Eingegebene Kopfnoten-Kategorie – keine Flüchtigkeitsmessung',
    ru: 'Введённая категория верхних нот — не измерение летучести',
    zh: '输入的前调类别 — 标签而非挥发性测量',
    tr: 'Girilen üst nota kategorisi; uçuculuk ölçümü değildir',
    fa: 'ردهٔ آغازین واردشده — برچسب است، نه اندازه‌گیری فرّاریت',
  },
  legend_heart: {
    ar: 'طبقة القلب المدخلة — تصنيف، لا قياس تطاير',
    en: 'Entered heart tier — a label, not a volatility measurement',
    fr: 'Catégorie de cœur saisie — étiquette, pas une mesure de volatilité',
    es: 'Categoría de corazón ingresada; no es una medición de volatilidad',
    it: 'Categoria di cuore inserita; non è una misurazione della volatilità',
    de: 'Eingegebene Herznoten-Kategorie – keine Flüchtigkeitsmessung',
    ru: 'Введённая категория нот сердца — не измерение летучести',
    zh: '输入的中调类别 — 标签而非挥发性测量',
    tr: 'Girilen kalp nota kategorisi; uçuculuk ölçümü değildir',
    fa: 'ردهٔ میانی واردشده — برچسب است، نه اندازه‌گیری فرّاریت',
  },
  legend_base: {
    ar: 'طبقة القاعدة المدخلة — تصنيف، لا قياس ثبات',
    en: 'Entered base tier — a label, not a longevity measurement',
    fr: 'Catégorie de fond saisie — étiquette, pas une mesure de tenue',
    es: 'Categoría de fondo ingresada; no es una medición de duración',
    it: 'Categoria di fondo inserita; non è una misurazione della tenuta',
    de: 'Eingegebene Basisnoten-Kategorie – keine Haltbarkeitsmessung',
    ru: 'Введённая категория базовых нот — не измерение стойкости',
    zh: '输入的后调类别 — 标签而非持久度测量',
    tr: 'Girilen dip nota kategorisi; kalıcılık ölçümü değildir',
    fa: 'ردهٔ پایانی واردشده — برچسب است، نه اندازه‌گیری ماندگاری',
  },
  sound_toggle: {
    ar: 'صوت مصاحب لرسوم الرش',
    en: 'Spray animation sound',
    fr: 'Son de l’animation du spray',
    es: 'Sonido de la animación del spray',
    it: 'Audio dell’animazione spray',
    de: 'Ton für die Sprühanimation',
    ru: 'Звук анимации распыления',
    zh: '喷雾示意动画音效',
    tr: 'Püskürtme animasyonu sesi',
    fa: 'صدای انیمیشن اسپری'
  },
  reset: {
    ar: 'إعادة ضبط',
    en: 'Reset',
    fr: 'Réinitialiser',
    es: 'Reiniciar',
    it: 'Ripristina',
    de: 'Zurücksetzen',
    ru: 'Сброс',
    zh: '重置',
    tr: 'Sıfırla',
    fa: 'بازنشانی',
  },
  stage_flash_title: {
    ar: 'المرحلة 1: عرض افتتاحي توضيحي',
    en: 'Phase 1: Illustrative opening view',
    fr: 'Phase 1 : Vue indicative de l’ouverture',
    es: 'Fase 1: Vista ilustrativa de apertura',
    it: 'Fase 1: Vista illustrativa di apertura',
    de: 'Phase 1: Illustrative Eröffnungsansicht',
    ru: 'Фаза 1: Иллюстративный начальный этап',
    zh: '阶段一：开场示意',
    tr: 'Aşama 1: Gösterim amaçlı açılış görünümü',
    fa: 'مرحلهٔ ۱: نمای آغازینِ نمایشی',
  },
  stage_flash_desc: {
    ar: 'تعرض الرسوم طبقة القمة ومؤشراً نسبياً عاماً؛ لا تحاكي حجم القطرات أو تبخر الكحول أو الفوحان الفعلي.',
    en: 'The animation highlights the entered top tier and a generic relative index; it does not model droplet size, alcohol evaporation, or actual projection.',
    fr: 'L’animation met en avant la catégorie de tête saisie et un indice relatif générique ; elle ne modélise ni les gouttelettes, ni l’évaporation, ni la projection réelle.',
    es: 'La animación destaca la categoría de salida y un índice relativo genérico; no modela gotas, evaporación del alcohol ni proyección real.',
    it: 'L’animazione evidenzia la categoria di testa inserita e un indice relativo generico; non modella gocce, evaporazione dell’alcol o proiezione reale.',
    de: 'Die Animation hebt die eingegebene Kopfnoten-Kategorie und einen allgemeinen relativen Index hervor; Tropfengröße, Alkoholverdunstung und tatsächliche Projektion werden nicht modelliert.',
    ru: 'Анимация выделяет введённую категорию верхних нот и общий относительный индекс; размер капель, испарение спирта и реальный шлейф не моделируются.',
    zh: '动画突出显示输入的前调类别和通用相对指数；不模拟液滴大小、酒精挥发或实际扩散。',
    tr: 'Animasyon girilen üst nota kategorisini ve genel bir göreli indeksi vurgular; damla boyutunu, alkol buharlaşmasını veya gerçek yayılımı modellemez.',
    fa: 'انیمیشن ردهٔ آغازین واردشده و شاخص نسبی کلی را نشان می‌دهد؛ اندازهٔ قطره، تبخیر الکل یا انتشار واقعی را مدل نمی‌کند.',
  },
  stage_bloom_title: {
    ar: 'المرحلة 2: عرض توضيحي لطبقة القلب',
    en: 'Phase 2: Illustrative heart-tier view',
    fr: 'Phase 2 : Vue indicative de la catégorie de cœur',
    es: 'Fase 2: Vista ilustrativa de la categoría de corazón',
    it: 'Fase 2: Vista illustrativa della categoria di cuore',
    de: 'Phase 2: Illustrative Herznoten-Ansicht',
    ru: 'Фаза 2: Иллюстративный этап нот сердца',
    zh: '阶段二：中调类别示意',
    tr: 'Aşama 2: Gösterim amaçlı kalp nota görünümü',
    fa: 'مرحلهٔ ۲: نمای نمایشی ردهٔ میانی',
  },
  stage_bloom_desc: {
    ar: 'يضع النموذج طبقة القلب المدخلة عند نقطة زمنية افتراضية؛ لا يرصد انتقالاً فعلياً أو رائحة.',
    en: 'The model places the entered heart tier at a generic timeline point; it does not observe an actual transition or scent.',
    fr: 'Le modèle place la catégorie de cœur saisie sur une chronologie générique ; il n’observe ni transition réelle ni odeur.',
    es: 'El modelo sitúa la categoría de corazón ingresada en un punto temporal genérico; no observa una transición ni un aroma reales.',
    it: 'Il modello colloca la categoria di cuore inserita in un punto temporale generico; non osserva una transizione o un odore reali.',
    de: 'Das Modell ordnet die eingegebene Herznoten-Kategorie einem allgemeinen Zeitpunkt zu; es beobachtet weder einen tatsächlichen Übergang noch einen Duft.',
    ru: 'Модель помещает введённую категорию нот сердца в условную точку времени; она не наблюдает реальный переход или запах.',
    zh: '模型将输入的中调类别放在通用时间点；不观测真实变化或气味。',
    tr: 'Model, girilen kalp nota kategorisini genel bir zaman noktasına yerleştirir; gerçek geçişi veya kokuyu gözlemlemez.',
    fa: 'مدل ردهٔ میانی واردشده را در نقطه‌ای زمانی و کلی قرار می‌دهد؛ گذار یا بوی واقعی را مشاهده نمی‌کند.',
  },
  stage_base_title: {
    ar: 'المرحلة 3: عرض توضيحي لطبقة القاعدة',
    en: 'Phase 3: Illustrative base-tier view',
    fr: 'Phase 3 : Vue indicative de la catégorie de fond',
    es: 'Fase 3: Vista ilustrativa de la categoría de fondo',
    it: 'Fase 3: Vista illustrativa della categoria di fondo',
    de: 'Phase 3: Illustrative Basisnoten-Ansicht',
    ru: 'Фаза 3: Иллюстративный этап базовых нот',
    zh: '阶段三：后调类别示意',
    tr: 'Aşama 3: Gösterim amaçlı dip nota görünümü',
    fa: 'مرحلهٔ ۳: نمای نمایشی ردهٔ پایانی',
  },
  stage_base_desc: {
    ar: 'يبرز النموذج طبقة القاعدة المدخلة؛ لا يقيس التثبيت أو مدة الثبات على الجلد أو القماش.',
    en: 'The model emphasizes the entered base tier; it does not measure fixation or longevity on skin or fabric.',
    fr: 'Le modèle met en avant la catégorie de fond saisie ; il ne mesure ni fixation ni tenue sur la peau ou le tissu.',
    es: 'El modelo destaca la categoría de fondo ingresada; no mide fijación ni duración en piel o tela.',
    it: 'Il modello evidenzia la categoria di fondo inserita; non misura fissaggio o durata su pelle o tessuto.',
    de: 'Das Modell hebt die eingegebene Basisnoten-Kategorie hervor; Fixierung und Haltbarkeit auf Haut oder Stoff werden nicht gemessen.',
    ru: 'Модель выделяет введённую категорию базовых нот; фиксация и стойкость на коже или ткани не измеряются.',
    zh: '模型突出显示输入的后调类别；不测量定香或在皮肤、织物上的持久度。',
    tr: 'Model, girilen dip nota kategorisini vurgular; ciltte veya kumaşta sabitleme ve kalıcılığı ölçmez.',
    fa: 'مدل ردهٔ پایانی واردشده را برجسته می‌کند؛ تثبیت یا ماندگاری روی پوست و پارچه را اندازه‌گیری نمی‌کند.',
  },
  sprays_applied_tpl: { ar: 'عدد رسوم الرش المعروضة: {n}', en: 'Spray animations shown: {n}', fr: 'Animations de spray affichées : {n}', es: 'Animaciones de spray mostradas: {n}', it: 'Animazioni spray mostrate: {n}', de: 'Angezeigte Sprühanimationen: {n}', ru: 'Показано анимаций распыления: {n}', zh: '已显示喷雾动画次数：{n}', tr: 'Gösterilen püskürtme animasyonları: {n}', fa: 'تعداد انیمیشن‌های اسپری نمایش‌داده‌شده: {n}' },
  mins_tpl: {
    ar: '{m} دقيقة',
    en: '{m} mins',
    fr: '{m} min',
    es: '{m} min',
    it: '{m} min',
    de: '{m} Min.',
    ru: '{m} мин',
    zh: '{m} 分钟',
    tr: '{m} dk',
    fa: '{m} دقیقه',
  },
  hours_mins_tpl: {
    ar: '{h} ساعة و {m} د',
    en: '{h}h {m}m',
    fr: '{h} h {m} min',
    es: '{h}h {m}m',
    it: '{h}h {m}m',
    de: '{h} Std. {m} Min.',
    ru: '{h} ч {m} мин',
    zh: '{h}小时{m}分',
    tr: '{h} sa {m} dk',
    fa: '{h} ساعت و {m} دقیقه',
  },
} satisfies Record<string, LText>;

// Display-only particle state for the illustrative canvas animation.
interface SprayParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  tier: 'alcohol' | 'top' | 'heart' | 'base';
  alpha: number;
  maxLife: number;
  life: number;
  landed: boolean;
  evaporating: boolean;
}

export const PerfumeSpraySimulator: React.FC<PerfumeSpraySimulatorProps> = ({
  pyramidNotes,
  bottleVolumeMl = 50,
  concentrationPercent = 20,
  currentLang: propLang,
  onClose,
}) => {
  const { currentLang: ctxLang } = useLanguage();
  const effectiveLang = propLang || ctxLang || 'ar';
  const isRTL = effectiveLang === 'ar' || effectiveLang === 'fa';
  const L = makeT(effectiveLang, S);

  // Simulation Controls State
  const [currentMinutes, setCurrentMinutes] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);
  const [skinTemp, setSkinTemp] = useState<number>(36.5);
  const [pulsePoint, setPulsePoint] = useState<'wrist' | 'neck' | 'elbow'>('wrist');
  const [activeView, setActiveView] = useState<'panoramic' | 'micro' | 'aura'>('panoramic');
  const [sprayCount, setSprayCount] = useState<number>(1);
  const [isAtomizerPressed, setIsAtomizerPressed] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isContinuous, setIsContinuous] = useState<boolean>(false);

  // Canvas Ref
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<SprayParticle[]>([]);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Categorize formulation notes
  const enrichedNotes = pyramidNotes.map((note) => enrichPyramidNote(note, effectiveLang));
  const sortedNotes = sortNotesByTierOrder(enrichedNotes);
  const topNotes = sortedNotes.filter((n) => n.category === 'top');
  const heartNotes = sortedNotes.filter((n) => n.category === 'heart');
  const baseNotes = sortedNotes.filter((n) => n.category === 'base');

  const topRatio = topNotes.reduce((acc, n) => acc + (n.percentageOfOil || 0), 0) || 30;
  const heartRatio = heartNotes.reduce((acc, n) => acc + (n.percentageOfOil || 0), 0) || 50;
  const baseRatio = baseNotes.reduce((acc, n) => acc + (n.percentageOfOil || 0), 0) || 20;

  // Generic uncalibrated indices drive the animation only.
  const kinetics: EvaporationKinetics = calculateEvaporationKinetics(
    currentMinutes,
    concentrationPercent,
    skinTemp,
    topRatio,
    heartRatio,
    baseRatio
  );

  // Synthetic spray audio generator using Web Audio API white noise + lowpass filter
  const playSprayAudio = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      // Generate 0.3s of filtered pink/white noise for realistic pressurized aerosol hiss
      const bufferSize = ctx.sampleRate * 0.35;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Pink noise filtering
        lastOut = (lastOut * 0.94) + (white * 0.06);
        data[i] = lastOut * 1.8;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200, ctx.currentTime);
      filter.Q.setValueAtTime(1.2, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.34);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start();
    } catch {
      // AudioContext policy safe fallback
    }
  }, [soundEnabled]);

  // Emit a visual burst from the illustrated nozzle.
  const triggerSprayBurst = useCallback(() => {
    setIsAtomizerPressed(true);
    setSprayCount((prev) => Math.min(5, prev + 1));
    playSprayAudio();

    setTimeout(() => {
      setIsAtomizerPressed(false);
    }, 280);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.width;
    const h = canvas.height;

    // Origin: nozzle position
    // RTL: bottle at right (w - 70), spraying leftward (-vx)
    // LTR: bottle at left (70), spraying rightward (+vx)
    const originX = isRTL ? w - 85 : 85;
    const originY = h * 0.48;
    const direction = isRTL ? -1 : 1;

    // Create 70 display particles per illustrated spray action.
    const newParticles: SprayParticle[] = [];
    const burstCount = 65;

    for (let i = 0; i < burstCount; i++) {
      const spreadAngle = (Math.random() - 0.5) * 0.52; // ~30 deg spray cone
      const speed = 4.5 + Math.random() * 6.5;

      // Tier allocation based on formulation
      const roll = Math.random() * 100;
      let tier: 'alcohol' | 'top' | 'heart' | 'base' = 'alcohol';
      // 80% alcohol carrier in 20% perfume
      const alcoholPct = Math.max(50, 100 - concentrationPercent);
      if (roll < alcoholPct) {
        tier = 'alcohol';
      } else {
        const oilRoll = Math.random() * (topRatio + heartRatio + baseRatio);
        if (oilRoll < topRatio) tier = 'top';
        else if (oilRoll < topRatio + heartRatio) tier = 'heart';
        else tier = 'base';
      }

      newParticles.push({
        id: Date.now() + i + Math.random(),
        x: originX,
        y: originY,
        vx: Math.cos(spreadAngle) * speed * direction,
        vy: Math.sin(spreadAngle) * speed + (Math.random() - 0.5) * 1.2,
        size: tier === 'alcohol' ? 1.5 + Math.random() * 1.5 : tier === 'base' ? 3.0 + Math.random() * 2 : 2.2 + Math.random() * 1.8,
        tier,
        alpha: 0.95,
        maxLife: 70 + Math.random() * 40,
        life: 0,
        landed: false,
        evaporating: false,
      });
    }

    particlesRef.current = [...particlesRef.current, ...newParticles];
  }, [concentrationPercent, isRTL, playSprayAudio, topRatio, heartRatio, baseRatio]);

  // Continuous spray interval
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isContinuous) {
      triggerSprayBurst();
      timer = setInterval(() => {
        triggerSprayBurst();
      }, 400);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isContinuous, triggerSprayBurst]);

  // Playback loop for timeline minutes
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentMinutes((prev) => {
          if (prev >= 720) {
            setIsPlaying(false);
            return 720;
          }
          const step = playbackSpeed === 1 ? 5 : playbackSpeed === 2 ? 15 : playbackSpeed === 5 ? 35 : 75;
          return Math.min(720, prev + step);
        });
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, playbackSpeed]);

  // Main Canvas Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isRunning = true;

    const render = () => {
      if (!isRunning) return;

      const w = canvas.width;
      const h = canvas.height;

      // Clear Canvas with rich dark gradient
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#0c0a09');
      bgGrad.addColorStop(0.5, '#141210');
      bgGrad.addColorStop(1, '#080706');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Decorative subtle grid
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // -----------------------------------------------------------------------
      // VIEW MODE 1: PANORAMIC (BOTTLE ➔ ATOMIZER MIST CONE ➔ SKIN PULSE POINT)
      // -----------------------------------------------------------------------
      if (activeView === 'panoramic') {
        const bottleX = isRTL ? w - 90 : 90;
        const bottleY = h * 0.48;
        const skinX = isRTL ? 110 : w - 110;
        const skinY = h * 0.48;

        // 1. Draw Perfume Flacon & Atomizer
        ctx.save();
        ctx.translate(bottleX, bottleY);

        // Flacon Glass Body
        const bottleGrad = ctx.createLinearGradient(-30, 0, 30, 0);
        bottleGrad.addColorStop(0, 'rgba(217, 119, 6, 0.35)');
        bottleGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.65)');
        bottleGrad.addColorStop(1, 'rgba(180, 83, 9, 0.4)');

        ctx.fillStyle = bottleGrad;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-24, -20, 48, 80, 10);
        ctx.fill();
        ctx.stroke();

        // Liquid level inside bottle
        ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
        ctx.beginPath();
        ctx.roundRect(-20, 0, 40, 56, 6);
        ctx.fill();

        // Glass reflection stripe
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-14, -12);
        ctx.lineTo(-14, 52);
        ctx.stroke();

        // Metallic Collar & Pump
        ctx.fillStyle = '#d4af37'; // Gold collar
        ctx.fillRect(-12, -32, 24, 12);

        // Atomizer Push Actuator (depresses when pressed)
        const pressOffset = isAtomizerPressed ? 6 : 0;
        ctx.fillStyle = '#f3f4f6';
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-8, -46 + pressOffset, 16, 14, [4, 4, 1, 1]);
        ctx.fill();
        ctx.stroke();

        // Nozzle Hole & Spray Sparkle
        const nozzleX = isRTL ? -8 : 8;
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(nozzleX, -38 + pressOffset, 1.8, 0, Math.PI * 2);
        ctx.fill();

        if (isAtomizerPressed) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
          ctx.beginPath();
          ctx.arc(nozzleX, -38 + pressOffset, 8, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();

        // 2. Draw Target Anatomy: Wrist / Arm / Skin Barrier
        ctx.save();
        ctx.translate(skinX, skinY);

        // Skin Tone Gradient (Warm organic tone)
        const skinGrad = ctx.createLinearGradient(-40, 0, 40, 0);
        skinGrad.addColorStop(0, '#e29d78');
        skinGrad.addColorStop(0.5, '#f4b896');
        skinGrad.addColorStop(1, '#cb835d');

        // Arm / Wrist Column
        ctx.fillStyle = skinGrad;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(-30, -75, 60, 150, 20);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Subcutaneous Pulse Wave (Radial pulsation)
        const pulseCycle = (Date.now() / 600) % 1;
        const pulseAlpha = Math.max(0, 1 - pulseCycle);
        ctx.strokeStyle = `rgba(239, 68, 68, ${pulseAlpha * 0.45})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 12 + pulseCycle * 28, 0, Math.PI * 2);
        ctx.stroke();

        // Pulse Center point (Artery)
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Skin Surface Temperature Heat Shimmer
        if (skinTemp > 36.5) {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.3)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 22, -Math.PI * 0.4, Math.PI * 0.4);
          ctx.stroke();
        }

        // Wet Oil Film Glistening on Skin
        const wetSheenAlpha = kinetics.relativeOilPresenceIndexPct / 100;
        if (wetSheenAlpha > 0.05) {
          ctx.fillStyle = `rgba(245, 158, 11, ${wetSheenAlpha * 0.35})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, 26, 45, 0, 0, Math.PI * 2);
          ctx.fill();

          // Specular highlights
          ctx.fillStyle = `rgba(255, 255, 255, ${wetSheenAlpha * 0.4})`;
          ctx.beginPath();
          ctx.ellipse(-6, -10, 4, 8, Math.PI * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        // 3. Update & Draw Particles in Flight + Landing
        const currentParticles = particlesRef.current;
        const remainingParticles: SprayParticle[] = [];

        for (let i = 0; i < currentParticles.length; i++) {
          const p = currentParticles[i];
          p.life++;

          // Animation update
          if (!p.landed) {
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.985; // Air drag
            p.vy += 0.04;  // Slight gravity

            // Collision check with skin surface
            const distToSkin = Math.hypot(p.x - skinX, p.y - skinY);
            if (distToSkin < 38) {
              p.landed = true;
              p.vx = 0;
              p.vy = 0;
              // Stick to skin surface with small random offset
              p.x = skinX + (Math.random() - 0.5) * 28;
              p.y = skinY + (Math.random() - 0.5) * 65;
            }
          } else {
            // Once landed, display particles fade according to the generic animation timeline.
            // Alcohol flashes off very fast
            if (p.tier === 'alcohol') {
              p.alpha -= 0.04;
            } else if (p.tier === 'top') {
              // Top-tier particles rise as a visual effect; no evaporation is simulated.
              p.y -= 0.4 * (skinTemp / 36.5);
              p.x += (Math.random() - 0.5) * 0.6;
              p.alpha -= 0.008;
            } else if (p.tier === 'heart') {
              p.y -= 0.25 * (skinTemp / 36.5);
              p.alpha -= 0.004;
            } else {
              // Base notes anchor firmly and linger
              p.alpha -= 0.0015;
            }
          }

          if (p.life < p.maxLife * 3 && p.alpha > 0.02) {
            remainingParticles.push(p);

            // Render Particle
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));

            if (p.tier === 'alcohol') {
              ctx.fillStyle = '#67e8f9'; // Translucent cyan/white
              ctx.shadowColor = '#38bdf8';
              ctx.shadowBlur = 4;
            } else if (p.tier === 'top') {
              ctx.fillStyle = '#fde047'; // Radiant gold/citrus
              ctx.shadowColor = '#eab308';
              ctx.shadowBlur = 6;
            } else if (p.tier === 'heart') {
              ctx.fillStyle = '#f43f5e'; // Rose / warm spice
              ctx.shadowColor = '#fb7185';
              ctx.shadowBlur = 5;
            } else {
              ctx.fillStyle = '#d97706'; // Rich amber/wood base
              ctx.shadowColor = '#b45309';
              ctx.shadowBlur = 6;
            }

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        particlesRef.current = remainingParticles;

        // 4. Relative-index plume visualization; not an evaporation measurement.
        const plumeAlpha = (kinetics.relativeEvaporationActivityIndexPct / 100) * 0.45;
        if (plumeAlpha > 0.02) {
          ctx.save();
          const vaporGrad = ctx.createRadialGradient(skinX, skinY - 30, 5, skinX, skinY - 80, 75);
          if (kinetics.dominantTier === 'top') {
            vaporGrad.addColorStop(0, `rgba(253, 224, 71, ${plumeAlpha})`);
            vaporGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          } else if (kinetics.dominantTier === 'heart') {
            vaporGrad.addColorStop(0, `rgba(244, 63, 94, ${plumeAlpha})`);
            vaporGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
          } else {
            vaporGrad.addColorStop(0, `rgba(217, 119, 6, ${plumeAlpha})`);
            vaporGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
          }
          ctx.fillStyle = vaporGrad;
          ctx.beginPath();
          ctx.ellipse(skinX, skinY - 60, 45, 70, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // -----------------------------------------------------------------------
      // VIEW MODE 2: ILLUSTRATIVE CLOSE-UP (NOT MICROSCOPIC OR TO SCALE)
      // -----------------------------------------------------------------------
      else if (activeView === 'micro') {
        const centerX = w / 2;
        const centerY = h * 0.65;

        // Stratum Corneum Cellular Matrix (Skin surface cross-section)
        ctx.fillStyle = '#292524';
        ctx.fillRect(0, centerY, w, h - centerY);

        // Cellular tile bricks
        ctx.strokeStyle = '#44403c';
        ctx.lineWidth = 1.5;
        for (let row = 0; row < 5; row++) {
          const y = centerY + row * 26;
          const offset = (row % 2) * 35;
          for (let x = -40; x < w + 40; x += 70) {
            ctx.strokeRect(x + offset, y, 68, 24);
          }
        }

        // Pores & Sebaceous lipid ducts
        const porePositions = [w * 0.25, w * 0.5, w * 0.75];
        porePositions.forEach((px) => {
          ctx.fillStyle = '#1c1917';
          ctx.beginPath();
          ctx.ellipse(px, centerY + 10, 16, 25, 0, 0, Math.PI * 2);
          ctx.fill();
        });

        // Lipidic Sebum Layer (Natural oils on skin)
        const lipidAlpha = Math.min(0.7, 0.25 + (kinetics.surfaceRetentionIndexPct / 100) * 0.45);
        ctx.fillStyle = `rgba(245, 158, 11, ${lipidAlpha})`;
        ctx.fillRect(0, centerY - 14, w, 14);

        // Decorative particles over a stylized surface; no molecular interaction is modeled.
        const moleculeCount = Math.round(kinetics.relativeOilPresenceIndexPct * 0.8);
        for (let i = 0; i < moleculeCount; i++) {
          const mx = (i * 37 + (currentMinutes * 3)) % (w - 40) + 20;
          const my = centerY - 6 + Math.sin(i * 1.5) * 8;

          // Base note fixatives anchor deepest
          if (i % 3 === 0) {
            ctx.fillStyle = '#d97706'; // Base fixative anchor
            ctx.beginPath();
            ctx.arc(mx, my + 4, 3.5, 0, Math.PI * 2);
            ctx.fill();
            // Anchor lock symbol
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 1;
            ctx.strokeRect(mx - 2, my + 2, 4, 4);
          } else if (i % 3 === 1) {
            ctx.fillStyle = '#f43f5e'; // Heart
            ctx.beginPath();
            ctx.arc(mx, my, 3, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#fde047'; // Top
            ctx.beginPath();
            ctx.arc(mx, my - 4, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Decorative particles rising through the illustrative scene.
        const escapingRate = Math.min(45, Math.round(kinetics.relativeEvaporationActivityIndexPct * 0.54));
        for (let j = 0; j < escapingRate; j++) {
          const ex = (j * 53 + (Date.now() / 30)) % w;
          const ey = centerY - 25 - ((Date.now() / 25 + j * 45) % (centerY - 40));
          ctx.fillStyle = kinetics.dominantTier === 'top' ? '#fde047' : kinetics.dominantTier === 'heart' ? '#f43f5e' : '#d97706';
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1.0;
        }

        // Label annotation in canvas
        ctx.fillStyle = '#f3f4f6';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          fmt(L('surface_index_canvas'), { v: kinetics.surfaceRetentionIndexPct }),
          centerX,
          centerY + 70
        );
      }

      // -----------------------------------------------------------------------
      // VIEW MODE 3: RELATIVE PROJECTION-INDEX VISUALIZATION
      // -----------------------------------------------------------------------
      else if (activeView === 'aura') {
        const centerX = w / 2;
        const centerY = h / 2;

        // Human Silhouette in Center
        ctx.fillStyle = '#44403c';
        ctx.beginPath();
        // Head
        ctx.arc(centerX, centerY - 32, 14, 0, Math.PI * 2);
        ctx.fill();
        // Torso
        ctx.beginPath();
        ctx.roundRect(centerX - 18, centerY - 14, 36, 65, [14, 14, 6, 6]);
        ctx.fill();

        // Radiating 3D bubbles scaled to the relative projection index.
        const radiusPixels = Math.min(w * 0.46, (kinetics.relativeProjectionIndexPct / 100) * w * 0.46);

        // Concentric Rings
        [0.35, 0.65, 1.0].forEach((ratio, idx) => {
          const r = radiusPixels * ratio;
          const auraGrad = ctx.createRadialGradient(centerX, centerY, r * 0.6, centerX, centerY, r);

          if (kinetics.dominantTier === 'top') {
            auraGrad.addColorStop(0, `rgba(253, 224, 71, ${0.15 / (idx + 1)})`);
            auraGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          } else if (kinetics.dominantTier === 'heart') {
            auraGrad.addColorStop(0, `rgba(244, 63, 94, ${0.18 / (idx + 1)})`);
            auraGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
          } else {
            auraGrad.addColorStop(0, `rgba(217, 119, 6, ${0.22 / (idx + 1)})`);
            auraGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
          }

          ctx.fillStyle = auraGrad;
          ctx.beginPath();
          ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = idx === 2 ? 'rgba(251, 191, 36, 0.4)' : 'rgba(255, 255, 255, 0.15)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        });

        // Relative display-index label
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${kinetics.relativeProjectionIndexPct}/100`, centerX, centerY - radiusPixels - 8);
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [activeView, currentMinutes, isAtomizerPressed, isRTL, kinetics, skinTemp, effectiveLang]);

  // Stage narrative texts
  const currentStageInfo =
    currentMinutes < 5
      ? { title: L('stage_flash_title'), desc: L('stage_flash_desc'), icon: Zap, color: 'text-amber-400 bg-amber-500/10 border-amber-500/30' }
      : currentMinutes < 120
      ? { title: L('stage_bloom_title'), desc: L('stage_bloom_desc'), icon: Sparkles, color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' }
      : { title: L('stage_base_title'), desc: L('stage_base_desc'), icon: Activity, color: 'text-amber-300 bg-amber-950/40 border-amber-800/40' };

  return (
    <div className="bg-stone-950 text-white rounded-3xl border border-amber-500/30 shadow-2xl overflow-hidden space-y-6 p-5 sm:p-7 relative font-sans">
      
      {/* Background ambient light */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header bar */}
      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold">
            <Atom className="w-3.5 h-3.5 animate-spin" />
            <span>{L('sim_badge')}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black font-serif-luxury text-white tracking-wide">
            {L('sim_title')}
          </h3>
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            {L('sim_desc')}
          </p>
        </div>

        {/* View Perspective Switcher & Audio Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-stone-900 border border-stone-800 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setActiveView('panoramic')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'panoramic' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{L('view_panoramic')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('micro')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'micro' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{L('view_micro')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('aura')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'aura' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              <span>{L('view_aura')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              soundEnabled ? 'bg-amber-500/20 border-amber-400/40 text-amber-300' : 'bg-stone-900 border-stone-800 text-stone-500'
            }`}
            title={L('sound_toggle')}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Interactive Stage: Simulation Canvas */}
      <div className="relative rounded-2xl overflow-hidden border border-amber-500/25 bg-stone-950 shadow-inner">
        <canvas
          ref={canvasRef}
          width={840}
          height={340}
          className="w-full h-[280px] sm:h-[340px] block cursor-crosshair"
          onClick={triggerSprayBurst}
        />

        {/* Floating Direct Spray Action HUD */}
        <div className="absolute top-4 start-4 flex flex-wrap items-center gap-2.5 z-20">
          <button
            type="button"
            onClick={triggerSprayBurst}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/30 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Wind className="w-4 h-4 animate-pulse" />
            <span>{L('btn_spray')}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsContinuous(!isContinuous)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
              isContinuous
                ? 'bg-rose-600 text-white border-rose-400 shadow-md shadow-rose-600/30 animate-pulse'
                : 'bg-stone-900/80 hover:bg-stone-800 text-stone-200 border-stone-700'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>{L('btn_continuous')}</span>
          </button>

          <span className="text-[11px] font-mono-numbers px-2.5 py-1 rounded-lg bg-black/60 border border-white/10 text-stone-300">
            {fmt(L('sprays_applied_tpl'), { n: sprayCount })}
          </span>
        </div>

        {/* Floating Anatomical Pulse Point Selector */}
        <div className="absolute bottom-4 start-4 flex items-center gap-1.5 z-20 bg-black/70 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/10 text-[11px]">
          <span className="text-stone-400 font-semibold">{L('skin_temp_lbl')}</span>
          <button
            type="button"
            onClick={() => setPulsePoint('wrist')}
            className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
              pulsePoint === 'wrist' ? 'bg-amber-600 text-white font-bold' : 'text-stone-300 hover:bg-white/10'
            }`}
          >
            {L('target_wrist')}
          </button>
          <button
            type="button"
            onClick={() => setPulsePoint('neck')}
            className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
              pulsePoint === 'neck' ? 'bg-amber-600 text-white font-bold' : 'text-stone-300 hover:bg-white/10'
            }`}
          >
            {L('target_neck')}
          </button>
          <button
            type="button"
            onClick={() => setPulsePoint('elbow')}
            className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
              pulsePoint === 'elbow' ? 'bg-amber-600 text-white font-bold' : 'text-stone-300 hover:bg-white/10'
            }`}
          >
            {L('target_elbow')}
          </button>
        </div>

        {/* Floating Skin Temperature Slider */}
        <div className="absolute bottom-4 end-4 flex items-center gap-2 z-20 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 text-[11px]">
          <Thermometer className="w-3.5 h-3.5 text-rose-400" />
          <span className="font-mono-numbers font-bold text-amber-300">{skinTemp.toFixed(1)}°C</span>
          <input
            type="range"
            min="33"
            max="39"
            step="0.5"
            value={skinTemp}
            onChange={(e) => setSkinTemp(parseFloat(e.target.value))}
            className="w-16 accent-amber-500 cursor-pointer h-1.5 bg-stone-700 rounded-lg"
          />
        </div>
      </div>

      {/* Generic model outputs are presented as indices, not measured physical values. */}
      <p className="mb-3 rounded-xl border border-amber-900/60 bg-amber-950/30 px-3 py-2 text-[11px] leading-relaxed text-amber-200" role="note">
        {L('model_caveat')}
      </p>

      {/* Relative model-index dashboard */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        
        {/* Metric 1: Illustrative carrier-phase index */}
        <div className="bg-stone-900/90 p-3.5 rounded-2xl border border-stone-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-stone-400">
            <span>{L('telemetry_alcohol_flash')}</span>
            <Droplets className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="font-mono-numbers text-xl font-bold text-cyan-300">
            {kinetics.carrierPhaseIndexPct}/100
          </div>
          <div className="w-full bg-stone-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-cyan-400 h-full transition-all duration-300"
              style={{ width: `${kinetics.carrierPhaseIndexPct}%` }}
            />
          </div>
          <span className="text-[10px] text-stone-500 block">
            {L('relative_index_note')}
          </span>
        </div>

        {/* Metric 2: Relative oil-presence index */}
        <div className="bg-stone-900/90 p-3.5 rounded-2xl border border-stone-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-stone-400">
            <span>{L('telemetry_skin_oil')}</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="font-mono-numbers text-xl font-bold text-amber-300">
            {kinetics.relativeOilPresenceIndexPct}/100
          </div>
          <div className="w-full bg-stone-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-amber-500 h-full transition-all duration-300"
              style={{ width: `${kinetics.relativeOilPresenceIndexPct}%` }}
            />
          </div>
          <span className="text-[10px] text-stone-500 block">
            {L('relative_index_note')}
          </span>
        </div>

        {/* Metric 3: Relative evaporation-activity index */}
        <div className="bg-stone-900/90 p-3.5 rounded-2xl border border-stone-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-stone-400">
            <span>{L('telemetry_evap_rate')}</span>
            <Wind className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="font-mono-numbers text-xl font-bold text-rose-300">
            {kinetics.relativeEvaporationActivityIndexPct}/100
          </div>
          <div className="w-full bg-stone-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-rose-500 h-full transition-all duration-300"
              style={{ width: `${kinetics.relativeEvaporationActivityIndexPct}%` }}
            />
          </div>
          <span className="text-[10px] text-stone-500 block">
            {kinetics.relativeEvaporationActivityIndexPct >= 60 ? L('relative_level_high') : kinetics.relativeEvaporationActivityIndexPct >= 30 ? L('relative_level_medium') : L('relative_level_low')}
          </span>
        </div>

        {/* Metric 4: Relative projection index */}
        <div className="bg-stone-900/90 p-3.5 rounded-2xl border border-stone-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-stone-400">
            <span>{L('telemetry_sillage')}</span>
            <Waves className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="font-mono-numbers text-xl font-bold text-amber-400">
            {kinetics.relativeProjectionIndexPct}/100
          </div>
          <div className="w-full bg-stone-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-amber-500 to-amber-700 h-full transition-all duration-300"
              style={{ width: `${kinetics.relativeProjectionIndexPct}%` }}
            />
          </div>
          <span className="text-[10px] text-stone-500 block">
            {kinetics.relativeProjectionIndexPct >= 65 ? L('relative_level_high') : kinetics.relativeProjectionIndexPct >= 30 ? L('relative_level_medium') : L('relative_level_low')}
          </span>
        </div>

        {/* Metric 5: Active Vapor Dominance */}
        <div className="bg-stone-900/90 p-3.5 rounded-2xl border border-stone-800 space-y-1.5 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-[11px] text-stone-400">
            <span>{L('relative_tier_mix')}</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          </div>
          <div className="font-mono-numbers text-base font-bold text-white flex items-center gap-1.5">
            <span
              className={`w-3 h-3 rounded-full shrink-0 ${
                kinetics.dominantTier === 'top'
                  ? 'bg-yellow-400 shadow-md shadow-yellow-400/50'
                  : kinetics.dominantTier === 'heart'
                  ? 'bg-rose-500 shadow-md shadow-rose-500/50'
                  : 'bg-amber-600 shadow-md shadow-amber-600/50'
              }`}
            />
            <span className="truncate">
              {kinetics.dominantTier === 'top'
                ? uiLabel('tier_top', effectiveLang)
                : kinetics.dominantTier === 'heart'
                ? uiLabel('tier_heart', effectiveLang)
                : uiLabel('tier_base', effectiveLang)}
            </span>
          </div>
          <div className="text-[10px] text-stone-400 font-mono-numbers pt-1 flex justify-between">
            <span>T:{kinetics.relativeTierMix.topPct}/100</span>
            <span>H:{kinetics.relativeTierMix.heartPct}/100</span>
            <span>B:{kinetics.relativeTierMix.basePct}/100</span>
          </div>
          <span className="text-[10px] text-stone-500 block">{L('relative_index_note')}</span>
        </div>

      </div>

      {/* Interactive Timeline Scrubber & Controller */}
      <div className="bg-stone-900/90 p-4 sm:p-5 rounded-2xl border border-stone-800 space-y-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
          <span className="font-bold text-stone-200 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-500" />
            <span>{L('timeline_lbl')}</span>
            <span className="text-amber-400 font-mono-numbers font-bold text-sm bg-black/60 px-2.5 py-0.5 rounded-lg border border-amber-500/30">
              {currentMinutes < 60
                ? fmt(L('mins_tpl'), { m: currentMinutes })
                : fmt(L('hours_mins_tpl'), { h: Math.floor(currentMinutes / 60), m: currentMinutes % 60 })}
            </span>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold transition-all cursor-pointer flex items-center gap-1 text-xs"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? L('pause') : L('play')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentMinutes(0);
              }}
              className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors cursor-pointer border border-stone-700"
              title={L('reset')}
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <select
              value={playbackSpeed}
              onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
              className="px-2 py-1 bg-stone-800 border border-stone-700 rounded-lg text-xs font-mono-numbers text-stone-200 focus:outline-none"
            >
              <option value={1}>1x</option>
              <option value={2}>2x</option>
              <option value={5}>5x</option>
              <option value={15}>15x {L('fast')}</option>
            </select>
          </div>
        </div>

        {/* Range Scrubber */}
        <div className="space-y-1">
          <input
            type="range"
            aria-label={L('timeline_lbl')}
            min="0"
            max="720"
            step="5"
            value={currentMinutes}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentMinutes(Number(e.target.value));
            }}
            className="w-full accent-amber-500 cursor-pointer h-2 bg-stone-800 rounded-lg appearance-none"
          />
          <div className="flex justify-between text-[10px] text-stone-400 font-mono-numbers">
            <span>{L('timeline_start')}</span>
            <span>{L('timeline_top')}</span>
            <span>{L('timeline_heart')}</span>
            <span>{L('timeline_heart_base')}</span>
            <span>{L('timeline_base')}</span>
            <span>{L('timeline_later')}</span>
          </div>
          <p className="text-[9px] leading-relaxed text-stone-500">{L('timeline_note')}</p>
        </div>

        {/* Quick Jump Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
          {[
            { m: 0, label: L('timeline_start') },
            { m: 15, label: L('timeline_top') },
            { m: 60, label: L('timeline_heart') },
            { m: 180, label: L('timeline_heart_base') },
            { m: 480, label: L('timeline_base') },
            { m: 720, label: L('timeline_later') },
          ].map((preset) => (
            <button
              key={preset.m}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentMinutes(preset.m);
              }}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-medium text-center transition-all cursor-pointer truncate border ${
                Math.abs(currentMinutes - preset.m) < 15
                  ? 'bg-amber-600 text-white font-bold border-amber-400 shadow-sm'
                  : 'bg-stone-950/60 border-stone-800 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stage Narrative Callout Card */}
      <div className={`p-4 rounded-2xl border ${currentStageInfo.color} space-y-2`}>
        <div className="flex items-center gap-2">
          <currentStageInfo.icon className="w-4 h-4 shrink-0" />
          <h4 className="font-bold text-sm font-serif-luxury text-white">
            {currentStageInfo.title}
          </h4>
        </div>
        <p className="text-xs text-stone-200 leading-relaxed font-sans">
          {currentStageInfo.desc}
        </p>
      </div>

      {/* Entered tier labels, not measured volatility data */}
      <div className="p-3.5 bg-stone-900/60 rounded-xl border border-stone-800/80 text-[11px] space-y-1.5 text-stone-400">
        <div className="font-semibold text-stone-300 mb-1 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-amber-400" />
          <span>{L('tier_legend')}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 shrink-0" />
            <span>{L('legend_top')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
            <span>{L('legend_heart')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0" />
            <span>{L('legend_base')}</span>
          </div>
        </div>
      </div>

    </div>
  );
};
