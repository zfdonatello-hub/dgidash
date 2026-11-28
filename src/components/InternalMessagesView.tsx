import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  MailOpen,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import { apiClient } from '../lib/apiClient';
import type { Language } from '../lib/i18n';
import type {
  InternalMessage,
  MessageCategory,
  MessagePriority,
  MessageStatus,
} from '../types/dgi';

const MSG_COPY: Record<
  Language,
  {
    adminTitle: string;
    adminSubtitle: string;
    agentTitle: string;
    agentSubtitle: string;
    totalLabel: string;
    unreadLabel: string;
    openLabel: string;
    resolvedLabel: string;
    refresh: string;
    searchPlaceholder: string;
    allStatuses: string;
    statusOpen: string;
    statusInProgress: string;
    statusResolved: string;
    allCategories: string;
    catTechnical: string;
    catDataIssue: string;
    catAccessRequest: string;
    catGeneral: string;
    prioLow: string;
    prioNormal: string;
    prioHigh: string;
    prioUrgent: string;
    composeTitle: string;
    categoryLabel: string;
    priorityLabel: string;
    structureLabel: string;
    subjectLabel: string;
    subjectPlaceholder: string;
    bodyLabel: string;
    bodyPlaceholder: string;
    sendToAdmin: string;
    sending: string;
    sentSuccess: string;
    myMessagesTitle: string;
    unreadBadge: string;
    emptyAdmin: string;
    emptyAgent: string;
    selectMessagePrompt: string;
    replyPlaceholder: string;
    sendReply: string;
    replyAndResolve: string;
    markStatus: string;
    adminRoleBadge: string;
    agentRoleBadge: string;
    loading: string;
  }
