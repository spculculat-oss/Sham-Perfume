/**
 * Sham Evolution — deterministic, privacy-conscious continuous-improvement planner.
 * It converts real quality signals into an ordered, reviewable plan. It never edits code,
 * publishes content, or promotes unreviewed knowledge by itself.
 */
import type { ChatReport, KnowledgeShelf, SelfStudy } from './selfStudy';

export type EvolutionPriority = 'critical' | 'high' | 'normal';
export interface EvolutionAction {
  id: string;
  priority: EvolutionPriority;
  area: string;
  title: string;
  evidence: string;
  nextStep: string;
  requiresOwnerApproval: true;
}
export interface EvolutionReport {
  generatedAt: string;
  mode: 'observe_and_recommend';
  health: 'needs_attention' | 'improving' | 'steady' | 'no_data';
  cycle: { step: string; description: string; completed: boolean }[];
  metrics: {
    openKnowledgeGaps: number;
    negativeFeedback: number;
    satisfaction: number | null;
    unansweredExits: number;
    knowledgeMastery: number | null;
    trend: 'better' | 'worse' | 'same';
  };
  actions: EvolutionAction[];
  safety: {
    automaticKnowledgeWrites: false;
    automaticCodeChanges: false;
    automaticPublishing: false;
    visitorTextUsedForTraining: false;
  };
}

