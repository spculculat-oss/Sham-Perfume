export type DeveloperResourceGroupId = 'learning' | 'ai' | 'advanced';
export type DeveloperResourceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface DeveloperRepository {
  /** Position from the visitor-provided list; it is not a live ranking or GitHub score. */
  number: number;
  id: string;
  name: string;
  owner: string;
  repo: string;
  group: DeveloperResourceGroupId;
  level: DeveloperResourceLevel;
  descriptionAr: string;
  descriptionEn: string;
  tags: string[];
  cautionAr?: string;
  cautionEn?: string;
  archived?: boolean;
}

export const DEVELOPER_RESOURCE_GROUPS: Array<{
  id: DeveloperResourceGroupId;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
}> = [
  {
    id: 'learning',
    titleAr: 'التعلّم وأساسيات التطوير',
    titleEn: 'Learning & development foundations',
    summaryAr: 'خرائط تعلّم وكتب ومشاريع وتمارين تساعدك تبني الأساس قبل اختيار إطار عمل.',
    summaryEn: 'Roadmaps, books, projects, and practice to build foundations before choosing a framework.',
  },
  {
    id: 'ai',
    titleAr: 'الذكاء الاصطناعي والتطبيقات',
    titleEn: 'AI models & applications',
    summaryAr: 'نماذج وواجهات وأطر لبناء تطبيقات الذكاء الاصطناعي وتوصيلها بأدواتك.',
    summaryEn: 'Models, interfaces, and frameworks for building AI applications and connecting tools.',
  },
  {
    id: 'advanced',
    titleAr: 'الأنظمة والوكلاء المتقدمة',
    titleEn: 'Advanced systems & agents',
    summaryAr: 'تنسيق الوكلاء، أتمتة المتصفح، الأنظمة ذاتية الاستضافة، وأدوات متخصصة.',
    summaryEn: 'Agent orchestration, browser automation, self-hosting, and specialist tools.',
  },
];

