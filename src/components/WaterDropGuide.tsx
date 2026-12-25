import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, Droplets, Globe, Play, Square } from 'lucide-react';
import type { SupportedLanguage } from '../types/i18n';
import { SUPPORTED_LANGUAGES } from '../types/i18n';
import { loc, pickArEn, type LText } from '../لغات/localize';
import { isRTL } from '../لغات/localizedContent';
import { readAloud } from '../utils/readAloud';

/**
 * «نقطة المية»: a river of flowing particles that gathers into one droplet at the centre of the home page —
 * and the droplet explains the site out loud, in a human voice, in the visitor's language.
 *
 * The visual is an original canvas interpretation of a flowing particle river (particles pinch together at
 * the centre and bloom into the droplet). The voice is the site's own human voice (src/utils/readAloud.ts →
 * src/utils/humanVoice.ts): recorded clips and the voice server, honouring the visitor's saved voice choice.
 * When the human voice cannot play, the written tour stays on screen and the visitor is told why.
 *
 * Chapters carry real scripts for the site's main languages; any other language is narrated in English
 * (with a note), because the tour text itself has not been written in it yet.
 */

interface GuideChapter {
  id: string;
  title: LText;
  scripts: Partial<Record<SupportedLanguage, string>>;
}

const CHAPTERS: GuideChapter[] = [
  {
    id: 'welcome',
    title: {
      ar: 'أهلاً بيك في شام', en: 'Welcome to Sham', fr: 'Bienvenue chez Sham', es: 'Bienvenida a Sham', it: 'Benvenuto in Sham',
      de: 'Willkommen bei Sham', ru: 'Добро пожаловать в Sham', zh: '欢迎来到 Sham', tr: "Sham'a hoş geldiniz", fa: 'به شام خوش آمدید',
      hi: 'Sham में स्वागत है', pt: 'Bem-vindo ao Sham', ja: 'Shamへようこそ', ko: 'Sham에 오신 것을 환영합니다', id: 'Selamat datang di Sham',
    },
    scripts: {
      ar: 'أهلاً بيك في شام بيرفيوم. أنا نقطة المية، ودليلك الصوتي جوّه الموقع. هنا هتلاقي أدوات مجانية تساعدك تحسب تركيبة عطرك أو كريمك قبل ما تمزجها، خطوة بخطوة وبكل بساطة.',
      en: "Welcome to Sham Perfume. I'm the water droplet, your voice guide inside the site. Here you'll find free tools to work out your perfume or cream formula before you mix it — step by step, simply.",
      fr: 'Bienvenue chez Sham Perfume. Je suis la goutte d’eau, votre guide vocal dans le site. Vous y trouverez des outils gratuits pour calculer votre formule de parfum ou de crème avant de la mélanger, étape par étape.',
      es: 'Bienvenido a Sham Perfume. Soy la gota de agua, tu guía de voz dentro del sitio. Aquí encontrarás herramientas gratuitas para calcular la fórmula de tu perfume o tu crema antes de mezclarla, paso a paso.',
      it: 'Benvenuto in Sham Perfume. Sono la goccia d’acqua, la tua guida vocale nel sito. Qui trovi strumenti gratuiti per calcolare la formula del tuo profumo o della tua crema prima di mescolarli, passo dopo passo.',
      de: 'Willkommen bei Sham Perfume. Ich bin der Wassertropfen, Ihr Sprachführer auf der Seite. Hier finden Sie kostenlose Werkzeuge, um Ihre Parfüm- oder Cremeformel zu berechnen, bevor Sie sie mischen — Schritt für Schritt.',
      ru: 'Добро пожаловать в Sham Perfume. Я — капля воды, ваш голосовой гид на сайте. Здесь вы найдёте бесплатные инструменты, чтобы рассчитать формулу духов или крема перед смешиванием — шаг за шагом.',
      zh: '欢迎来到 Sham Perfume。我是水滴，是这个网站里的语音向导。在这里，你可以找到免费工具，在调配前计算香水或面霜的配方——一步一步，简单轻松。',
      tr: "Sham Perfume'a hoş geldiniz. Ben su damlasıyım, sitedeki sesli rehberiniz. Burada parfümünüzün veya kreminizin formülünü karıştırmadan önce hesaplamanıza yarayan ücretsiz araçları adım adım bulursunuz.",
      fa: 'به شام پرفیوم خوش آمدید. من قطره آب هستم، راهنمای صوتی شما در سایت. اینجا ابزارهای رایگانی پیدا می‌کنید تا پیش از ترکیب، فرمول عطر یا کرم خود را گام‌به‌گام حساب کنید.',
      hi: 'Sham Perfume में आपका स्वागत है। मैं पानी की बूंद हूँ, आपकी आवाज़ मार्गदर्शिका। यहाँ आपको मिलाने से पहले अपने परफ्यूम या क्रीम का फ़ॉर्मूला चरणबद्ध तरीक़े से निकालने के मुफ़्त उपकरण मिलेंगे।',
      pt: 'Bem-vindo ao Sham Perfume. Sou a gota de água, o seu guia de voz dentro do site. Aqui você encontra ferramentas gratuitas para calcular a fórmula do seu perfume ou creme antes de misturar — passo a passo, com simplicidade.',
      ja: 'Sham Perfumeへようこそ。私は水滴、このサイトの音声ガイドです。ここでは、混ぜる前に香水やクリームの配合を段階的に計算できる無料ツールが見つかります。',
      ko: 'Sham Perfume에 오신 것을 환영합니다. 저는 물방울, 이 사이트의 음성 가이드입니다. 여기에서는 섞기 전에 향수나 크림의 배합을 단계별로 계산할 수 있는 무료 도구를 찾을 수 있습니다.',
      id: 'Selamat datang di Sham Perfume. Saya adalah tetesan air, panduan suara Anda di dalam situs. Di sini Anda akan menemukan alat gratis untuk menghitung formula parfum atau krim Anda sebelum mencampurnya, langkah demi langkah.',
    },
  },
  {
    id: 'perfume',
    title: {
      ar: 'مسار العطور', en: 'The perfume path', fr: 'Le parcours parfums', es: 'La ruta de perfumes', it: 'Il percorso profumi',
      de: 'Der Parfüm-Weg', ru: 'Путь духов', zh: '香水之路', tr: 'Parfüm yolu', fa: 'مسیر عطرها',
      hi: 'परफ्यूम पथ', pt: 'A rota dos perfumes', ja: '香水のルート', ko: '향수 코스', id: 'Jalur parfum',
    },
    scripts: {
      ar: 'لو بتحب العطور، ابدأ من مسار العطور. هتلاقي حاسبة تركيب تحسب لك كمية الزيت والكحول والمثبت بالميزان، وهرم عطري يرتب النوتات العليا والقلب والقاعدة، وخطوات واضحة من أول اختيار الروائح لحد التكلفة.',
      en: "If you love perfume, start with the perfume path. You'll find a formulation calculator that weighs the oil, alcohol and fixative, a fragrance pyramid that arranges the top, heart and base notes, and clear steps from choosing scents to the final cost.",
      fr: 'Si vous aimez les parfums, commencez par le parcours parfums. Vous y trouverez un calculateur qui dose l’huile, l’alcool et le fixateur, une pyramide olfactive qui ordonne les notes de tête, de cœur et de fond, et des étapes claires jusqu’au coût final.',
      es: 'Si te gustan los perfumes, empieza por la ruta de perfumes. Encontrarás una calculadora que mide el aceite, el alcohol y el fijador, una pirámide olfativa que ordena las notas de salida, corazón y fondo, y pasos claros hasta el coste final.',
      it: 'Se ami i profumi, inizia dal percorso profumi. Troverai un calcolatore che dosa olio, alcol e fissativo, una piramide olfattiva che ordina le note di testa, cuore e fondo, e passaggi chiari fino al costo finale.',
      de: 'Wenn Sie Parfüm lieben, beginnen Sie mit dem Parfüm-Weg. Dort finden Sie einen Rechner, der Öl, Alkohol und Fixateur abwiegt, eine Duftpyramide für Kopf-, Herz- und Basisnoten sowie klare Schritte bis zu den Kosten.',
      ru: 'Если вы любите духи, начните с пути духов. Здесь есть калькулятор, который взвешивает масло, спирт и фиксатор, ольфакторная пирамида с верхними, сердцем и базой, и понятные шаги до итоговой стоимости.',
      zh: '如果你喜欢香水，就从香水之路开始。这里有计算器，帮你称量精油、酒精和定香剂；有嗅觉金字塔，安排前调、中调和后调；还有从选香到成本的清晰步骤。',
      tr: 'Parfüm seviyorsanız parfüm yolundan başlayın. Yağı, alkolü ve sabitleyiciyi tartan bir hesaplayıcı, üst, kalp ve dip notalarını düzenleyen bir koku piramidi ve kokuları seçmekten maliyete kadar net adımlar bulursunuz.',
      fa: 'اگر عطر دوست دارید، از مسیر عطرها شروع کنید. اینجا ماشین‌حسابی هست که مقدار روغن، الکل و تثبیت‌کننده را می‌سنجد، هرم بویایی که نت‌های بالا، میانی و پایه را مرتب می‌کند، و گام‌های روشنی از انتخاب رایحه تا هزینه نهایی.',
      hi: 'अगर आपको परफ्यूम पसंद है, तो परफ्यूम पथ से शुरुआत करें। आपको तेल, अल्कोहल और फ़िक्सेटिव तौलने वाला कैलकुलेटर, ऊपरी, मध्य और आधार नोट्स सजाने वाला सुगंध पिरामिड, और खुशबू चुनने से लेकर अंतिम लागत तक स्पष्ट चरण मिलेंगे।',
      pt: 'Se você gosta de perfumes, comece pela rota dos perfumes. Você encontrará uma calculadora que pesa o óleo, o álcool e o fixador, uma pirâmide olfativa que organiza as notas de saída, coração e fundo, e passos claros até o custo final.',
      ja: '香水がお好きなら、香水のルートから始めてみてください。オイル、アルコール、固定剤を量る計算ツール、トップ・ミドル・ベースノートを並べるフレグランスピラミッド、そして香り選びからコストまでの明確なステップが見つかります。',
      ko: '향수를 좋아하신다면 향수 코스부터 시작해 보세요. 오일, 알코올, 고정제를 계량하는 계산기, 탑·하트·베이스 노트를 정리하는 향 피라미드, 그리고 향 선택부터 최종 비용까지의 명확한 단계를 찾을 수 있습니다.',
      id: 'Jika Anda menyukai parfum, mulailah dari jalur parfum. Anda akan menemukan kalkulator yang menimbang minyak, alkohol, dan fiksatif, piramida aroma yang menyusun nada atas, tengah, dan dasar, serta langkah-langkah jelas hingga biaya akhir.',
    },
  },
  {
    id: 'cosmetics',
    title: {
      ar: 'معمل مستحضرات التجميل', en: 'The cosmetics lab', fr: 'Le laboratoire cosmétique', es: 'El laboratorio de cosmética', it: 'Il laboratorio cosmetici',
      de: 'Das Kosmetiklabor', ru: 'Лаборатория косметики', zh: '化妆品实验室', tr: 'Kozmetik laboratuvarı', fa: 'آزمایشگاه لوازم آرایشی',
      hi: 'कॉस्मेटिक्स लैब', pt: 'O laboratório de cosméticos', ja: 'コスメティクスの実験室', ko: '코스메틱 실험실', id: 'Laboratorium kosmetik',
    },
    scripts: {
      ar: 'ومسار مستحضرات التجميل للي بيحب يطوّر كريماته وسيروماته بنفسه. هتلاقي مساحة عمل تحسب النسب والأوزان، وملاحظات لكل مكوّن، وتنبيهات مهمة تراجعها قبل أي تجربة. كل النتائج هنا للتعلم والاسترشاد، وراجع دايمًا بيانات السلامة قبل التصنيع.',
      en: "And the cosmetics path is for those who love developing their own creams and serums. You'll find a workbench that calculates ratios and weights, notes for every ingredient, and important warnings to review before any experiment. Every result here is for learning and guidance — always check the safety data before making anything.",
      fr: 'Et le parcours cosmétique est pour celles et ceux qui aiment développer leurs propres crèmes et sérums. Vous y trouverez un atelier qui calcule proportions et poids, des notes pour chaque ingrédient, et des avertissements importants à vérifier avant toute expérience. Tous les résultats servent à apprendre et à s’orienter — vérifiez toujours les données de sécurité avant de fabriquer.',
      es: 'Y la ruta de cosmética es para quienes disfrutan creando sus propias cremas y sérums. Encontrarás un banco de trabajo que calcula proporciones y pesos, notas para cada ingrediente y avisos importantes que revisar antes de experimentar. Todos los resultados son para aprender y orientarse: revisa siempre los datos de seguridad antes de elaborar.',
      it: 'E il percorso cosmetici è per chi ama creare le proprie creme e i propri sieri. Troverai un banco di lavoro che calcola proporzioni e pesi, note per ogni ingrediente e avvertenze importanti da controllare prima di ogni prova. Tutti i risultati servono per imparare e orientarsi: controlla sempre i dati di sicurezza prima di preparare qualsiasi cosa.',
      de: 'Und der Kosmetik-Weg ist für alle, die ihre eigenen Cremes und Seren entwickeln. Sie finden eine Werkbank, die Verhältnisse und Gewichte berechnet, Hinweise zu jeder Zutat und wichtige Warnungen, die Sie vor jedem Versuch prüfen sollten. Alle Ergebnisse dienen zum Lernen und zur Orientierung — prüfen Sie vor der Herstellung immer die Sicherheitsdaten.',
      ru: 'А путь косметики — для тех, кто любит создавать свои кремы и сыворотки. Здесь есть рабочее место, которое считает пропорции и вес, заметки по каждому ингредиенту и важные предупреждения перед любым экспериментом. Все результаты — для обучения и ориентира: всегда проверяйте данные безопасности перед изготовлением.',
      zh: '化妆品之路适合喜欢自己调制面霜和精油的人。这里有计算比例和重量的工作台、每种原料的说明，以及实验前需要检查的重要提醒。这里所有结果都用于学习和参考——制作前请务必查看安全数据表。',
      tr: 'Kozmetik yolu, kendi kremlerini ve serumlarını geliştirmeyi sevenler içindir. Oranları ve ağırlıkları hesaplayan bir çalışma tezgâhı, her içerik için notlar ve herhangi bir denemeden önce gözden geçirmeniz gereken önemli uyarılar bulursunuz. Buradaki tüm sonuçlar öğrenmek ve yol göstermek içindir — bir şey yapmadan önce güvenlik verilerini her zaman kontrol edin.',
      fa: 'و مسیر لوازم آرایشی برای کسانی است که دوست دارند کرم و سرم خودشان را بسازند. اینجا میز کاری هست که نسبت‌ها و وزن‌ها را حساب می‌کند، برای هر ماده یادداشت دارد، و هشدارهای مهمی که پیش از هر آزمایشی باید بررسی کنید. همه نتایج برای یادگیری و راهنمایی است — پیش از ساخت، همیشه داده‌های ایمنی را بررسی کنید.',
      hi: 'और कॉस्मेटिक्स पथ उन लोगों के लिए है जो अपने क्रेम और सीरम ख़ुद बनाना पसंद करते हैं। आपको अनुपात और वजन गिनने वाला वर्कबेंच, हर सामग्री के नोट्स, और कोई भी प्रयोग करने से पहले जांचने योग्य महत्वपूर्ण चेतावनियाँ मिलेंगी। यहाँ के सभी परिणाम सीखने और मार्गदर्शन के लिए हैं — बनाने से पहले सुरक्षा डेटा ज़रूर जांचें।',
      pt: 'E a rota de cosméticos é para quem gosta de desenvolver as próprias cremas e séruns. Você encontrará uma bancada que calcula proporções e pesos, notas para cada ingrediente e avisos importantes para revisar antes de qualquer experimento. Todos os resultados servem para aprender e se orientar — verifique sempre os dados de segurança antes de produzir.',
      ja: 'コスメティクスのルートは、自分のクリームやセラムを作るのが好きな人のためのものです。比率と重さを計算するワークベンチ、各成分のノート、そして実験前に確認すべき重要な警告が見つかります。ここの結果はすべて学習と指針のためのものです — 製造前に必ず安全データをご確認ください。',
      ko: '코스메틱 코스는 자신만의 크림과 세럼을 만드는 것을 좋아하는 분들을 위한 것입니다. 비율과 무게를 계산하는 작업대, 각 성분별 노트, 그리고 실험 전에 확인해야 할 중요한 경고가 있습니다. 이곳의 모든 결과는 학습과 안내를 위한 것입니다 — 만들기 전에 항상 안전 데이터를 확인하세요.',
      id: 'Dan jalur kosmetik adalah untuk mereka yang suka mengembangkan krim dan serum mereka sendiri. Anda akan menemukan meja kerja yang menghitung rasio dan berat, catatan untuk setiap bahan, dan peringatan penting yang perlu ditinjau sebelum bereksperimen. Semua hasil di sini untuk belajar dan panduan — selalu periksa data keselamatan sebelum membuat apa pun.',
    },
  },
  {
    id: 'shaheen',
    title: {
      ar: 'اسأل الخبير شاهين', en: 'Ask Master Shaheen', fr: 'Demandez à Maître Shaheen', es: 'Pregunta al Maestro Shaheen', it: 'Chiedi al Maestro Shaheen',
      de: 'Fragen Sie Meister Shaheen', ru: 'Спросите Мастера Шахина', zh: '咨询 Shaheen 大师', tr: "Usta Shaheen'e sor", fa: 'از استاد شاهین بپرسید',
      hi: 'मास्टर Shaheen से पूछें', pt: 'Pergunte ao Mestre Shaheen', ja: 'Shaheenマスターに聞く', ko: 'Shaheen 마스터에게 묻기', id: 'Tanya Master Shaheen',
    },
    scripts: {
      ar: 'وفي أي وقت تحتار، اسأل الخبير شاهين من مساحة العمل. هو بيجاوب بلغتك ولهجتك، وبيساعدك تكمّل تركيبتك خطوة بخطوة. وكل الأدوات هنا مجانية وبتشتغل على جهازك. يلا نبدأ؟ اختار مسارك وجرّب أول حساب دلوقتي.',
      en: "And whenever you're unsure, ask Master Shaheen in the workspace. He answers in your language and dialect, and helps you complete your formula step by step. Every tool here is free and runs on your device. Shall we begin? Choose your path and try your first calculation now.",
      fr: 'Et quand vous hésitez, demandez à Maître Shaheen dans l’espace de travail. Il répond dans votre langue et votre dialecte, et vous aide à terminer votre formule étape par étape. Tous les outils ici sont gratuits et fonctionnent sur votre appareil. On commence ? Choisissez votre parcours et essayez votre premier calcul.',
      es: 'Y cuando dudes, pregunta al Maestro Shaheen en el espacio de trabajo. Responde en tu idioma y tu dialecto, y te ayuda a completar tu fórmula paso a paso. Todas las herramientas aquí son gratuitas y funcionan en tu dispositivo. ¿Empezamos? Elige tu ruta y prueba tu primer cálculo ahora.',
      it: 'E quando hai un dubbio, chiedi al Maestro Shaheen nello spazio di lavoro. Risponde nella tua lingua e nel tuo dialetto e ti aiuta a completare la tua formula passo dopo passo. Tutti gli strumenti qui sono gratuiti e funzionano sul tuo dispositivo. Cominciamo? Scegli il tuo percorso e prova il tuo primo calcolo.',
      de: 'Und wenn Sie unsicher sind, fragen Sie Meister Shaheen im Arbeitsbereich. Er antwortet in Ihrer Sprache und Ihrem Dialekt und hilft Ihnen, Ihre Formel Schritt für Schritt zu vollenden. Alle Werkzeuge hier sind kostenlos und laufen auf Ihrem Gerät. Fangen wir an? Wählen Sie Ihren Weg und versuchen Sie Ihre erste Berechnung.',
      ru: 'А в любой момент сомнения спросите Мастера Шахина в рабочем пространстве. Он отвечает на вашем языке и диалекте и помогает шаг за шагом завершить вашу формулу. Все инструменты здесь бесплатны и работают на вашем устройстве. Начнём? Выберите свой путь и попробуйте первый расчёт.',
      zh: '当你不确定时，可以在工作区咨询 Shaheen 大师。他会用你的语言和方言回答，帮你一步步完成配方。这里所有工具都是免费的，并且在你的设备上运行。我们开始吧？选择你的路径，试试第一次计算。',
      tr: "Ve ne zaman emin olmazsanız çalışma alanında Usta Shaheen'e sorun. Sizin dilinizde ve lehçenizde cevap verir ve formülünüzü adım adım tamamlamanıza yardımcı olur. Buradaki tüm araçlar ücretsizdir ve cihazınızda çalışır. Başlayalım mı? Yolunuzu seçin ve ilk hesabınızı şimdi deneyin.",
      fa: 'و هر وقت مطمئن نبودید، در فضای کار از استاد شاهین بپرسید. او به زبان و لهجه شما پاسخ می‌دهد و کمک می‌کند فرمولتان را گام‌به‌گام کامل کنید. همه ابزارهای اینجا رایگان هستند و روی دستگاه شما اجرا می‌شوند. شروع کنیم؟ مسیرتان را انتخاب کنید و اولین محاسبه را امتحان کنید.',
      hi: 'और जब भी сомнения हों, कार्यस्थान में मास्टर Shaheen से पूछें। वह आपकी भाषा और बोली में जवाब देते हैं और चरणबद्ध ढंग से आपका फ़ॉर्मूला पूरा करने में मदद करते हैं। यहाँ के सभी उपकरण मुफ़्त हैं और आपके डिवाइस पर चलते हैं। शुरुआत करें? अपना पथ चुनें और पहला हिसाब अभी आज़माएँ।',
      pt: 'E quando tiver dúvida, pergunte ao Mestre Shaheen no espaço de trabalho. Ele responde no seu idioma e dialeto, e ajuda você a concluir sua fórmula passo a passo. Todas as ferramentas aqui são gratuitas e funcionam no dispositivo. Vamos começar? Escolha sua rota e tente seu primeiro cálculo agora.',
      ja: '迷ったときはワークスペースで Shaheen マスターに聞いてください。あなたの言語と方言で答えて、配合を段階的に完成させるお手伝いをします。ここのツールはすべて無料で、お使いのデバイスで動作します。始めましょうか？ルートを選んで、最初の計算を試してみてください。',
      ko: '언제든 망설여지면 작업 공간에서 Shaheen 마스터에게 물어보세요. 당신의 언어와 방언으로 답하며 배합을 단계별로 완성할 수 있도록 도와드립니다. 이곳의 모든 도구는 무료이며 기기에서 실행됩니다. 시작해 볼까요? 코스를 선택하고 첫 계산을 지금 해보세요.',
      id: 'Dan kapan pun Anda ragu, tanyakan kepada Master Shaheen di ruang kerja. Ia menjawab dalam bahasa dan dialek Anda, dan membantu Anda menyelesaikan formula langkah demi langkah. Semua alat di sini gratis dan berjalan di perangkat Anda. Mulai? Pilih jalur Anda dan coba hitungan pertama Anda sekarang.',
    },
  },
];