> = {
  fr: {
    adminTitle: 'Messagerie des Agents — Boîte de réception Administrateur',
    adminSubtitle:
      'Espace réservé exclusivement au compte administrateur pour consulter et traiter les messages et incidents signalés par les agents de saisie.',
    agentTitle: 'Écrire à l’Administrateur',
    agentSubtitle:
      'Signalez un problème technique, une anomalie de saisie ou adressez une demande directement à l’administrateur central.',
    totalLabel: 'Total messages',
    unreadLabel: 'Non lus',
    openLabel: 'En attente / En cours',
    resolvedLabel: 'Résolus',
    refresh: 'Actualiser',
    searchPlaceholder: 'Rechercher agent, objet, structure...',
    allStatuses: 'Tous',
    statusOpen: 'Nouveau',
    statusInProgress: 'En cours',
    statusResolved: 'Résolu',
    allCategories: 'Toutes catégories',
    catTechnical: 'Problème technique',
    catDataIssue: 'Anomalie données',
    catAccessRequest: 'Habilitation & accès',
    catGeneral: 'Message général',
    prioLow: 'Basse',
    prioNormal: 'Normale',
    prioHigh: 'Haute',
    prioUrgent: 'Urgente',
    composeTitle: 'Nouveau message / Signalement',
    categoryLabel: 'Catégorie',
    priorityLabel: 'Priorité',
    structureLabel: 'Structure concernée',
    subjectLabel: 'Objet',
    subjectPlaceholder: 'Ex : Erreur lors de l’importation mensuelle...',
    bodyLabel: 'Description détaillée',
    bodyPlaceholder: 'Décrivez le problème rencontré, la période concernée ou votre demande...',
    sendToAdmin: 'Envoyer à l’administrateur',
    sending: 'Envoi...',
    sentSuccess: 'Votre message a bien été transmis à l’administrateur.',
    myMessagesTitle: 'Mes échanges avec l’administrateur',
    unreadBadge: 'Non lu',
    emptyAdmin: 'Aucun message d’agent ne correspond aux critères sélectionnés.',
    emptyAgent: 'Vous n’avez encore envoyé aucun message à l’administrateur.',
    selectMessagePrompt: 'Sélectionnez un message dans la liste pour afficher la conversation et répondre.',
    replyPlaceholder: 'Rédigez votre réponse...',
    sendReply: 'Envoyer la réponse',
    replyAndResolve: 'Répondre et marquer résolu',
    markStatus: 'Statut du ticket :',
    adminRoleBadge: 'Administrateur',
    agentRoleBadge: 'Agent de saisie',
    loading: 'Chargement de la messagerie...',
  },
  ar: {
    adminTitle: 'رسائل الأعوان — صندوق وارد المسؤول',
    adminSubtitle:
      'فضاء حصري لحساب المسؤول للاطلاع على رسائل والمشاكل المبلّغ عنها من طرف أعوان الإدخال ومعالجتها.',
    agentTitle: 'مراسلة المسؤول المركزي',
    agentSubtitle:
      'أبلغ عن مشكلة تقنية أو خلل في البيانات أو أرسل طلباً مباشراً إلى المسؤول المركزي.',
    totalLabel: 'إجمالي الرسائل',
    unreadLabel: 'غير مقروءة',
    openLabel: 'جديدة / قيد المعالجة',
    resolvedLabel: 'محلولة',
    refresh: 'تحديث',
    searchPlaceholder: 'البحث عن عون، موضوع، هيكل...',
    allStatuses: 'الكل',
    statusOpen: 'جديد',
    statusInProgress: 'قيد المعالجة',
    statusResolved: 'محلول',
    allCategories: 'كل الفئات',
    catTechnical: 'مشكلة تقنية',
    catDataIssue: 'خلل في البيانات',
    catAccessRequest: 'طلب صلاحية / دخول',
    catGeneral: 'رسالة عامة',
    prioLow: 'منخفضة',
    prioNormal: 'عادية',
    prioHigh: 'مرتفعة',
    prioUrgent: 'مستعجلة',
    composeTitle: 'رسالة جديدة / التبليغ عن مشكلة',
    categoryLabel: 'الفئة',
    priorityLabel: 'الأولوية',
    structureLabel: 'الهيكل المعني',
    subjectLabel: 'الموضوع',
    subjectPlaceholder: 'مثال: خطأ أثناء استيراد البيانات الشهرية...',
    bodyLabel: 'التفاصيل',
    bodyPlaceholder: 'اشرح المشكلة أو الطلب بالتفصيل مع ذكر الفترة المعنية...',
    sendToAdmin: 'إرسال إلى المسؤول',
    sending: 'جاري الإرسال...',
    sentSuccess: 'تم إرسال رسالتك إلى المسؤول بنجاح.',
    myMessagesTitle: 'مراسلاتي مع المسؤول',
    unreadBadge: 'غير مقروء',
    emptyAdmin: 'لا توجد رسائل مطابقة لمعايير البحث.',
    emptyAgent: 'لم ترسل أي رسالة إلى المسؤول بعد.',
    selectMessagePrompt: 'اختر رسالة من القائمة لعرض المحادثة والرد.',
    replyPlaceholder: 'اكتب ردك هنا...',
    sendReply: 'إرسال الرد',
    replyAndResolve: 'الرد وتحديد كمحلول',
    markStatus: 'حالة التذكرة:',
    adminRoleBadge: 'المسؤول',
    agentRoleBadge: 'عون الإدخال',
    loading: 'جاري تحميل المراسلات...',
  },
  en: {
    adminTitle: 'Agent Messaging — Administrator Inbox',
    adminSubtitle:
      'Exclusive administrator inbox to review, track, and resolve messages and issues reported by data entry agents.',
    agentTitle: 'Message the Administrator',
    agentSubtitle:
      'Report a technical issue, data anomaly, or send a direct support request to the central administrator.',
    totalLabel: 'Total messages',
    unreadLabel: 'Unread',
    openLabel: 'Open / In progress',
    resolvedLabel: 'Resolved',
    refresh: 'Refresh',
    searchPlaceholder: 'Search agent, subject, structure...',
    allStatuses: 'All',
    statusOpen: 'New',
    statusInProgress: 'In progress',
    statusResolved: 'Resolved',
    allCategories: 'All categories',
    catTechnical: 'Technical issue',
    catDataIssue: 'Data anomaly',
    catAccessRequest: 'Access & permissions',
    catGeneral: 'General message',
    prioLow: 'Low',
    prioNormal: 'Normal',
    prioHigh: 'High',
    prioUrgent: 'Urgent',
    composeTitle: 'New Message / Issue Report',
    categoryLabel: 'Category',
    priorityLabel: 'Priority',
    structureLabel: 'Affected structure',
    subjectLabel: 'Subject',
    subjectPlaceholder: 'e.g. Error while importing monthly report...',
    bodyLabel: 'Details',
    bodyPlaceholder: 'Describe the issue, fiscal period, or request in detail...',
    sendToAdmin: 'Send to administrator',
    sending: 'Sending...',
    sentSuccess: 'Your message has been sent to the administrator.',
    myMessagesTitle: 'My messages with administrator',
    unreadBadge: 'Unread',
    emptyAdmin: 'No agent messages match the current filters.',
    emptyAgent: 'You have not sent any messages to the administrator yet.',
    selectMessagePrompt: 'Select a message from the list to view the conversation and reply.',
    replyPlaceholder: 'Write your reply...',
    sendReply: 'Send reply',
    replyAndResolve: 'Reply & mark resolved',
    markStatus: 'Ticket status:',
    adminRoleBadge: 'Administrator',
    agentRoleBadge: 'Data Entry Agent',
    loading: 'Loading messages...',
  },
};

