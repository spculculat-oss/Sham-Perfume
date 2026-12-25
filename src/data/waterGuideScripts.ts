import type { SupportedLanguage } from '../types/i18n';
import type { LText } from '../لغات/localize';

/**
 * Tour scripts for the water-droplet voice guide (src/components/WaterDropGuide.tsx).
 * Written narration for the site's main languages; chapters without a script in a language
 * are narrated in English until the text is written for that language.
 */

export interface WaterGuideChapter {
  id: string;
  title: LText;
  scripts: Partial<Record<SupportedLanguage, string>>;
}

export const WATER_GUIDE_CHAPTERS: WaterGuideChapter[] = [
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