export const DEVELOPER_REPOSITORIES: DeveloperRepository[] = [
  {
    number: 1, id: 'public-apis', name: 'Public APIs', owner: 'public-apis', repo: 'public-apis', group: 'learning', level: 'beginner',
    descriptionAr: 'فهرس مجتمعي لواجهات API عامة في مجالات متنوعة؛ جرّب طلباً صغيراً وتعرّف إلى التوثيق.',
    descriptionEn: 'A community catalogue of public APIs across many topics; try a small request and learn to read API docs.',
    tags: ['api', 'rest', 'integration', 'واجهات برمجية'],
    cautionAr: 'تحقق من شروط كل API وحدود الاستخدام ومصدر البيانات قبل بناء تطبيقك عليها.',
    cautionEn: 'Check each API’s terms, rate limits, and data source before depending on it.',
  },
  {
    number: 2, id: 'build-your-own-x', name: 'Build Your Own X', owner: 'codecrafters-io', repo: 'build-your-own-x', group: 'learning', level: 'intermediate',
    descriptionAr: 'تعلّم كيف تعمل التقنيات ببناء نسخ تعليمية مصغّرة منها، من قواعد البيانات إلى المترجمات.',
    descriptionEn: 'Learn how technologies work by building small educational versions, from databases to compilers.',
    tags: ['projects', 'internals', 'hands-on', 'مشاريع'],
  },
  {
    number: 3, id: 'developer-roadmap', name: 'Developer Roadmap', owner: 'nilbuild', repo: 'developer-roadmap', group: 'learning', level: 'beginner',
    descriptionAr: 'خرائط ومسارات تفاعلية تساعدك تختار ما تتعلمه تالياً وتفهم المهارات المتصلة.',
    descriptionEn: 'Interactive roadmaps help you choose what to learn next and see how skills connect.',
    tags: ['roadmaps', 'career', 'learning', 'خرائط تعلم'],
  },
  {
    number: 4, id: 'free-programming-books', name: 'Free Programming Books', owner: 'EbookFoundation', repo: 'free-programming-books', group: 'learning', level: 'beginner',
    descriptionAr: 'دليل لكتب ومواد برمجية متاحة مجاناً بلغات متعددة؛ اختر كتاباً يناسب مسارك.',
    descriptionEn: 'A directory of freely available programming books and materials in many languages; pick one that fits your path.',
    tags: ['books', 'reading', 'computer science', 'كتب'],
    cautionAr: 'افتح المصدر الأصلي وتحقق من ترخيص الكتاب قبل إعادة نشره أو استخدامه تجارياً.',
    cautionEn: 'Visit the original source and check a book’s licence before redistributing or using it commercially.',
  },
  {
    number: 5, id: 'system-design-primer', name: 'System Design Primer', owner: 'donnemartin', repo: 'system-design-primer', group: 'learning', level: 'advanced',
    descriptionAr: 'مرجع منظم لفهم تصميم الأنظمة واسعة النطاق ومفاهيمها ومقابلات تصميم الأنظمة.',
    descriptionEn: 'A structured reference for large-scale system design concepts and system-design interviews.',
    tags: ['architecture', 'scalability', 'interviews', 'تصميم الأنظمة'],
  },
  {
    number: 6, id: 'coding-interview-university', name: 'Coding Interview University', owner: 'jwasham', repo: 'coding-interview-university', group: 'learning', level: 'advanced',
    descriptionAr: 'خطة دراسة ذاتية طويلة لعلوم الحاسوب وهياكل البيانات والخوارزميات والاستعداد للمقابلات.',
    descriptionEn: 'A long-form self-study plan for computer science, data structures, algorithms, and interview preparation.',
    tags: ['computer science', 'algorithms', 'interviews', 'علوم الحاسوب'],
  },
  {
    number: 7, id: 'the-art-of-command-line', name: 'The Art of the Command Line', owner: 'jlevy', repo: 'the-art-of-command-line', group: 'learning', level: 'beginner',
    descriptionAr: 'مرجع عملي للتنقل في سطر الأوامر وفهم أوامر وأدوات الطرفية اليومية.',
    descriptionEn: 'A practical reference for navigating the command line and learning everyday terminal tools.',
    tags: ['terminal', 'shell', 'linux', 'سطر الأوامر'],
  },
  {
    number: 8, id: 'project-based-learning', name: 'Project Based Learning', owner: 'practical-tutorials', repo: 'project-based-learning', group: 'learning', level: 'beginner',
    descriptionAr: 'فهرس دروس ومشاريع عملية تتعلم من خلالها لغات ومجالات تقنية بالبناء والتجربة.',
    descriptionEn: 'A catalogue of practical project tutorials for learning languages and technical fields by building.',
    tags: ['projects', 'tutorials', 'practice', 'تعلم بالمشاريع'],
  },
  {
    number: 9, id: 'you-dont-know-js', name: "You Don't Know JS", owner: 'getify', repo: 'You-Dont-Know-JS', group: 'learning', level: 'intermediate',
    descriptionAr: 'سلسلة كتب تشرح JavaScript بعمق، من أنواع القيم والنطاق إلى الوعود والبرمجة غير المتزامنة.',
    descriptionEn: 'A book series exploring JavaScript in depth, from values and scope to promises and asynchronous programming.',
    tags: ['javascript', 'books', 'web', 'جافاسكريبت'],
  },
  {
    number: 10, id: 'the-book-of-secret-knowledge', name: 'The Book of Secret Knowledge', owner: 'trimstray', repo: 'the-book-of-secret-knowledge', group: 'learning', level: 'intermediate',
    descriptionAr: 'مجموعة قوائم وأدلة ومراجع وأدوات للمطورين ومسؤولي الأنظمة؛ تصفحها كفهرس لا كضمان جودة.',
    descriptionEn: 'A collection of lists, manuals, references, and tools for developers and system administrators; treat it as a directory, not an endorsement.',
    tags: ['reference', 'devops', 'tools', 'مراجع'],
  },
  {
    number: 11, id: 'tech-interview-handbook', name: 'Tech Interview Handbook', owner: 'yangshun', repo: 'tech-interview-handbook', group: 'learning', level: 'intermediate',
    descriptionAr: 'مواد مختارة ومنظمة لمراجعة المقابلات التقنية والتدرب على أسئلتها.',
    descriptionEn: 'Curated, structured material for reviewing technical interviews and practising interview questions.',
    tags: ['interviews', 'career', 'practice', 'مقابلات'],
  },
  {
    number: 12, id: 'awesome-selfhosted', name: 'Awesome Selfhosted', owner: 'awesome-selfhosted', repo: 'awesome-selfhosted', group: 'learning', level: 'intermediate',
    descriptionAr: 'دليل لخدمات وتطبيقات حرة يمكن تشغيلها ذاتياً، مع روابط لمشاريع وخيارات استضافة.',
    descriptionEn: 'A directory of free software network services and web applications that can be self-hosted.',
    tags: ['self-hosting', 'infrastructure', 'privacy', 'استضافة ذاتية'],
    cautionAr: 'الترخيص ومتطلبات الأمان والدعم تختلف من مشروع لآخر؛ راجع كل مستودع قبل النشر.',
    cautionEn: 'Licences, security requirements, and support vary by project; review each repository before deployment.',
  },
  {
    number: 13, id: 'javascript-algorithms', name: 'JavaScript Algorithms', owner: 'trekhleb', repo: 'javascript-algorithms', group: 'learning', level: 'intermediate',
    descriptionAr: 'تنفيذات وشروحات لهياكل البيانات والخوارزميات بجافاسكريبت مع مراجع للتوسع.',
    descriptionEn: 'JavaScript implementations and explanations of data structures and algorithms, with further reading.',
    tags: ['javascript', 'algorithms', 'data structures', 'خوارزميات'],
  },
  {
    number: 14, id: '30-seconds-of-code', name: '30 Seconds of Code', owner: 'Chalarangelo', repo: '30-seconds-of-code', group: 'learning', level: 'beginner',
    descriptionAr: 'مقالات ومقاطع برمجية قصيرة للمراجعة السريعة وتطوير المهارات تدريجياً.',
    descriptionEn: 'Short coding articles and snippets for quick reference and gradual skill-building.',
    tags: ['snippets', 'javascript', 'reference', 'قصاصات كود'],
  },
  {
    number: 15, id: 'gitignore', name: 'Gitignore Templates', owner: 'github', repo: 'gitignore', group: 'learning', level: 'beginner',
    descriptionAr: 'قوالب جاهزة لتحديد الملفات التي يتجاهلها Git حسب اللغة أو بيئة التطوير.',
    descriptionEn: 'Ready-to-use templates for telling Git which files to ignore by language or development environment.',
    tags: ['git', 'templates', 'workflow', 'قوالب'],
  },
  {
    number: 16, id: 'ollama', name: 'Ollama', owner: 'ollama', repo: 'ollama', group: 'ai', level: 'intermediate',
    descriptionAr: 'أدوات لتشغيل وإدارة نماذج لغوية على جهازك أو خادمك؛ تختلف متطلبات الجهاز وتراخيص النماذج.',
    descriptionEn: 'Tools for running and managing language models locally or on a server; hardware needs and model licences vary.',
    tags: ['local models', 'llm', 'inference', 'نماذج محلية'],
    cautionAr: 'تحقق من شروط كل نموذج، واستخدم نماذج موثوقة ولا تعرض نقطة الخدمة للإنترنت بلا حماية.',
    cautionEn: 'Check each model’s terms, use trusted models, and do not expose an inference endpoint without protection.',
  },
  {
    number: 17, id: 'langchain', name: 'LangChain', owner: 'langchain-ai', repo: 'langchain', group: 'ai', level: 'intermediate',
    descriptionAr: 'منظومة لبناء تطبيقات ووكلاء ذكاء اصطناعي وربط النماذج بالأدوات ومصادر المعلومات.',
    descriptionEn: 'A platform for building AI applications and agents and connecting models to tools and information sources.',
    tags: ['agents', 'rag', 'llm apps', 'تطبيقات الذكاء الاصطناعي'],
  },
  {
    number: 18, id: 'n8n', name: 'n8n', owner: 'n8n-io', repo: 'n8n', group: 'ai', level: 'beginner',
    descriptionAr: 'منصة مرئية لأتمتة سير العمل وربط الخدمات، مع إمكان إضافة خطوات وميزات ذكاء اصطناعي.',
    descriptionEn: 'A visual workflow automation platform that connects services and can include AI steps.',
    tags: ['automation', 'workflows', 'integrations', 'أتمتة'],
    cautionAr: 'راجع الترخيص وشروط الاستضافة والاستخدام التجاري في مستودع n8n قبل اختيار طريقة النشر.',
    cautionEn: 'Review n8n’s licence and its hosting and commercial-use terms before choosing a deployment model.',
  },
  {
    number: 19, id: 'openclaw', name: 'OpenClaw', owner: 'openclaw', repo: 'openclaw', group: 'ai', level: 'advanced',
    descriptionAr: 'مساعد وكيل شخصي يربط النماذج بأدوات ومهام؛ اقرأ صلاحياته وطريقة تشغيله قبل توصيل حساباتك.',
    descriptionEn: 'A personal AI agent connecting models to tools and tasks; review its permissions and runtime before linking accounts.',
    tags: ['personal agent', 'automation', 'tools', 'مساعد شخصي'],
    cautionAr: 'استخدم أقل الصلاحيات، وافصل مفاتيحك السرية، وجرّبه في بيئة معزولة قبل منحه الوصول لملفاتك.',
    cautionEn: 'Use least privilege, keep secrets separate, and test in an isolated environment before granting file access.',
  },
  {
    number: 20, id: 'dify', name: 'Dify', owner: 'langgenius', repo: 'dify', group: 'ai', level: 'intermediate',
    descriptionAr: 'منصة لبناء تطبيقات وسير عمل ووكلاء ذكاء اصطناعي باستخدام النماذج والأدوات وRAG.',
    descriptionEn: 'A platform for building AI applications, workflows, and agents with model, tool, and RAG support.',
    tags: ['ai apps', 'rag', 'workflow', 'منصة مرئية'],
  },
  {
    number: 21, id: 'langflow', name: 'Langflow', owner: 'langflow-ai', repo: 'langflow', group: 'ai', level: 'intermediate',
    descriptionAr: 'واجهة مرئية لتصميم ونشر تدفقات الذكاء الاصطناعي والوكلاء بطريقة تركيبية.',
    descriptionEn: 'A visual interface for composing and deploying AI workflows and agents.',
    tags: ['visual builder', 'agents', 'workflows', 'بناء مرئي'],
  },
  {
    number: 22, id: 'mem0', name: 'Mem0', owner: 'mem0ai', repo: 'mem0', group: 'ai', level: 'advanced',
    descriptionAr: 'طبقة ذاكرة قابلة للدمج لتطبيقات ووكلاء الذكاء الاصطناعي، مع واجهات لإدارة السياق.',
    descriptionEn: 'An add-on memory layer for AI applications and agents, with interfaces for managing context.',
    tags: ['memory', 'agents', 'context', 'ذاكرة الوكلاء'],
  },
  {
    number: 23, id: 'browser-use', name: 'Browser Use', owner: 'browser-use', repo: 'browser-use', group: 'ai', level: 'advanced',
    descriptionAr: 'مشروع لأتمتة المتصفح بالوكلاء كي يتعاملوا مع صفحات الويب وينفذوا خطوات محددة.',
    descriptionEn: 'A project for agent-driven browser automation that interacts with web pages and performs defined steps.',
    tags: ['browser automation', 'agents', 'web', 'أتمتة المتصفح'],
    cautionAr: 'ابدأ بمواقع اختبارية وحسابات غير حساسة؛ راجع الصلاحيات وسياسات المواقع قبل التشغيل.',
    cautionEn: 'Start with test sites and non-sensitive accounts; review permissions and website policies before running it.',
  },
  {
    number: 24, id: 'ruflo', name: 'Ruflo', owner: 'ruvnet', repo: 'ruflo', group: 'ai', level: 'advanced',
    descriptionAr: 'منظومة لتنسيق أسراب ووكلاء ذكاء اصطناعي وتدفقات عمل متعددة الخطوات.',
    descriptionEn: 'A toolkit for coordinating AI agent swarms and multi-step workflows.',
    tags: ['orchestration', 'multi-agent', 'workflows', 'تنسيق الوكلاء'],
  },
  {
    number: 25, id: 'crewai', name: 'CrewAI', owner: 'crewAIInc', repo: 'crewAI', group: 'ai', level: 'intermediate',
    descriptionAr: 'إطار لتقسيم العمل على وكلاء بأدوار ومهام واضحة وتنسيق تعاونهم.',
    descriptionEn: 'A framework for assigning clear roles and tasks to agents and coordinating their collaboration.',
    tags: ['multi-agent', 'orchestration', 'roles', 'فرق الوكلاء'],
  },
  {
    number: 26, id: 'hermes-agent', name: 'Hermes Agent', owner: 'NousResearch', repo: 'hermes-agent', group: 'ai', level: 'advanced',
    descriptionAr: 'وكيل ذكاء اصطناعي مفتوح المصدر؛ استكشف الوثائق وحدود الأدوات قبل استخدامه في مهام حقيقية.',
    descriptionEn: 'An open-source AI agent; review its documentation and tool boundaries before using it for real tasks.',
    tags: ['agent', 'assistant', 'automation', 'وكيل ذكي'],
  },
  {
    number: 27, id: 'markitdown', name: 'MarkItDown', owner: 'microsoft', repo: 'markitdown', group: 'ai', level: 'beginner',
    descriptionAr: 'أداة لتحويل ملفات ووثائق شائعة إلى Markdown لتسهيل قراءتها أو تمريرها إلى أدوات أخرى.',
    descriptionEn: 'A tool for converting common files and office documents to Markdown for reading or downstream workflows.',
    tags: ['documents', 'markdown', 'conversion', 'تحويل الملفات'],
  },
  {
    number: 28, id: 'maigret', name: 'Maigret', owner: 'soxoj', repo: 'maigret', group: 'ai', level: 'advanced',
    descriptionAr: 'أداة OSINT تبحث عن أسماء مستخدمين عامة عبر مواقع ويب متعددة وتجمع نتائج للمراجعة.',
    descriptionEn: 'An OSINT tool that searches public usernames across websites and gathers results for review.',
    tags: ['osint', 'privacy', 'research', 'بحث عام'],
    cautionAr: 'استخدمها لأغراض قانونية ومصرّح بها فقط، واحترم الخصوصية وقوانين بلدك وشروط المواقع.',
    cautionEn: 'Use it only for lawful, authorized purposes; respect privacy, local law, and website terms.',
  },
  {
    number: 29, id: 'open-webui', name: 'Open WebUI', owner: 'open-webui', repo: 'open-webui', group: 'ai', level: 'beginner',
    descriptionAr: 'واجهة ويب لإدارة محادثات النماذج وتوصيلها بخيارات تشغيل محلية أو مزودي نماذج متوافقين.',
    descriptionEn: 'A web interface for model conversations that can connect to local runtimes or compatible model providers.',
    tags: ['interface', 'local models', 'chat', 'واجهة نماذج'],
  },
  {
    number: 30, id: 'aider', name: 'Aider', owner: 'Aider-AI', repo: 'aider', group: 'ai', level: 'intermediate',
    descriptionAr: 'أداة برمجة ثنائية في الطرفية تساعدك تتعامل مع تغييرات الكود وتراجعها داخل مستودعك.',
    descriptionEn: 'A terminal-based AI pair-programming tool for making and reviewing code changes in a repository.',
    tags: ['coding assistant', 'terminal', 'git', 'برمجة بمساعدة AI'],
  },
  {
    number: 31, id: 'agency-agents', name: 'Agency Agents', owner: 'msitarzewski', repo: 'agency-agents', group: 'advanced', level: 'intermediate',
    descriptionAr: 'مجموعة مواصفات وأدوار لوكلاء متخصصين في مهام التصميم والهندسة والتسويق والمجتمع.',
    descriptionEn: 'A collection of specifications and roles for agents focused on design, engineering, marketing, and community tasks.',
    tags: ['agents', 'prompts', 'roles', 'وكلاء متخصصون'],
  },
  {
    number: 32, id: 'tradingagents', name: 'TradingAgents', owner: 'TauricResearch', repo: 'TradingAgents', group: 'advanced', level: 'advanced',
    descriptionAr: 'إطار بحثي لتجارب وكلاء في تحليل الأسواق والتداول؛ يصلح لدراسة الأنظمة لا لاتخاذ قرار مالي آلي.',
    descriptionEn: 'A research framework for agent-based market analysis and trading experiments; it is not a financial decision service.',
    tags: ['agents', 'finance', 'research', 'أبحاث مالية'],
    cautionAr: 'ليس نصيحة استثمارية ولا ضماناً للعائد؛ لا تربطه بأموال أو حساب تداول حقيقي دون مراجعة مستقلة ومخاطر واضحة.',
    cautionEn: 'Not investment advice or a return guarantee; do not connect real money or trading accounts without independent review and explicit risk controls.',
  },
  {
    number: 33, id: 'browserbase-skills', name: 'Browserbase Skills', owner: 'browserbase', repo: 'skills', group: 'advanced', level: 'intermediate',
    descriptionAr: 'مجموعة مهارات رسمية لوكلاء الذكاء الاصطناعي للتعامل مع الويب وأدوات المتصفح.',
    descriptionEn: 'An official collection of agent skills for working with the web and browser tools.',
    tags: ['browser', 'agent skills', 'automation', 'مهارات المتصفح'],
    cautionAr: 'راجع التعليمات والوصول للشبكة والبيانات الحساسة قبل تمكين أي مهارة.',
    cautionEn: 'Review instructions, network access, and sensitive-data handling before enabling a skill.',
  },
  {
    number: 34, id: 'autogen', name: 'AutoGen', owner: 'microsoft', repo: 'autogen', group: 'advanced', level: 'advanced', archived: true,
    descriptionAr: 'إطار من Microsoft لتجارب الأنظمة متعددة الوكلاء والتواصل بين المكونات الذكية.',
    descriptionEn: 'A Microsoft framework for multi-agent systems and communication between AI components.',
    tags: ['multi-agent', 'framework', 'research', 'أنظمة متعددة الوكلاء'],
    cautionAr: 'المستودع مؤرشف على GitHub عند آخر تحقق في ١٤ أكتوبر ٢٠٢٦؛ استخدمه كمرجع تاريخي وابحث عن المسار النشط قبل البدء.',
    cautionEn: 'GitHub showed this repository as archived at the 14 October 2026 check; treat it as a historical reference and verify the active successor before adopting it.',
  },
  {
    number: 35, id: 'metagpt', name: 'MetaGPT', owner: 'FoundationAgents', repo: 'MetaGPT', group: 'advanced', level: 'advanced',
    descriptionAr: 'إطار متعدد الوكلاء يصوغ سير عمل تطوير البرمجيات عبر أدوار ومخرجات متخصصة.',
    descriptionEn: 'A multi-agent framework that structures software-development workflows around specialised roles and outputs.',
    tags: ['multi-agent', 'software engineering', 'workflows', 'هندسة برمجيات'],
  },
  {
    number: 36, id: 'lobehub', name: 'LobeHub', owner: 'lobehub', repo: 'lobehub', group: 'advanced', level: 'intermediate',
    descriptionAr: 'منصة واجهاتية لفِرق ووكلاء ذكاء اصطناعي، تساعد على استكشاف التجارب وإدارتها.',
    descriptionEn: 'A platform for AI agents and teams, with an interface for exploring and managing agent experiences.',
    tags: ['platform', 'agents', 'workspace', 'منصة وكلاء'],
  },
  {
    number: 37, id: 'huggingface-transformers', name: 'Hugging Face Transformers', owner: 'huggingface', repo: 'transformers', group: 'advanced', level: 'advanced',
    descriptionAr: 'مكتبة واسعة للنماذج الحديثة في النص والصورة والصوت والوسائط المتعددة للتدريب والاستدلال.',
    descriptionEn: 'A broad library of modern text, image, audio, and multimodal models for training and inference.',
    tags: ['machine learning', 'models', 'multimodal', 'نماذج'],
  },
  {
    number: 38, id: 'cocoindex', name: 'CocoIndex', owner: 'cocoindex-io', repo: 'cocoindex', group: 'advanced', level: 'advanced',
    descriptionAr: 'محرك تزايدي لبناء فهارس وبيانات متجددة لمهام ووكلاء يعملون على مدى طويل.',
    descriptionEn: 'An incremental engine for keeping indexes and data up to date in long-horizon agent workflows.',
    tags: ['data pipelines', 'agents', 'indexing', 'فهارس بيانات'],
  },
  {
    number: 39, id: 'freecodecamp', name: 'freeCodeCamp', owner: 'freeCodeCamp', repo: 'freeCodeCamp', group: 'advanced', level: 'beginner',
    descriptionAr: 'منصة ومنهج مجانيان لتعلّم البرمجة والرياضيات وعلوم الحاسوب مع تطبيقات عملية.',
    descriptionEn: 'A free learning platform and curriculum for programming, mathematics, and computer science with hands-on practice.',
    tags: ['curriculum', 'web development', 'practice', 'منهج برمجة'],
  },
  {
    number: 40, id: 'stable-diffusion-webui', name: 'Stable Diffusion WebUI', owner: 'AUTOMATIC1111', repo: 'stable-diffusion-webui', group: 'advanced', level: 'intermediate',
    descriptionAr: 'واجهة ويب لتشغيل أدوات توليد الصور بنماذج Stable Diffusion محلياً أو على خادم.',
    descriptionEn: 'A web interface for running Stable Diffusion image-generation models locally or on a server.',
    tags: ['image generation', 'local AI', 'diffusion', 'توليد الصور'],
    cautionAr: 'احتياجات الأجهزة وتراخيص النماذج ومخرجاتها تختلف؛ راجع شروط كل نموذج ومصدره.',
    cautionEn: 'Hardware requirements and model/output licences vary; check each model’s source and terms.',
  },
];

