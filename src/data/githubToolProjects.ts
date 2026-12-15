/** Curated discovery records for the GitHub projects the owner asked us to assess.
 * Summaries are our own; the repositories remain the source of truth for code and current install steps.
 */
export type GitHubToolProject = {
  id: string;
  name: string;
  repo: string;
  category: string;
  summary: { ar: string; en: string };
  integration: { ar: string; en: string };
  status: 'integrated' | 'external' | 'unavailable';
  install: string;
  installNote: { ar: string; en: string };
};

export const GITHUB_TOOL_PROJECTS: GitHubToolProject[] = [
  {
    id: 'awesome-design-md', name: 'awesome-design-md', repo: 'VoltAgent/awesome-design-md', category: 'Design',
    summary: {
      ar: 'فهرس لمراجع وملفات DESIGN.md يساعد في توجيه أسلوب وتصميم المواقع.',
      en: 'A catalog of DESIGN.md references for guiding website style and implementation.',
    },
    integration: {
      ar: 'مدمج بالفعل في مساحة شاهين والاستوديو: بحث وتصنيفات، إرفاق بالمحادثة، وتطبيق المرجع في بناء المواقع.',
      en: 'Already integrated in Shaheen Workspace and Studio: browse, search, attach references, and apply them to site generation.',
    },
    status: 'integrated', install: '',
    installNote: { ar: 'لا يحتاج تثبيتًا منفصلًا داخل شاهين.', en: 'No separate installation is needed inside Shahin.' },
  },
  {
    id: 'ffmpeg-skill', name: 'ffmpeg-skill', repo: 'kajisho5/ffmpeg-skill', category: 'Video & audio',
    summary: {
      ar: 'مهارة وواجهة MCP لمعالجة الفيديو والصوت محليًا باستخدام FFmpeg مع فحص النتائج بعد التصدير.',
      en: 'A local FFmpeg skill and MCP toolset for editing audio/video and checking exported results.',
    },
    integration: {
      ar: 'غير مدمج؛ يحتاج FFmpeg وPython ووكيلًا محليًا. المتصفح لا يستطيع تشغيل أدوات جهازك، لذلك لن ندّعي أن شاهين ينفذ المونتاج حاليًا.',
      en: 'Not integrated: it requires local FFmpeg, Python, and an agent runtime. A browser app cannot run tools on your device, so Shahin does not claim to edit media with it.',
    },
    status: 'external', install: 'npx ffmpeg-skill setup',
    installNote: { ar: 'يثبّت المهارة على جهازك وقد يثبّت FFmpeg أيضًا حسب النظام؛ راجع المستودع قبل الموافقة.', en: 'Installs the skill on your computer and may install FFmpeg depending on your OS; review the repository before approving.' },
  },
  {
    id: 'blender-skills', name: 'blender-skills', repo: 'arjun988/blender-skills', category: '3D & Blender',
    summary: {
      ar: 'حزمة مهارات Blender لسير عمل النمذجة والخامات والإضاءة والتحريك والتصدير، وتستفيد من Blender MCP للتنفيذ.',
      en: 'A Blender skill pack for modeling, materials, lighting, animation, and export workflows, with Blender MCP for execution.',
    },
    integration: {
      ar: 'غير مدمج؛ أدوات شاهين ثلاثية الأبعاد تعمل داخل المتصفح، بينما هذه الحزمة تتطلب Blender وإضافة MCP محليين.',
      en: 'Not integrated: Shahin’s 3D tools run in the browser, while this pack requires Blender and a local MCP add-on.',
    },
    status: 'external', install: 'git clone https://github.com/arjun988/blender-skills.git\ncp -r blender-skills/.claude/skills /path/to/your/project/.claude/skills/',
    installNote: { ar: 'الأمر من تعليمات المستودع؛ غيّر المسار حسب بيئة وكيلك، ثم ثبّت Blender MCP بصورة منفصلة.', en: 'From the repository instructions; replace the destination for your agent setup, then install Blender MCP separately.' },
  },
  {
    id: 'last30days', name: 'last30days-skill', repo: 'mvanhorn/last30days-skill', category: 'Research',
    summary: {
      ar: 'مهارة بحث اجتماعي تجمع إشارات حديثة من منصات ومجتمعات متعددة وتلخصها. الاسم الصحيح للمستودع ينتهي بـ -skill.',
      en: 'A social-research skill that gathers recent signals across communities and platforms. The verified repository name ends in -skill.',
    },
    integration: {
      ar: 'غير مدمج؛ شاهين لديه بحث ويب مباشر، لكن هذه المهارة تضيف موصلات اجتماعية وإعدادات واعتمادات مستقلة لا تعمل بمجرد نسخها إلى الموقع.',
      en: 'Not integrated: Shahin already has live web search, but this skill adds separate social connectors and credentials that cannot be enabled by copying it into the website.',
    },
    status: 'external', install: 'npx skills add mvanhorn/last30days-skill -g',
    installNote: { ar: 'يثبتها كمهارة عامة لوكيل متوافق؛ توفر المصادر يعتمد على إعداداتك واعتمادات كل منصة.', en: 'Installs it globally for a compatible agent; source availability depends on your configuration and platform credentials.' },
  },
  {
    id: 'superpowers', name: 'superpowers', repo: 'obra/superpowers', category: 'Agent workflow',
    summary: {
      ar: 'منهجية تطوير للوكيل تشمل بلورة المتطلبات والتخطيط والتنفيذ والاختبارات ومراجعة العمل.',
      en: 'A coding-agent development methodology covering requirements, planning, implementation, testing, and review.',
    },
    integration: {
      ar: 'غير مدمج داخل الموقع؛ هو إضافة لوكيل البرمجة الذي يطوّر المشروع، وليس أداة يستخدمها زائر شاهين.',
      en: 'Not integrated into the website: it is a plugin for the coding agent that develops the project, not a tool for Shahin’s visitors.',
    },
    status: 'external', install: '/plugin marketplace add obra/superpowers-marketplace\n/plugin install superpowers@superpowers-marketplace',
    installNote: { ar: 'مثال تثبيت من داخل Claude Code كما في README؛ تختلف الخطوات حسب وكيل البرمجة.', en: 'Example from the README for Claude Code; installation differs by coding agent.' },
  },
  {
    id: 'plannotator', name: 'Plannotator', repo: 'backnotprop/Plannotator', category: 'Review & feedback',
    summary: {
      ar: 'واجهة محلية لمراجعة الخطط والملفات والفروقات وكتابة تعليقات ترجع إلى وكيل البرمجة.',
      en: 'A local review surface for plans, files, diffs, and feedback sent back to a coding agent.',
    },
    integration: {
      ar: 'غير مدمج؛ يعتمد على برنامج محلي وHooks أو MCP لوكيل البرمجة، وهذه الوصلات غير متاحة لخادم الموقع.',
      en: 'Not integrated: it relies on a local app plus agent hooks or MCP, which are not available to the hosted website.',
    },
    status: 'external', install: 'curl -fsSL https://plannotator.ai/install.sh | bash',
    installNote: { ar: 'هذا سكربت تثبيت من الموقع الرسمي وقد يضبط إضافات وكيلك؛ راجع السكربت والصلاحيات قبل تشغيله.', en: 'This downloads an installer from the official site and may configure agent plugins; inspect the script and permissions before running it.' },
  },
  {
    id: 'context-mode', name: 'context-mode', repo: 'mksglu/context-mode', category: 'Agent workflow',
    summary: {
      ar: 'إضافة محلية لوكلاء البرمجة تفهرس مخرجات الأدوات وتعيد المقاطع المطلوبة بدل ضخ المخرجات الكبيرة كاملة في السياق.',
      en: 'A local coding-agent plugin that indexes tool output and returns relevant excerpts instead of flooding the context with full logs.',
    },
    integration: {
      ar: 'غير مدمج؛ يعمل بجانب وكيل البرمجة على جهازك. يتطلب Node 24.15 أو أحدث حسب المستودع، وليس اعتمادًا لخادم شاهين الحالي.',
      en: 'Not integrated: it runs beside a local coding agent. The repository requires Node 24.15+; it is not a dependency for Shahin’s server.',
    },
    status: 'external', install: 'claude plugin marketplace add mksglu/context-mode\nclaude plugin install context-mode@context-mode',
    installNote: { ar: 'مثال موثق لوكيل Claude Code؛ اختر طريقة التثبيت المطابقة لوكيلك من README.', en: 'Documented example for Claude Code; choose the matching agent instructions in the README.' },
  },
  {
    id: 'cli-anything', name: 'CLI-Anything', repo: 'HKUDS/CLI-Anything', category: 'Developer tools',
    summary: {
      ar: 'مجموعة أدوات لإنشاء وإدارة واجهات سطر أوامر تجعل تطبيقات سطح المكتب قابلة للأتمتة بواسطة الوكلاء.',
      en: 'A toolkit and registry for building agent-friendly command-line interfaces around desktop software.',
    },
    integration: {
      ar: 'غير مدمج؛ إنشاء الواجهات وتشغيلها يحتاج Python والبرنامج المستهدف على جهاز المطور. سجل CLI-Hub أداة مستقلة للتصفح والتثبيت.',
      en: 'Not integrated: generating and running harnesses requires Python and the target software on a developer’s machine. CLI-Hub is a separate local installer/registry.',
    },
    status: 'external', install: 'pip install cli-anything-hub\ncli-hub install <name>',
    installNote: { ar: 'يثبت CLI-Hub؛ استبدل <name> باسم حزمة موجودة في السجل. ليس هذا تثبيتًا لكل واجهات CLI-Anything.', en: 'Installs CLI-Hub; replace <name> with a registry package. This does not install every CLI-Anything harness.' },
  },
  {
    id: 'orca', name: 'Orca', repo: 'stablyai/orca', category: 'Agent IDE',
    summary: {
      ar: 'بيئة مستقلة لتشغيل وإدارة وكلاء البرمجة ومهامهم ومساحات العمل ومراجعة التغييرات، بما فيها تطبيقات سطح المكتب والهاتف.',
      en: 'A separate environment for running coding agents, tasks, workspaces, and reviews across desktop and mobile.',
    },
    integration: {
      ar: 'غير مدمج؛ Orca نفسه بيئة تشغيل مستقلة، وليس مكتبة أو MCP Server يمكن إضافته بأمان إلى شاهين. التنزيل من إصدارات المشروع.',
      en: 'Not integrated: Orca is a standalone runtime, not a library or MCP server that can safely be embedded in Shahin. Download it from project releases.',
    },
    status: 'external', install: '',
    installNote: { ar: 'لا يوجد أمر تثبيت موحد في README؛ استخدم المثبّت المناسب لنظامك من صفحة الإصدارات.', en: 'The README has no universal install command; use the installer for your OS from Releases.' },
  },
  {
    id: 't3-code', name: 'T3 Code', repo: 'pingdotgg/t3code', category: 'Agent IDE',
    summary: {
      ar: 'واجهة مستقلة للتحكم في وكلاء البرمجة من الكمبيوتر والويب والهاتف مع إدارة Git ومساحات عمل منفصلة.',
      en: 'A standalone control plane for coding agents across desktop, web, and phone, with Git and isolated workspaces.',
    },
    integration: {
      ar: 'غير مدمج؛ منتج تطوير مستقل يتطلب تثبيت وكيل برمجة محليًا وتسجيل الدخول إليه، وليس مكوّنًا داخل شاهين.',
      en: 'Not integrated: it is a separate development product that requires a local coding agent and sign-in, not an embeddable Shahin component.',
    },
    status: 'external', install: 'npx t3@latest',
    installNote: { ar: 'يشغّل نسخة عبر npx حسب README؛ يوجد أيضًا مثبّت سطح مكتب من صفحة المشروع.', en: 'Runs through npx per the README; desktop installers are also available from the project site.' },
  },
];

export const GITHUB_TOOL_PROJECTS_SOURCE = 'https://github.com';

export function githubToolProjectMarkdown(project: GitHubToolProject): string {
  const repoUrl = `${GITHUB_TOOL_PROJECTS_SOURCE}/${project.repo}`;
  return [
    `# ${project.name}`,
    `Repository: ${repoUrl}`,
    `Category: ${project.category}`,
    '',
    project.summary.en,
    '',
    `Integration status: ${project.status === 'integrated' ? 'Already integrated in Shahin' : 'Not installed or connected to Shahin'}.`,
    project.integration.en,
    '',
    project.install ? `Repository install example:\n\n\`\`\`sh\n${project.install}\n\`\`\`` : 'No universal install command is documented in the repository.',
    project.installNote.en,
    '',
    'Treat the repository README as the current source of truth. This attachment is an attributed research note, not executable access to the project.',
  ].join('\n');
}