const SENTENCE_END = new Set(['.', '!', '?', '؟', '。', '！', '？', '…']);

function toSentences(text: string): string[] {
  const out: string[] = [];
  let buf = '';
  for (const ch of text) {
    buf += ch;
    if (SENTENCE_END.has(ch)) {
      const s = buf.trim();
      if (s) out.push(s);
      buf = '';
    }
  }
  const rest = buf.trim();
  if (rest) out.push(rest);
  return out.length ? out : [text];
}

const normalizeLoose = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Which sentence is the spoken group from? Best-effort: spoken text may be lightly reworded. */
function sentenceIndexForChunk(sentences: string[], chunk: string): number {
  const needle = normalizeLoose(chunk).slice(0, 30);
  if (!needle) return -1;
  return sentences.findIndex((s) => {
    const hay = normalizeLoose(s);
    return hay.includes(needle) || needle.includes(hay.slice(0, 30));
  });
}

/* ─────────────────────────────── canvas river ─────────────────────────────── */

interface Particle { t: number; lane: number; speed: number; size: number; sprite: number; wob: number }

function makeSprite(inner: string, outer: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
}

function dropletPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.bezierCurveTo(x + s * 0.58, y - s * 0.22, x + s * 0.52, y + s * 0.42, x, y + s * 0.66);
  ctx.bezierCurveTo(x - s * 0.52, y + s * 0.42, x - s * 0.58, y - s * 0.22, x, y - s);
  ctx.closePath();
}