export const DEVELOPER_LEARNING_PATHS: Array<{
  id: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  resourceIds: string[];
}> = [
  {
    id: 'foundations',
    titleAr: '١. ثبّت الأساس',
    titleEn: '1. Build your foundations',
    summaryAr: 'ابدأ بخريطة واضحة، وتعلّم من مصدر واحد، ثم طبّق بمشروع صغير واحفظ إعدادات Git.',
    summaryEn: 'Start with a roadmap, learn from one source, build a small project, and keep Git settings tidy.',
    resourceIds: ['developer-roadmap', 'freecodecamp', 'free-programming-books', 'project-based-learning', 'gitignore'],
  },
  {
    id: 'engineering',
    titleAr: '٢. ابنِ وافهم الأنظمة',
    titleEn: '2. Build and understand systems',
    summaryAr: 'انتقل من مقتطفات وتمارين إلى خوارزميات ومشاريع، ثم تعرّف إلى تصميم الأنظمة وتشغيلها.',
    summaryEn: 'Move from snippets and exercises to algorithms and projects, then study system design and deployment.',
    resourceIds: ['30-seconds-of-code', 'javascript-algorithms', 'build-your-own-x', 'system-design-primer', 'awesome-selfhosted'],
  },
  {
    id: 'ai-apps',
    titleAr: '٣. ابنِ تطبيق ذكاء اصطناعي',
    titleEn: '3. Build an AI application',
    summaryAr: 'اختبر نموذجاً، ثم جرّب واجهة أو إطاراً واحداً، وأضف مصادر البيانات والأدوات تدريجياً.',
    summaryEn: 'Try a model, then one interface or framework, and add data sources and tools gradually.',
    resourceIds: ['ollama', 'open-webui', 'huggingface-transformers', 'langchain', 'dify', 'markitdown'],
  },
  {
    id: 'agents',
    titleAr: '٤. انتقل إلى الوكلاء والأتمتة',
    titleEn: '4. Explore agents and automation',
    summaryAr: 'ابدأ بتدفق واحد محدود، وبعدها قيّم صلاحيات المتصفح والذاكرة وتنسيق عدة وكلاء.',
    summaryEn: 'Begin with one constrained workflow, then assess browser permissions, memory, and multi-agent orchestration.',
    resourceIds: ['n8n', 'browser-use', 'browserbase-skills', 'mem0', 'crewai', 'cocoindex'],
  },
];

export const DEVELOPER_RESOURCE_CHECKED_AT = '2026-10-14';

export const DEVELOPER_REPOSITORY_STORAGE_KEY = 'sham.developer-resources.saved.v1';

export function developerRepositoryUrl(repository: Pick<DeveloperRepository, 'owner' | 'repo'>) {
  return `https://github.com/${repository.owner}/${repository.repo}`;
}