export function InternalMessagesView() {
  const {
    profile,
    units,
    language,
    locUnit,
    notifications,
    refreshMessagesCount,
  } = useDgi();

  const copy = MSG_COPY[language];
  const [messages, setMessages] = useState<InternalMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Admin filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | MessageStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MessageCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Agent compose state
  const [category, setCategory] = useState<MessageCategory>('TECHNICAL');
  const [priority, setPriority] = useState<MessagePriority>('NORMAL');
  const [unitId, setUnitId] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  // Reply state
  const [replyBody, setReplyBody] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const authorizedUnits = useMemo(() => {
    if (!profile) return [];
    let list = units.filter((u) => u.active);
    if (profile.unitId) list = list.filter((u) => u.id === profile.unitId);
    else if (profile.diwId) list = list.filter((u) => u.diwId === profile.diwId);
    else if (profile.driId) list = list.filter((u) => u.driId === profile.driId);
    return list;
  }, [units, profile]);

  useEffect(() => {
    if (!unitId && authorizedUnits.length > 0) {
      setUnitId(profile?.unitId || authorizedUnits[0].id);
    }
  }, [authorizedUnits, profile?.unitId, unitId]);

  const loadMessages = useCallback(async () => {
    if (!profile || (profile.role !== 'admin' && profile.role !== 'agent')) return;
    setLoading(true);
    try {
      const res = await apiClient.getMessages();
      setMessages(res.messages);
      await refreshMessagesCount();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors du chargement.',
      });
    } finally {
      setLoading(false);
    }
  }, [profile, refreshMessagesCount]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  // Live refresh when a message notification arrives
  const latestMessageNotifId = notifications.find(
    (n) => n.type === 'message:created' || n.type === 'message:replied',
  )?.id;

  useEffect(() => {
    if (latestMessageNotifId) {
      void loadMessages();
    }
  }, [latestMessageNotifId, loadMessages]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (q) {
        const hay = `${m.senderName} ${m.senderEmail} ${m.subject} ${m.body} ${m.unitLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [messages, statusFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    if (filteredMessages.length > 0 && !filteredMessages.some((m) => m.id === selectedId)) {
      setSelectedId(filteredMessages[0].id);
    }
  }, [filteredMessages, selectedId]);

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedId) ?? null,
    [messages, selectedId],
  );

  const handleSelectMessage = async (msg: InternalMessage) => {
    setSelectedId(msg.id);
    if (!profile) return;
    const isUnread = profile.role === 'admin' ? !msg.readByAdmin : !msg.readBySender;
    if (isUnread) {
      try {
        await apiClient.markMessageRead(msg.id);
        setMessages((prev) =>
          prev.map((item) =>
            item.id === msg.id
              ? {
                  ...item,
                  readByAdmin: profile.role === 'admin' ? true : item.readByAdmin,
                  readBySender: profile.role === 'agent' ? true : item.readBySender,
                }
              : item,
          ),
        );
        await refreshMessagesCount();
      } catch {
        // Non-blocking
      }
    }
  };

  if (!profile || (profile.role !== 'admin' && profile.role !== 'agent')) {
    return null;
  }

  const isAdmin = profile.role === 'admin';

  const stats = useMemo(() => {
    const total = messages.length;
    const unread = messages.filter((m) => (isAdmin ? !m.readByAdmin : !m.readBySender)).length;
    const open = messages.filter((m) => m.status === 'OPEN' || m.status === 'IN_PROGRESS').length;
    const resolved = messages.filter((m) => m.status === 'RESOLVED').length;
    return { total, unread, open, resolved };
  }, [messages, isAdmin]);

  const categoryLabel = (cat: MessageCategory) => {
    switch (cat) {
      case 'TECHNICAL':
        return copy.catTechnical;
      case 'DATA_ISSUE':
        return copy.catDataIssue;
      case 'ACCESS_REQUEST':
        return copy.catAccessRequest;
      default:
        return copy.catGeneral;
    }
  };

  const priorityLabel = (prio: MessagePriority) => {
    switch (prio) {
      case 'LOW':
        return copy.prioLow;
      case 'HIGH':
        return copy.prioHigh;
      case 'URGENT':
        return copy.prioUrgent;
      default:
        return copy.prioNormal;
    }
  };

  const statusLabel = (st: MessageStatus) => {
    switch (st) {
      case 'IN_PROGRESS':
        return copy.statusInProgress;
      case 'RESOLVED':
        return copy.statusResolved;
      default:
        return copy.statusOpen;
    }
  };

  const statusTone = (st: MessageStatus) => {
    if (st === 'RESOLVED') return 'text-emerald-700';
    if (st === 'IN_PROGRESS') return 'text-amber-700';
    return 'text-blue-700';
  };

  const formatTimestamp = (ts: number) =>
    new Date(ts).toLocaleString(
      language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ',
      { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' },
    );

  const handleCreateMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (subject.trim().length < 3 || body.trim().length < 5) return;
    setSending(true);
    try {
      const res = await apiClient.sendMessage({
        category,
        priority,
        subject: subject.trim(),
        body: body.trim(),
        unitId: unitId || undefined,
      });
      setMessages((prev) => [res.message, ...prev]);
      setSelectedId(res.message.id);
      setSubject('');
      setBody('');
      setFeedback({ type: 'success', text: copy.sentSuccess });
      await refreshMessagesCount();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur',
      });
    } finally {
      setSending(false);
    }
  };

  const handleSendReply = async (nextStatus?: MessageStatus) => {
    if (!selectedMessage || replyBody.trim().length < 2) return;
    setReplyBusy(true);
    setFeedback(null);
    try {
      const res = await apiClient.replyToMessage({
        messageId: selectedMessage.id,
        body: replyBody.trim(),
        nextStatus,
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === res.message.id ? res.message : m)),
      );
      setReplyBody('');
      await refreshMessagesCount();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur',
      });
    } finally {
      setReplyBusy(false);
    }
  };

  const handleChangeStatus = async (status: MessageStatus) => {
    if (!selectedMessage || !isAdmin) return;
    setStatusBusy(true);
    try {
      const res = await apiClient.updateMessageStatus({
        messageId: selectedMessage.id,
        status,
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === res.message.id ? res.message : m)),
      );
      await refreshMessagesCount();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur',
      });
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isAdmin ? copy.adminTitle : copy.agentTitle}
            </h1>
          </div>
          <p className="text-sm text-slate-600 mt-1 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{isAdmin ? copy.adminSubtitle : copy.agentSubtitle}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadMessages()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{copy.refresh}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 rtl:lg:divide-x-reverse">
        <div className="p-4">
          <div className="text-xs text-slate-500">{copy.totalLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {stats.total}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">{copy.unreadLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {stats.unread}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">{copy.openLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {stats.open}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">{copy.resolvedLabel}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-700 mt-1">
            {stats.resolved}
          </div>
        </div>
      </div>

      {/* Agent Compose Form (Agents Only) */}
      {!isAdmin && (
        <form
          onSubmit={handleCreateMessage}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MessageSquare className="w-4 h-4 text-emerald-700" />
            <span>{copy.composeTitle}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {copy.categoryLabel}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MessageCategory)}
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="TECHNICAL">{copy.catTechnical}</option>
                <option value="DATA_ISSUE">{copy.catDataIssue}</option>
                <option value="ACCESS_REQUEST">{copy.catAccessRequest}</option>
                <option value="GENERAL">{copy.catGeneral}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {copy.priorityLabel}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as MessagePriority)}
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="LOW">{copy.prioLow}</option>
                <option value="NORMAL">{copy.prioNormal}</option>
                <option value="HIGH">{copy.prioHigh}</option>
                <option value="URGENT">{copy.prioUrgent}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {copy.structureLabel}
              </label>
              <select
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                {authorizedUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {locUnit(u)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {copy.subjectLabel}
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={copy.subjectPlaceholder}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {copy.bodyLabel}
            </label>
            <textarea
              required
              minLength={5}
              maxLength={3000}
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={copy.bodyPlaceholder}
              className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sending || subject.trim().length < 3 || body.trim().length < 5}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? copy.sending : copy.sendToAdmin}</span>
            </button>
          </div>
        </form>
      )}

      {/* Inbox / Threads Split Container */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-slate-900">
            {isAdmin ? copy.adminTitle.split('—')[0].trim() : copy.myMessagesTitle}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={copy.searchPlaceholder}
                    className="h-9 ps-8 pe-3 text-xs border border-slate-300 rounded-lg w-52"
                  />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | MessageCategory)}
                  className="h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
                >
                  <option value="ALL">{copy.allCategories}</option>
                  <option value="TECHNICAL">{copy.catTechnical}</option>
                  <option value="DATA_ISSUE">{copy.catDataIssue}</option>
                  <option value="ACCESS_REQUEST">{copy.catAccessRequest}</option>
                  <option value="GENERAL">{copy.catGeneral}</option>
                </select>
              </>
            )}

            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg">
              {(['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? copy.allStatuses : statusLabel(st)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Master-Detail Split */}
        {loading && messages.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">{copy.loading}</div>
        ) : filteredMessages.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {isAdmin ? copy.emptyAdmin : copy.emptyAgent}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
            {/* Thread List */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-e border-slate-200 divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {filteredMessages.map((msg) => {
                const isSelected = selectedMessage?.id === msg.id;
                const isUnread = isAdmin ? !msg.readByAdmin : !msg.readBySender;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => void handleSelectMessage(msg)}
                    className={`w-full text-left rtl:text-right p-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isUnread ? (
                          <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        ) : (
                          <MailOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className={`truncate ${isUnread ? 'font-bold text-slate-900' : 'font-medium text-slate-800'}`}>
                          {isAdmin ? msg.senderName : categoryLabel(msg.category)}
                        </span>
                        {isUnread && (
                          <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                            · {copy.unreadBadge}
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                        {formatTimestamp(msg.updatedAt)}
                      </span>
                    </div>

                    <div className={`text-sm mt-1 truncate ${isUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-800'}`}>
                      {msg.subject}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-500">
                      <span className="truncate">
                        {msg.unitLabel} · {priorityLabel(msg.priority)}
                      </span>
                      <span className={`font-medium shrink-0 ${statusTone(msg.status)}`}>
                        {statusLabel(msg.status)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detail & Conversation Pane */}
            <div className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
              {!selectedMessage ? (
                <div className="flex-1 flex items-center justify-center text-sm text-slate-500 text-center py-12">
                  {copy.selectMessagePrompt}
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    <div className="pb-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 break-words">
                          {selectedMessage.subject}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          <span>{selectedMessage.senderName}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-mono">{selectedMessage.senderEmail}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{selectedMessage.unitLabel}</span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span>{categoryLabel(selectedMessage.category)}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>
                            {copy.priorityLabel}: {priorityLabel(selectedMessage.priority)}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatTimestamp(selectedMessage.createdAt)}
                          </span>
                        </p>
                      </div>

                      {isAdmin ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-slate-500">{copy.markStatus}</span>
                          <select
                            value={selectedMessage.status}
                            disabled={statusBusy}
                            onChange={(e) => void handleChangeStatus(e.target.value as MessageStatus)}
                            className="h-8 px-2.5 text-xs font-medium border border-slate-300 rounded-lg bg-white cursor-pointer"
                          >
                            <option value="OPEN">{copy.statusOpen}</option>
                            <option value="IN_PROGRESS">{copy.statusInProgress}</option>
                            <option value="RESOLVED">{copy.statusResolved}</option>
                          </select>
                        </div>
                      ) : (
                        <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusTone(selectedMessage.status)}`}>
                          {selectedMessage.status === 'RESOLVED' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          <span>{statusLabel(selectedMessage.status)}</span>
                        </div>
                      )}
                    </div>

                    {/* Original Message */}
                    <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed bg-slate-50 p-4 rounded-lg border border-slate-200">
                      {selectedMessage.body}
                    </div>

                    {/* Replies */}
                    {selectedMessage.replies.length > 0 && (
                      <div className="divide-y divide-slate-100 border-t border-slate-200 pt-2">
                        {selectedMessage.replies.map((reply) => {
                          const fromAdmin = reply.authorRole === 'admin';
                          return (
                            <div key={reply.id} className="py-3 space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">
                                    {reply.authorName}
                                  </span>
                                  <span className="text-slate-400" aria-hidden="true">·</span>
                                  <span className={fromAdmin ? 'font-medium text-emerald-700' : 'text-slate-500'}>
                                    {fromAdmin ? copy.adminRoleBadge : copy.agentRoleBadge}
                                  </span>
                                </div>
                                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                                  {formatTimestamp(reply.createdAt)}
                                </span>
                              </div>
                              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                                {reply.body}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Reply Composer */}
                  <div className="pt-4 border-t border-slate-200 space-y-2.5">
                    <textarea
                      rows={3}
                      maxLength={3000}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder={copy.replyPlaceholder}
                      className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {isAdmin && selectedMessage.status !== 'RESOLVED' && (
                        <button
                          type="button"
                          disabled={replyBusy || replyBody.trim().length < 2}
                          onClick={() => void handleSendReply('RESOLVED')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{copy.replyAndResolve}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={replyBusy || replyBody.trim().length < 2}
                        onClick={() => void handleSendReply()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{replyBusy ? copy.sending : copy.sendReply}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