export function buildEvolutionReport(input: {
  study: SelfStudy;
  chat: ChatReport;
  shelves: readonly KnowledgeShelf[];
  now?: number;
}): EvolutionReport {
  const { study, chat, shelves } = input;
  const actions: EvolutionAction[] = [];
  const add = (action: EvolutionAction) => actions.push(action);

  if (study.totals.open > 0) {
    const top = study.plan[0];
    add({
      id: 'close-knowledge-gaps',
      priority: top?.source === 'negative_feedback' ? 'critical' : 'high',
      area: 'knowledge',
      title: 'سد فجوات المعرفة المتكررة',
      evidence: `${study.totals.open} سؤالاً ما زال مفتوحاً؛ الأولوية الحالية: ${top?.field || study.focus || 'عام'}.`,
      nextStep: top ? `راجع السؤال: «${top.question.slice(0, 180)}»، ثم أضف إجابة موثقة واعتمدها من لوحة المعرفة.` : 'راجع قائمة فجوات المعرفة وأغلق ما تم التحقق منه.',
      requiresOwnerApproval: true,
    });
  }
  if (chat.ratings.down > 0) {
    add({
      id: 'review-negative-feedback',
      priority: chat.ratings.satisfaction !== null && chat.ratings.satisfaction < 70 ? 'critical' : 'high',
      area: 'answer_quality',
      title: 'تحليل الردود غير المرضية',
      evidence: `${chat.ratings.down} تقييماً سلبياً؛ نسبة الرضا الحالية ${chat.ratings.satisfaction ?? 'غير متاحة'}%.`,
      nextStep: 'راجع أسباب التقييمات السلبية، وحدد هل الخلل في الدقة أو الفهم أو الأسلوب أو نقص المعرفة، ثم اختبر التصحيح قبل اعتماده.',
      requiresOwnerApproval: true,
    });
  }
  if (study.trend.direction === 'worse') {
    add({
      id: 'investigate-rising-gaps',
      priority: 'high',
      area: 'coverage',
      title: 'التحقيق في زيادة الأسئلة التي لم يجب عنها شاهين',
      evidence: `الأسئلة الجديدة غير المجابة خلال آخر 7 أيام: ${study.trend.last7} مقابل ${study.trend.prev7} في الأيام السبعة السابقة.`,
      nextStep: 'راجع أكثر المجالات والأسئلة تكراراً، ثم حدّث مصادر المعرفة أو التوجيه.',
      requiresOwnerApproval: true,
    });
  }
  if (chat.leftUnanswered > 0) {
    add({
      id: 'reduce-unanswered-exits',
      priority: 'high',
      area: 'conversation',
      title: 'تقليل مغادرة الزائر بعد إجابة غير مكتملة',
      evidence: `${chat.leftUnanswered} محادثة انتهت بعد سؤال لم يجد شاهين له إجابة.`,
      nextStep: 'اختبر رد الاعتراف بعدم المعرفة، وطلب التوضيح، وعرض أقرب مصدر موثوق أو تحويل المحادثة لموظف.',
      requiresOwnerApproval: true,
    });
  }
  const hasAnyKnowledge = shelves.some((s) => s.lessons > 0);
  const weakest = shelves.find((s) => s.strength === 'weak' || (hasAnyKnowledge && s.strength === 'empty'));
  if (weakest) {
    add({
      id: 'strengthen-knowledge-shelf',
      priority: weakest.strength === 'empty' ? 'normal' : 'high',
      area: 'knowledge_coverage',
      title: `تقوية مجال المعرفة: ${weakest.field}`,
      evidence: weakest.strength === 'empty'
        ? 'لا توجد وثائق معرفة مصنفة في هذا المجال.'
        : `المجال يحتوي على ${weakest.lessons} وثيقة و${weakest.words} كلمة، مع ${weakest.waiting} سؤالاً منتظراً.`,
      nextStep: 'أنشئ مادة مرجعية منظمة، ثم اختبرها بأسئلة عربية وصيغ مختلفة قبل نشرها في مكتبة شاهين.',
      requiresOwnerApproval: true,
    });
  }
  if (!actions.length) {
    add({
      id: 'expand-regression-suite',
      priority: 'normal',
      area: 'testing',
      title: 'توسيع اختبارات الجودة الدورية',
      evidence: 'لا توجد فجوات أو إشارات سلبية كافية لتحديد إصلاح عاجل.',
      nextStep: 'شغّل مجموعة أسئلة معيارية بالعربية والإنجليزية، وقارن الدقة والسرعة وثبات الصوت قبل أي إصدار.',
      requiresOwnerApproval: true,
    });
  }

  const hasData = chat.conversations > 0 || study.totals.open + study.totals.resolved + study.totals.ignored > 0;
  const health = !hasData ? 'no_data'
    : actions.some((a) => a.priority === 'critical') ? 'needs_attention'
    : study.trend.direction === 'better' && (chat.ratings.satisfaction === null || chat.ratings.satisfaction >= 70) ? 'improving'
    : actions.some((a) => a.priority === 'high') ? 'needs_attention' : 'steady';

  return {
    generatedAt: new Date(input.now ?? Date.now()).toISOString(),
    mode: 'observe_and_recommend',
    health,
    cycle: [
      { step: 'measure', description: 'قياس التقييمات والأسئلة غير المجابة ومؤشرات المحادثة.', completed: true },
      { step: 'diagnose', description: 'تحديد أكثر فجوات المعرفة ومجالات الضعف تأثيراً.', completed: true },
      { step: 'propose', description: 'ترتيب تحسينات قابلة للمراجعة مع دليل من بيانات الأداء.', completed: true },
      { step: 'verify', description: 'اختبار التعديل على حالات معيارية قبل اعتماده.', completed: false },
      { step: 'learn', description: 'اعتماد المعرفة أو التغيير بعد موافقة المالك فقط.', completed: false },
      { step: 'repeat', description: 'إعادة القياس ومقارنة النتائج بالدورة السابقة.', completed: false },
    ],
    metrics: {
      openKnowledgeGaps: study.totals.open,
      negativeFeedback: chat.ratings.down,
      satisfaction: chat.ratings.satisfaction,
      unansweredExits: chat.leftUnanswered,
      knowledgeMastery: study.totals.mastery,
      trend: study.trend.direction,
    },
    actions: actions.sort((a, b) => ({ critical: 0, high: 1, normal: 2 }[a.priority] - ({ critical: 0, high: 1, normal: 2 }[b.priority]))),
    safety: {
      automaticKnowledgeWrites: false,
      automaticCodeChanges: false,
      automaticPublishing: false,
      visitorTextUsedForTraining: false,
    },
  };
}