/**
 * The flowing river: particles travel left→right in lanes, pinching together at the centre where the
 * droplet blooms, then opening out again — the «motion is the argument» river, drawn in plain canvas.
 * Pauses offscreen; a single still frame under reduced motion (like the reference's accessibility fallback).
 */
function useRiverCanvas(canvasRef: React.RefObject<HTMLCanvasElement | null>, speakingRef: React.RefObject<boolean>, pulseRef: React.RefObject<number>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sprites = [
      makeSprite('rgba(255,255,255,0.95)', 'rgba(191,219,254,0.5)'),
      makeSprite('rgba(186,230,253,0.95)', 'rgba(56,189,248,0.45)'),
      makeSprite('rgba(147,197,253,0.9)', 'rgba(37,99,235,0.4)'),
    ];
    let particles: Particle[] = [];
    let ripples: { start: number }[] = [];
    let raf = 0;
    let visible = true;
    let lastRipple = 0;
    let W = 0, H = 0;

    const seed = () => {
      const count = Math.max(220, Math.min(1150, Math.floor(W / 1.35)));
      particles = Array.from({ length: count }, () => {
        const raw = Math.random() * 2 - 1;
        return {
          t: Math.random(),
          lane: Math.sign(raw) * Math.pow(Math.abs(raw), 0.65),
          speed: 0.00016 + Math.random() * 0.0003,
          size: 0.7 + Math.random() * 1.5,
          sprite: Math.random() < 0.42 ? 0 : Math.random() < 0.6 ? 1 : 2,
          wob: Math.random() * Math.PI * 2,
        };
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || canvas.clientWidth || 800;
      const h = canvas.clientHeight || 256;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = w; H = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!particles.length) seed();
    };

    const centreY = (x: number, tm: number) =>
      H * 0.54 + Math.sin(x * 0.005 + tm * 0.00032) * H * 0.055 + Math.sin(x * 0.0013 - tm * 0.0002) * H * 0.045;

    const draw = (tm: number, advance: boolean) => {
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);
      const speaking = speakingRef.current === true;

      // distant soft band of the river
      const band = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.88);
      band.addColorStop(0, 'rgba(56,189,248,0)');
      band.addColorStop(0.5, 'rgba(56,189,248,0.07)');
      band.addColorStop(1, 'rgba(37,99,235,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, H * 0.2, W, H * 0.68);

      for (const p of particles) {
        if (advance) {
          const centreBoost = 1 - Math.abs(p.t - 0.5) * 2; // 1 at centre, 0 at edges
          p.t += p.speed * (0.65 + centreBoost * 0.9) * 16.7;
          if (p.t > 1) {
            p.t -= 1;
            const raw = Math.random() * 2 - 1;
            p.lane = Math.sign(raw) * Math.pow(Math.abs(raw), 0.65);
          }
        }
        const x = p.t * W;
        const pinch = 0.1 + 0.9 * Math.pow(Math.abs(p.t - 0.5) * 2, 1.35);
        const y = centreY(x, tm) + p.lane * H * 0.3 * pinch + Math.sin(tm * 0.001 + p.wob) * 2.2;
        const depth = 1 - Math.abs(p.lane);
        const r = p.size * (2 + depth * 2.6);
        ctx.globalAlpha = 0.22 + depth * 0.62;
        ctx.drawImage(sprites[p.sprite], x - r, y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;

      // the droplet at the pinch
      const dx = W / 2;
      const dy = centreY(dx, tm) + Math.sin(tm * 0.0016) * 4;
      const pulse = pulseRef.current ?? 0;
      pulseRef.current = pulse * 0.93;
      const breathe = speaking ? Math.sin(tm * 0.006) * 0.018 : Math.sin(tm * 0.0016) * 0.02;
      const s = Math.min(W, H) * 0.205 * (1 + pulse * 0.11 + breathe);

      // reflection pool under the droplet
      const pool = ctx.createRadialGradient(dx, dy + s * 1.05, 0, dx, dy + s * 1.05, s * 1.7);
      pool.addColorStop(0, speaking ? 'rgba(125,211,252,0.28)' : 'rgba(56,189,248,0.16)');
      pool.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(dx, dy + s * 1.05, s * 1.7, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // ripples while speaking — the droplet's voice going out in rings
      if (speaking && advance && tm - lastRipple > 680) { ripples.push({ start: tm }); lastRipple = tm; }
      ripples = ripples.filter((r0) => tm - r0.start < 1900);
      for (const r0 of ripples) {
        const age = (tm - r0.start) / 1900;
        ctx.beginPath();
        ctx.arc(dx, dy + s * 0.1, s * (0.5 + age * 2.7), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(125,211,252,${(1 - age) * 0.4})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      ctx.save();
      ctx.shadowColor = 'rgba(56,189,248,0.75)';
      ctx.shadowBlur = speaking ? 46 : 28;
      const body = ctx.createRadialGradient(dx - s * 0.3, dy - s * 0.35, s * 0.1, dx, dy + s * 0.1, s * 1.45);
      body.addColorStop(0, '#e0f2fe');
      body.addColorStop(0.35, '#7dd3fc');
      body.addColorStop(0.75, '#0284c7');
      body.addColorStop(1, '#1d4ed8');
      dropletPath(ctx, dx, dy, s);
      ctx.fillStyle = body;
      ctx.fill();
      ctx.restore();

      dropletPath(ctx, dx, dy, s);
      ctx.strokeStyle = 'rgba(224,242,254,0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // inner swirl, turning slowly
      ctx.save();
      ctx.beginPath();
      ctx.arc(dx, dy + s * 0.16, s * 0.3, tm * 0.0012, tm * 0.0012 + Math.PI * 1.25);
      ctx.strokeStyle = 'rgba(224,242,254,0.5)';
      ctx.lineWidth = s * 0.07;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // highlight
      ctx.save();
      ctx.translate(dx - s * 0.3, dy - s * 0.36);
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.2, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fill();
      ctx.restore();
    };

    let observer: ResizeObserver | undefined;
    let visibilityObserver: IntersectionObserver | undefined;
    const parent = canvas.parentElement;

    if (reduced) {
      resize();
      draw(1200, false);
      return undefined;
    }

    resize();
    seed();
    if (parent && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => resize());
      observer.observe(parent);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      visibilityObserver = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; }, { threshold: 0.05 });
      visibilityObserver.observe(canvas);
    }
    const tick = (tm: number) => {
      raf = requestAnimationFrame(tick);
      if (visible) draw(tm, true);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      visibilityObserver?.disconnect();
    };
  }, [canvasRef, speakingRef, pulseRef]);
}

/* ─────────────────────────────── component ─────────────────────────────── */

type PlayStatus = 'idle' | 'starting' | 'speaking';

export function WaterDropGuide({ currentLang }: { currentLang: SupportedLanguage }) {
  const t = (ar: string, en: string) => pickArEn(currentLang, ar, en);
  const [voiceLang, setVoiceLang] = useState<SupportedLanguage>(currentLang);
  const [status, setStatus] = useState<PlayStatus>('idle');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [noVoice, setNoVoice] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const speakingRef = useRef(false);
  const pulseRef = useRef(0);
  const stopRef = useRef<(() => void) | null>(null);
  const tokenRef = useRef(0);
  const voiceLangRef = useRef(voiceLang);
  voiceLangRef.current = voiceLang;

  // The narration follows the site language until the visitor picks another for the droplet.
  useEffect(() => { setVoiceLang(currentLang); }, [currentLang]);
  useEffect(() => { speakingRef.current = status !== 'idle'; }, [status]);
  useEffect(() => () => { tokenRef.current += 1; stopRef.current?.(); }, []);

  useRiverCanvas(canvasRef, speakingRef, pulseRef);

  const scriptOf = useCallback((lang: SupportedLanguage, idx: number): { text: string; lang: SupportedLanguage } => {
    const own = CHAPTERS[idx]?.scripts[lang];
    if (own) return { text: own, lang };
    return { text: CHAPTERS[idx]?.scripts.en ?? '', lang: 'en' };
  }, []);

  const stopCurrent = useCallback(() => {
    tokenRef.current += 1;
    stopRef.current?.();
    stopRef.current = null;
    setStatus('idle');
  }, []);

  const playChapter = useCallback((idx: number, chainAll: boolean) => {
    tokenRef.current += 1;
    stopRef.current?.();
    stopRef.current = null;
    const token = tokenRef.current;
    const lang = voiceLangRef.current;
    const { text, lang: spokenLang } = scriptOf(lang, idx);
    const sentences = toSentences(text);
    setChapterIdx(idx);
    setSentenceIdx(0);
    setNoVoice(false);
    setStatus('starting');
    let failed = false;
    stopRef.current = readAloud(text, {
      language: spokenLang,
      onChunk: (chunk) => {
        if (tokenRef.current !== token || failed) return;
        setStatus('speaking');
        pulseRef.current = 1;
        const at = sentenceIndexForChunk(sentences, chunk);
        if (at >= 0) setSentenceIdx(at);
      },
      onNoVoice: () => {
        if (tokenRef.current !== token) return;
        failed = true;
        setNoVoice(true);
        setStatus('idle');
      },
      onEnd: () => {
        if (tokenRef.current !== token || failed) return;
        if (chainAll && idx < CHAPTERS.length - 1) playChapter(idx + 1, true);
        else { setStatus('idle'); stopRef.current = null; }
      },
    });
  }, [scriptOf]);

  const hasOwnScript = Boolean(CHAPTERS[0]?.scripts[voiceLang]);
  const display = scriptOf(voiceLang, chapterIdx);
  const displaySentences = toSentences(display.text);
  const playing = status !== 'idle';

  return (
    <section
      id="home-voice"
      tabIndex={-1}
      data-testid="water-drop-guide"
      aria-labelledby="home-voice-title"
      className="scroll-mt-40 overflow-hidden rounded-3xl border border-sky-300/25 bg-gradient-to-b from-[#0a1c40] via-[#061228] to-[#040a1c] shadow-2xl outline-none"
    >
      <div className="relative">
        <canvas ref={canvasRef} className="h-52 w-full sm:h-64" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/45 to-transparent px-5 pb-10 pt-5 sm:px-7">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-sky-300">
            <Droplets className="h-4 w-4" aria-hidden="true" />
            {t('شرح صوتي للزائر', 'Voice guide for visitors')}
          </p>
          <h2 id="home-voice-title" className="mt-1.5 text-2xl font-extrabold text-white drop-shadow-lg sm:text-3xl">
            {t('نقطة المية بتشرح لك الموقع', 'The water droplet explains the site')}
          </h2>
        </div>
        {playing && (
          <p className="absolute bottom-3 right-4 flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 text-xs font-bold text-sky-200 backdrop-blur sm:right-5" aria-live="polite">
            <AudioLines className="h-4 w-4 animate-pulse text-sky-300" aria-hidden="true" />
            {status === 'starting' ? t('بنجهّز الصوت…', 'Preparing the voice…') : t('النقطة بتتكلم دلوقتي…', 'The droplet is speaking now…')}
          </p>
        )}
      </div>

      <div className="space-y-5 p-5 sm:p-7">
        <p className="max-w-3xl text-[15px] leading-relaxed text-sky-100/85">
          {t('دوس تشغيل واسمع الجولة بصوت بشري بلغتك. والنص مكتوب تحت — اقرأ من غير صوت لو حابب، أو تابع بالعين مع النقطة وهي بتتكلم.',
            'Press play and hear the tour in a human voice, in your language. The text is written below — read silently if you prefer, or follow along while the droplet speaks.')}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {!playing ? (
            <button
              type="button"
              onClick={() => playChapter(0, true)}
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-sky-500 px-6 py-3 text-base font-extrabold text-white shadow-lg shadow-sky-500/30 transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 cursor-pointer"
            >
              <Play className="h-5 w-5" aria-hidden="true" />
              {t('شغّل الجولة كاملة', 'Play the full tour')}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCurrent}
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-white/10 px-6 py-3 text-base font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 cursor-pointer"
            >
              <Square className="h-5 w-5" aria-hidden="true" />
              {t('إيقاف', 'Stop')}
            </button>
          )}

          <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-3 text-sm font-bold text-sky-100">
            <Globe className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
            <span>{t('لغة الشرح', 'Narration language')}</span>
            <select
              value={voiceLang}
              onChange={(event) => {
                stopCurrent();
                setVoiceLang(event.target.value as SupportedLanguage);
                setChapterIdx(0);
                setSentenceIdx(0);
              }}
              aria-label={t('لغة الشرح', 'Narration language')}
              className="min-h-9 max-w-44 rounded-lg border border-white/15 bg-[#0a1c40] px-2 text-sm text-white outline-none focus:border-sky-300 cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.flag} {l.nativeName}</option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <p className="text-xs font-black uppercase tracking-wider text-sky-300/80">{t('فصول الجولة', 'Tour chapters')}</p>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t('فصول الجولة', 'Tour chapters')}>
            {CHAPTERS.map((chapter, idx) => {
              const active = playing && idx === chapterIdx;
              const done = !playing && idx < chapterIdx;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  disabled={status === 'starting'}
                  onClick={() => playChapter(idx, false)}
                  aria-pressed={active}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 disabled:opacity-50 cursor-pointer ${
                    active
                      ? 'border-sky-300 bg-sky-500 text-white shadow-lg shadow-sky-500/40'
                      : done
                        ? 'border-white/10 bg-white/5 text-sky-200/70 hover:bg-white/10'
                        : 'border-white/15 bg-white/5 text-sky-50 hover:border-sky-300/50 hover:bg-white/10'
                  }`}
                >
                  {active ? <AudioLines className="h-4 w-4 animate-pulse" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                  {loc(voiceLang, chapter.title)}
                </button>
              );
            })}
          </div>
        </div>

        {noVoice && (
          <p className="rounded-2xl border border-amber-300/40 bg-amber-300/10 px-4 py-3 text-sm leading-relaxed text-amber-100" role="status">
            {t('الصوت البشري مشغول أو غير متاح دلوقتي — فالنص الكامل مكتوب تحت وتقدر تقرأه براحتك.',
              'The human voice is busy or unavailable right now — the full text is written below for you to read at your ease.')}
          </p>
        )}
        {!hasOwnScript && (
          <p className="text-xs leading-relaxed text-sky-200/70">
            {t('الجولة تُروى بالإنجليزية لهذه اللغة حالياً؛ لغة الواجهة نفسها تظل كما اخترتها.',
              'The tour is narrated in English for this language for now; the interface language stays as you chose it.')}
          </p>
        )}

        <div className="rounded-2xl border border-white/10 bg-black/25 p-4 sm:p-5">
          <p className="text-xs font-black uppercase tracking-wider text-sky-300/80" dir={isRTL(voiceLang) ? 'rtl' : 'ltr'}>
            {loc(voiceLang, CHAPTERS[chapterIdx].title)}
          </p>
          <p className="mt-2 text-[15px] leading-loose text-sky-50/95" dir={isRTL(display.lang) ? 'rtl' : 'ltr'}>
            {displaySentences.map((sentence, i) => (
              <span
                key={`${chapterIdx}-${i}`}
                className={playing && i === sentenceIdx ? 'rounded bg-sky-400/25 px-0.5 text-white transition-colors' : undefined}
              >
                {sentence}{i < displaySentences.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
