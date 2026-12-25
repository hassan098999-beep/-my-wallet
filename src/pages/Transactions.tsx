import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppContext } from "../store/AppContext";
import { cn, hapticFeedback, safeParseISO } from "../utils";
import { isBefore, isSameDay } from "date-fns";
import { DownloadCloud, Download, Banknote, CreditCard, ArrowDownUp, History, Wallet } from "lucide-react";
import { Account, Category, Expense, PaymentMethod } from "../types";

import { useWindowSize } from "../hooks/useWindowSize";
import { useDebounce } from "../hooks/useDebounce";

import PageHeader from "../components/ui/PageHeader";
import { SeptemberToAugustBanner } from "../components/SeptemberToAugustBanner";
import { TransactionsSummary } from "../components/transactions/TransactionsSummary";
import { TransactionsFilters } from "../components/transactions/TransactionsFilters";
import { TransactionsList } from "../components/transactions/TransactionsList";

const TransactionsChart = lazy(() =>
  import("../components/transactions/TransactionsChart").then((m) => ({
    default: m.TransactionsChart,
  }))
);
const EditTransactionModal = lazy(() =>
  import("../components/transactions/EditTransactionModal").then((m) => ({
    default: m.EditTransactionModal,
  }))
);
const SplitExpenseModal = lazy(() => import("../components/transactions/SplitExpenseModal"));
const QuickEditAmountModal = lazy(() =>
  import("../components/transactions/QuickEditAmountModal").then((m) => ({
    default: m.QuickEditAmountModal,
  }))
);
const DeleteConfirmModal = lazy(() =>
  import("../components/transactions/DeleteConfirmModal").then((m) => ({
    default: m.DeleteConfirmModal,
  }))
);
const ExportReportModal = lazy(() => import("../components/ExportReportModal"));
const BulkActionsBar = lazy(() =>
  import("../components/transactions/BulkActionsBar").then((m) => ({
    default: m.BulkActionsBar,
  }))
);
const IncomePage = lazy(() => import("./settings/Income"));

const PAGE_SIZE = 20;

const getPaymentLabel = (method: PaymentMethod) => {
  switch (method) {
    case "cash":
      return "كاش";
    case "card":
      return "بطاقة";
    case "transfer":
      return "تحويل";
    default:
      return method;
  }
};

const getPaymentIcon = (method: PaymentMethod) => {
  switch (method) {
    case "cash":
      return <Banknote size={14} />;
    case "card":
      return <CreditCard size={14} />;
    case "transfer":
      return <ArrowDownUp size={14} />;
    default:
      return <CreditCard size={14} />;
  }
};

const Transactions = () => {
  const { width } = useWindowSize();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: "all" | "income" =
    searchParams.get("tab") === "income" ? "income" : "all";
  const [displayLimit, setDisplayLimit] = useState(20);

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  const [transactionType, setTransactionType] = useState<
    "all" | "expense" | "income"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [sortField, setSortField] = useState<"date" | "amount">("date");
  const [accountFilter, setAccountFilter] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    PaymentMethod | "all"
  >("all");
  const [showFilters, setShowFilters] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const {
    expenses,
    income,
    categories,
    accounts,
    currency,
    updateExpense,
    deleteExpense,
    bulkUpdateExpenses,
    bulkUpdateIncome,
    bulkDeleteTransactions,
    updateIncome,
    deleteIncome,
    addExpense,
    addIncome,
    splitExpense,
    addRecurringExpense,
  } = useAppContext()!;

  const [splittingExpense, setSplittingExpense] = useState<Expense | null>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{
    id: string;
    type: "expense" | "income";
  } | null>(null);

  const transactionToDelete = useMemo(() => {
    if (!showDeleteConfirm) return null;
    return showDeleteConfirm.type === "expense"
      ? expenses.find((e) => e.id === showDeleteConfirm.id)
      : income.find((i) => i.id === showDeleteConfirm.id);
  }, [showDeleteConfirm, expenses, income]);

  const [editingTransaction, setEditingTransaction] = useState<any | null>(
    null,
  );
  const [quickEditingTransaction, setQuickEditingTransaction] = useState<any | null>(null);

  const [editAmount, setEditAmount] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editAccountId, setEditAccountId] = useState("");
  const [editSubcategoryId, setEditSubcategoryId] = useState("");
  const [editSource, setEditSource] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editPaymentMethod, setEditPaymentMethod] =
    useState<PaymentMethod>("cash");
  const [editNote, setEditNote] = useState("");

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const accountMap = useMemo(() => {
    const map = new Map<string, Account>();
    for (const a of accounts) map.set(a.id, a);
    return map;
  }, [accounts]);

  // Single merged source list reused across filtering, prev-period stats, and bulk selection
  const allTransactions = useMemo(
    () => [
      ...expenses.map((e) => ({ ...e, type: "expense" as const })),
      ...income.map((i) => ({ ...i, type: "income" as const })),
    ],
    [expenses, income]
  );

  // Reset pagination when active search/filter/sort criteria change
  useEffect(() => {
    setDisplayLimit(PAGE_SIZE);
  }, [
    debouncedSearchTerm,
    transactionType,
    categoryFilter,
    typeFilter,
    startDate,
    endDate,
    minAmount,
    maxAmount,
    sortOrder,
    sortField,
    accountFilter,
    paymentMethodFilter,
  ]);

  const filteredTransactions = useMemo(() => {
    const parsedStartDate = startDate ? safeParseISO(startDate) : null;
    const parsedEndDate = endDate ? safeParseISO(endDate) : null;
    const minVal = minAmount ? parseFloat(minAmount) : null;
    const maxVal = maxAmount ? parseFloat(maxAmount) : null;
    const lowerSearchTerm = debouncedSearchTerm.trim().toLowerCase();
    const categorySet = categoryFilter.length > 0 ? new Set(categoryFilter) : null;

    return allTransactions
      .filter((t) => {
        const isExpense = t.type === "expense";
        const cat = isExpense ? categoryMap.get((t as any).categoryId) : undefined;

        if (transactionType !== "all" && t.type !== transactionType) return false;
        if (categorySet && (!isExpense || !categorySet.has((t as any).categoryId))) return false;
        if (typeFilter && (!isExpense || cat?.type !== typeFilter)) return false;
        if (accountFilter && t.accountId !== accountFilter) return false;
        if (
          paymentMethodFilter !== "all" &&
          (!isExpense || (t as any).paymentMethod !== paymentMethodFilter)
        ) {
          return false;
        }
        if (minVal !== null && !Number.isNaN(minVal) && t.amount < minVal) return false;
        if (maxVal !== null && !Number.isNaN(maxVal) && t.amount > maxVal) return false;

        if (lowerSearchTerm) {
          const matchesSearch = isExpense
            ? ((t as any).note || "").toLowerCase().includes(lowerSearchTerm) ||
              (cat?.name || "").toLowerCase().includes(lowerSearchTerm)
            : ((t as any).source || "").toLowerCase().includes(lowerSearchTerm);
          if (!matchesSearch) return false;
        }

        if (parsedStartDate || parsedEndDate) {
          const tDate = t.parsedDate || safeParseISO(t.date);
          if (parsedStartDate && !isBefore(parsedStartDate, tDate) && !isSameDay(parsedStartDate, tDate)) {
            return false;
          }
          if (parsedEndDate && !isBefore(tDate, parsedEndDate) && !isSameDay(tDate, parsedEndDate)) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (sortField === "amount") {
          return sortOrder === "desc" ? b.amount - a.amount : a.amount - b.amount;
        }
        const dateA = (a.parsedDate || safeParseISO(a.date)).getTime();
        const dateB = (b.parsedDate || safeParseISO(b.date)).getTime();
        return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
      });
  }, [
    allTransactions,
    categoryMap,
    debouncedSearchTerm,
    transactionType,
    categoryFilter,
    typeFilter,
    startDate,
    endDate,
    minAmount,
    maxAmount,
    sortOrder,
    sortField,
    accountFilter,
    paymentMethodFilter,
  ]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (categoryFilter.length > 0) count++;
    if (typeFilter) count++;
    if (startDate) count++;
    if (endDate) count++;
    if (accountFilter) count++;
    if (paymentMethodFilter !== "all") count++;
    if (minAmount) count++;
    if (maxAmount) count++;
    return count;
  }, [
    categoryFilter,
    typeFilter,
    startDate,
    endDate,
    accountFilter,
    paymentMethodFilter,
    minAmount,
    maxAmount,
  ]);

  const activeFiltersList = useMemo(() => {
    const list: { id: string; label: string; clear: () => void }[] = [];
    if (categoryFilter.length > 0) {
      const selectedNames = categories
        .filter((c) => categoryFilter.includes(c.id))
        .map((c) => c.name);
      const labelText =
        selectedNames.length <= 2
          ? selectedNames.join("، ")
          : `${selectedNames.slice(0, 2).join("، ")} +${selectedNames.length - 2}`;
      list.push({
        id: "category",
        label: `الفئات: ${labelText || categoryFilter.length}`,
        clear: () => setCategoryFilter([]),
      });
    }
    if (typeFilter) {
      const typeLabel =
        typeFilter === "need"
          ? "احتياجات"
          : typeFilter === "want"
            ? "رغبات"
            : "ادخار";
      list.push({
        id: "type",
        label: `النوع: ${typeLabel}`,
        clear: () => setTypeFilter(""),
      });
    }
    if (startDate) {
      list.push({
        id: "startDate",
        label: `من: ${startDate}`,
        clear: () => setStartDate(""),
      });
    }
    if (endDate) {
      list.push({
        id: "endDate",
        label: `إلى: ${endDate}`,
        clear: () => setEndDate(""),
      });
    }
    if (accountFilter) {
      const accName = accountMap.get(accountFilter)?.name || "حساب";
      list.push({
        id: "account",
        label: `الحساب: ${accName}`,
        clear: () => setAccountFilter(""),
      });
    }
    if (paymentMethodFilter !== "all") {
      const payLabel =
        paymentMethodFilter === "cash"
          ? "كاش"
          : paymentMethodFilter === "card"
            ? "بطاقة"
            : "تحويل";
      list.push({
        id: "payment",
        label: `الدفع: ${payLabel}`,
        clear: () => setPaymentMethodFilter("all"),
      });
    }
    if (minAmount) {
      list.push({
        id: "minAmount",
        label: `أدنى: ${minAmount}`,
        clear: () => setMinAmount(""),
      });
    }
    if (maxAmount) {
      list.push({
        id: "maxAmount",
        label: `أقصى: ${maxAmount}`,
        clear: () => setMaxAmount(""),
      });
    }
    return list;
  }, [
    categoryFilter,
    typeFilter,
    startDate,
    endDate,
    accountFilter,
    paymentMethodFilter,
    minAmount,
    maxAmount,
    categories,
    accountMap,
  ]);

  const handleDatePreset = useCallback(
    (preset: "today" | "week" | "month" | "year" | "all") => {
      hapticFeedback("light");
      const today = new Date();
      switch (preset) {
        case "today": {
          const todayStr = today.toISOString().split("T")[0];
          setStartDate(todayStr);
          setEndDate(todayStr);
          break;
        }
        case "week": {
          const first = today.getDate() - today.getDay();
          const firstDay = new Date(today.getFullYear(), today.getMonth(), first);
          const lastDay = new Date(today.getFullYear(), today.getMonth(), first + 6);
          setStartDate(firstDay.toISOString().split("T")[0]);
          setEndDate(lastDay.toISOString().split("T")[0]);
          break;
        }
        case "month": {
          const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
          const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
          setStartDate(firstDay.toISOString().split("T")[0]);
          setEndDate(lastDay.toISOString().split("T")[0]);
          break;
        }
        case "year": {
          const currentYear = today.getFullYear();
          setStartDate(`${currentYear}-01-01`);
          setEndDate(`${currentYear}-12-31`);
          break;
        }
        case "all":
        default:
          setStartDate("");
          setEndDate("");
          break;
      }
    },
    []
  );

  const clearAllFilters = useCallback(() => {
    setSearchTerm("");
    setCategoryFilter([]);
    setTypeFilter("");
    setStartDate("");
    setEndDate("");
    setMinAmount("");
    setMaxAmount("");
    setSortField("date");
    setSortOrder("desc");
    setAccountFilter("");
    setPaymentMethodFilter("all");
  }, []);

  const prevDateRange = useMemo(() => {
    if (!startDate || !endDate) return null;
    const parsedStart = safeParseISO(startDate);
    const parsedEnd = safeParseISO(endDate);
    const duration = parsedEnd.getTime() - parsedStart.getTime();
    const shift = duration + 24 * 60 * 60 * 1000;
    return {
      start: new Date(parsedStart.getTime() - shift),
      end: new Date(parsedEnd.getTime() - shift),
    };
  }, [startDate, endDate]);

  const { prevTotalIncome, prevTotalExpenses } = useMemo(() => {
    if (!prevDateRange) return { prevTotalIncome: null, prevTotalExpenses: null };
    const lowerSearchTerm = debouncedSearchTerm.trim().toLowerCase();
    const categorySet = categoryFilter.length > 0 ? new Set(categoryFilter) : null;
    const minVal = minAmount ? parseFloat(minAmount) : null;
    const maxVal = maxAmount ? parseFloat(maxAmount) : null;

    let pIncome = 0;
    let pExpenses = 0;

    for (const t of allTransactions) {
      if ((t as any).isTransfer) continue;
      const isExpense = t.type === "expense";
      if (transactionType !== "all" && t.type !== transactionType) continue;
      if (categorySet && (!isExpense || !categorySet.has((t as any).categoryId))) continue;
      if (accountFilter && t.accountId !== accountFilter) continue;
      if (
        paymentMethodFilter !== "all" &&
        (!isExpense || (t as any).paymentMethod !== paymentMethodFilter)
      ) {
        continue;
      }
      if (minVal !== null && !Number.isNaN(minVal) && t.amount < minVal) continue;
      if (maxVal !== null && !Number.isNaN(maxVal) && t.amount > maxVal) continue;

      const cat = isExpense ? categoryMap.get((t as any).categoryId) : undefined;
      if (typeFilter && (!isExpense || cat?.type !== typeFilter)) continue;

      if (lowerSearchTerm) {
        const matchesSearch = isExpense
          ? ((t as any).note || "").toLowerCase().includes(lowerSearchTerm) ||
            (cat?.name || "").toLowerCase().includes(lowerSearchTerm)
          : ((t as any).source || "").toLowerCase().includes(lowerSearchTerm);
        if (!matchesSearch) continue;
      }

      const tDate = t.parsedDate || safeParseISO(t.date);
      if (
        (isBefore(prevDateRange.start, tDate) || isSameDay(prevDateRange.start, tDate)) &&
        (isBefore(tDate, prevDateRange.end) || isSameDay(tDate, prevDateRange.end))
      ) {
        if (isExpense) pExpenses += t.amount;
        else pIncome += t.amount;
      }
    }

    return { prevTotalIncome: pIncome, prevTotalExpenses: pExpenses };
  }, [
    prevDateRange,
    allTransactions,
    categoryMap,
    debouncedSearchTerm,
    transactionType,
    categoryFilter,
    typeFilter,
    minAmount,
    maxAmount,
    accountFilter,
    paymentMethodFilter,
  ]);

  // Single-pass summary calculation across filteredTransactions
  const { totalIncome, totalExpenses, dailyAverageExpense, daysCount, topTransaction } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    let expCount = 0;
    let minMs = Infinity;
    let maxMs = -Infinity;
    let maxNonTransfer: any = null;
    let maxAny: any = null;

    for (const t of filteredTransactions) {
      if (!maxAny || t.amount > maxAny.amount) maxAny = t;
      if ((t as any).isTransfer) continue;
      if (!maxNonTransfer || t.amount > maxNonTransfer.amount) maxNonTransfer = t;

      if (t.type === "income") {
        inc += t.amount;
      } else {
        exp += t.amount;
        expCount++;
        const ms = (t.parsedDate || safeParseISO(t.date)).getTime();
        if (!Number.isNaN(ms)) {
          if (ms < minMs) minMs = ms;
          if (ms > maxMs) maxMs = ms;
        }
      }
    }

    let days = 1;
    let avg = 0;
    if (expCount > 0 && exp > 0) {
      if (startDate && endDate) {
        const sMs = safeParseISO(startDate).getTime();
        const eMs = safeParseISO(endDate).getTime();
        if (!Number.isNaN(sMs) && !Number.isNaN(eMs) && eMs >= sMs) {
          days = Math.max(1, Math.ceil((eMs - sMs) / (1000 * 60 * 60 * 24)) + 1);
        }
      } else if (minMs !== Infinity && maxMs !== -Infinity) {
        days = Math.max(1, Math.ceil((maxMs - minMs) / (1000 * 60 * 60 * 24)) + 1);
      }
      avg = exp / days;
    }

    const maxTx = maxNonTransfer || maxAny;
    let topTx: {
      amount: number;
      categoryName: string;
      type: "expense" | "income";
      note: string;
    } | null = null;

    if (maxTx) {
      const isExpense = maxTx.type === "expense";
      const cat = isExpense ? categoryMap.get(maxTx.categoryId) : undefined;
      topTx = {
        amount: maxTx.amount,
        categoryName: isExpense
          ? cat?.name || maxTx.note || "مصروف"
          : maxTx.source || "دخل",
        type: maxTx.type as "expense" | "income",
        note: maxTx.note || "",
      };
    }

    return {
      totalIncome: inc,
      totalExpenses: exp,
      dailyAverageExpense: avg,
      daysCount: days,
      topTransaction: topTx,
    };
  }, [filteredTransactions, startDate, endDate, categoryMap]);

  const incomeDiff = useMemo(() => {
    if (prevTotalIncome === null) return null;
    return prevTotalIncome > 0
      ? ((totalIncome - prevTotalIncome) / prevTotalIncome) * 100
      : totalIncome > 0
      ? 100
      : 0;
  }, [totalIncome, prevTotalIncome]);

  const expenseDiff = useMemo(() => {
    if (prevTotalExpenses === null) return null;
    return prevTotalExpenses > 0
      ? ((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100
      : totalExpenses > 0
      ? 100
      : 0;
  }, [totalExpenses, prevTotalExpenses]);

  const categoryData = useMemo(() => {
    const targetType = transactionType === "income" ? "income" : "expense";
    if (targetType === "income") {
      const sources: Record<string, number> = {};
      for (const t of filteredTransactions) {
        if (t.type !== "income") continue;
        const source = (t as any).source || "أخرى";
        sources[source] = (sources[source] || 0) + t.amount;
      }
      return Object.entries(sources)
        .map(([name, value]) => ({ name, value, color: "#10b981" }))
        .sort((a, b) => b.value - a.value);
    }

    const cats: Record<string, { value: number; color: string; name: string }> = {};
    for (const t of filteredTransactions) {
      if (t.type !== "expense") continue;
      const cat = categoryMap.get((t as any).categoryId);
      if (!cat) continue;
      if (!cats[cat.id]) {
        cats[cat.id] = { value: 0, color: cat.color, name: cat.name };
      }
      cats[cat.id].value += t.amount;
    }
    return Object.values(cats).sort((a, b) => b.value - a.value);
  }, [filteredTransactions, transactionType, categoryMap]);

  const visibleTransactions = useMemo(
    () => filteredTransactions.slice(0, displayLimit),
    [filteredTransactions, displayLimit]
  );

  const hasMore = filteredTransactions.length > displayLimit;

  const loadMore = useCallback(() => {
    setDisplayLimit((prev) => prev + PAGE_SIZE);
  }, []);

  const handleToggleSelectTransaction = useCallback((transaction: any) => {
    const key = `${transaction.type}-${transaction.id}`;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const handleToggleSelectionMode = useCallback(() => {
    hapticFeedback("medium");
    setIsSelectionMode((prev) => {
      if (prev) setSelectedKeys(new Set());
      return !prev;
    });
  }, []);

  const handleSelectAllVisible = useCallback(() => {
    hapticFeedback("light");
    const visibleKeys = visibleTransactions.map((t) => `${t.type}-${t.id}`);
    setSelectedKeys((prev) => {
      const allSelected = visibleKeys.every((k) => prev.has(k));
      const next = new Set(prev);
      if (allSelected) {
        visibleKeys.forEach((k) => next.delete(k));
      } else {
        visibleKeys.forEach((k) => next.add(k));
      }
      return next;
    });
  }, [visibleTransactions]);

  const selectedTransactionsToDelete = useMemo(() => {
    if (selectedKeys.size === 0) return [];
    return allTransactions.filter((t) => selectedKeys.has(`${t.type}-${t.id}`));
  }, [selectedKeys, allTransactions]);

  const selectedExpenses = useMemo(
    () => selectedTransactionsToDelete.filter((t) => t.type === "expense"),
    [selectedTransactionsToDelete]
  );

  const selectedTotalAmount = useMemo(
    () => selectedTransactionsToDelete.reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
    [selectedTransactionsToDelete]
  );

  const exportTransactionsCsv = useCallback(
    (rows: any[], fileLabel: string) => {
      if (rows.length === 0) {
        toast.error("لا توجد عمليات للتصدير");
        return;
      }
      try {
        const header = ["التاريخ", "النوع", "المبلغ", "الفئة / المصدر", "الحساب", "طريقة الدفع", "ملاحظة"];
        const csvRows = rows.map((t) => {
          const isExpense = t.type === "expense";
          const catOrSource = isExpense
            ? categoryMap.get(t.categoryId)?.name || t.categoryId
            : t.source || "دخل";
          const accName = accountMap.get(t.accountId)?.name || "";
          const payLabel = isExpense ? getPaymentLabel(t.paymentMethod) : "إيداع";
          return [
            t.date,
            isExpense ? "مصروف" : "دخل",
            Number(t.amount || 0).toFixed(3),
            catOrSource,
            accName,
            payLabel,
            t.note || "",
          ]
            .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
            .join(",");
        });
        const csv = "\uFEFF" + [header.join(","), ...csvRows].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const dateStamp = new Date().toISOString().split("T")[0];
        a.download = `masarifi-${fileLabel}-${dateStamp}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        hapticFeedback("success");
        toast.success(`تم تصدير ${rows.length} عملية إلى CSV`);
      } catch {
        toast.error("تعذر تصدير الملف");
      }
    },
    [categoryMap, accountMap]
  );

  const handleBulkChangeCategory = useCallback(
    async (categoryId: string) => {
      const expIds = selectedExpenses.map((t) => t.id);
      if (expIds.length === 0) return;
      await bulkUpdateExpenses(expIds, { categoryId, subcategoryId: undefined });
      const catName = categoryMap.get(categoryId)?.name || "الفئة الجديدة";
      toast.success(`تم نقل ${expIds.length} مصروف إلى "${catName}"`);
      setSelectedKeys(new Set());
      setIsSelectionMode(false);
    },
    [selectedExpenses, bulkUpdateExpenses, categoryMap]
  );

  const handleBulkChangeAccount = useCallback(
    async (accountId: string) => {
      const expIds = selectedTransactionsToDelete
        .filter((t) => t.type === "expense")
        .map((t) => t.id);
      const incIds = selectedTransactionsToDelete
        .filter((t) => t.type === "income")
        .map((t) => t.id);
      if (expIds.length > 0) await bulkUpdateExpenses(expIds, { accountId });
      if (incIds.length > 0) await bulkUpdateIncome(incIds, { accountId });
      const accName = accountMap.get(accountId)?.name || "الحساب الجديد";
      toast.success(`تم نقل ${expIds.length + incIds.length} عملية إلى "${accName}"`);
      setSelectedKeys(new Set());
      setIsSelectionMode(false);
    },
    [selectedTransactionsToDelete, bulkUpdateExpenses, bulkUpdateIncome, accountMap]
  );

  const handleBulkDelete = useCallback(async () => {
    if (selectedTransactionsToDelete.length === 0) return;
    try {
      const expIds = selectedTransactionsToDelete
        .filter((t) => t.type === "expense")
        .map((t) => t.id);
      const incIds = selectedTransactionsToDelete
        .filter((t) => t.type === "income")
        .map((t) => t.id);
      await bulkDeleteTransactions(expIds, incIds);
      setSelectedKeys(new Set());
      setShowBulkDeleteConfirm(false);
      setIsSelectionMode(false);
      hapticFeedback("success");
    } catch {
      toast.error("فشل حذف العمليات المحددة");
    }
  }, [selectedTransactionsToDelete, bulkDeleteTransactions]);

  const handleDeleteConfirmRequest = useCallback((id: string, type: "expense" | "income") => {
    setShowDeleteConfirm({ id, type });
  }, []);

  const handleResetFiltersAction = useCallback(() => {
    hapticFeedback("heavy");
    clearAllFilters();
  }, [clearAllFilters]);

  const handleDelete = useCallback(
    async (id: string, type: "expense" | "income") => {
      try {
        if (type === "expense") {
          await deleteExpense(id);
        } else {
          await deleteIncome(id);
        }
        setShowDeleteConfirm(null);
        hapticFeedback("success");
      } catch {
        toast.error("فشل حذف العملية");
      }
    },
    [deleteExpense, deleteIncome]
  );

  const handleEditClick = useCallback((transaction: any) => {
    setEditingTransaction(transaction);
    setEditAmount(transaction.amount.toString());
    setEditDate(transaction.date);
    setEditAccountId(transaction.accountId || "");

    if (transaction.type === "expense") {
      setEditCategoryId(transaction.categoryId);
      setEditSubcategoryId(transaction.subcategoryId || "");
      setEditPaymentMethod(transaction.paymentMethod);
      setEditNote(transaction.note || "");
    } else {
      setEditSource(transaction.source);
    }
  }, []);

  const handleEditAmountClick = useCallback((transaction: any) => {
    setQuickEditingTransaction(transaction);
  }, []);

  const handleQuickSaveAmount = useCallback(
    async (transaction: any, newAmount: number) => {
      try {
        if (transaction.type === "expense") {
          await updateExpense(transaction.id, { amount: newAmount });
        } else {
          await updateIncome(transaction.id, { amount: newAmount });
        }
        toast.success("تم تحديث مبلغ العملية بنجاح");
        hapticFeedback("success");
      } catch (error) {
        toast.error("فشل تحديث مبلغ العملية");
        throw error;
      }
    },
    [updateExpense, updateIncome]
  );

  const handleUpdate = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingTransaction) return;

      try {
        const updates = {
          amount: parseFloat(editAmount),
          date: editDate,
          accountId: editAccountId || undefined,
        };

        if (editingTransaction.type === "expense") {
          await updateExpense(editingTransaction.id, {
            ...updates,
            categoryId: editCategoryId,
            subcategoryId: editSubcategoryId || undefined,
            paymentMethod: editPaymentMethod,
            note: editNote,
          });
        } else {
          await updateIncome(editingTransaction.id, {
            ...updates,
            source: editSource,
          });
        }

        toast.success("تم تحديث العملية بنجاح");
        setEditingTransaction(null);
        hapticFeedback("success");
      } catch {
        toast.error("فشل تحديث العملية");
      }
    },
    [
      editingTransaction,
      editAmount,
      editDate,
      editAccountId,
      editCategoryId,
      editSubcategoryId,
      editPaymentMethod,
      editNote,
      editSource,
      updateExpense,
      updateIncome,
    ]
  );

  const handleDuplicate = useCallback(
    async (transaction: any) => {
      try {
        const { id, createdAt, ...rest } = transaction;
        if (transaction.type === "expense") {
          await addExpense({
            ...rest,
            date: new Date().toISOString().split("T")[0],
          });
        } else {
          await addIncome({
            ...rest,
            date: new Date().toISOString().split("T")[0],
          });
        }
        toast.success("تم تكرار العملية بنجاح");
        hapticFeedback("success");
      } catch {
        toast.error("فشل تكرار العملية");
      }
    },
    [addExpense, addIncome]
  );

  const handleSwitchTab = useCallback(
    (tab: "all" | "income") => {
      hapticFeedback("light");
      setIsSelectionMode(false);
      setSelectedKeys(new Set());
      setSearchParams({ tab }, { replace: true });
    },
    [setSearchParams]
  );

  return (
    <div className="space-y-6 pb-24 relative font-tajawal w-full">
      <div className="space-y-3 md:space-y-6">
        <PageHeader
          title="العمليات والدخل"
          subtitle="تتبع وإدارة جميع مصاريفك ومصادر دخلك في مكان واحد موحد"
          action={
            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              <button
                type="button"
                onClick={() => {
                  hapticFeedback("light");
                  setShowExportModal(true);
                }}
                className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-xs shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <Download size={16} />
                <span>تصدير PDF / Excel</span>
              </button>
              {activeTab === "all" && (
                <button
                  type="button"
                  onClick={() => exportTransactionsCsv(filteredTransactions, "filtered")}
                  disabled={filteredTransactions.length === 0}
                  className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download size={15} className="text-emerald-600 dark:text-emerald-400" />
                  <span>تصدير CSV ({filteredTransactions.length})</span>
                </button>
              )}
              <Link
                to="/settings?tab=data"
                className="btn-secondary flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 rounded-2xl cursor-pointer"
              >
                <DownloadCloud
                  size={18}
                  className="group-hover:translate-y-0.5 transition-transform"
                />
                <span className="font-bold text-xs sm:text-sm">
                  النسخ الاحتياطي
                </span>
              </Link>
            </div>
          }
        />

        {/* 2-Tab Switcher: All Operations | Income & Salaries */}
        <div className="flex bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl max-w-md mx-auto border border-slate-200/60 dark:border-slate-700/60 gap-1">
          <button
            type="button"
            onClick={() => handleSwitchTab("all")}
            className={cn(
              "flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer",
              activeTab === "all"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            )}
          >
            <History size={15} />
            <span>سجل العمليات</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab("income")}
            className={cn(
              "flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer",
              activeTab === "income"
                ? "bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            )}
          >
            <Wallet size={15} />
            <span>الدخل والرواتب</span>
          </button>
        </div>

        {/* September to August Date Correction Banner */}
        <SeptemberToAugustBanner />

        {activeTab === "income" ? (
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-20">
                <div className="w-8 h-8 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
              </div>
            }
          >
            <IncomePage embedded />
          </Suspense>
        ) : (
          <>

        {/* Summary Stats & Filters */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 md:gap-8">
          <TransactionsSummary
            totalIncome={totalIncome}
            totalExpenses={totalExpenses}
            currency={currency}
            incomeDiff={incomeDiff}
            expenseDiff={expenseDiff}
            dailyAverageExpense={dailyAverageExpense}
            daysCount={daysCount}
            topTransaction={topTransaction}
          />

          <TransactionsFilters
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            transactionType={transactionType}
            setTransactionType={setTransactionType}
            showFilters={showFilters}
            setShowFilters={setShowFilters}
            activeFiltersCount={activeFiltersCount}
            sortField={sortField}
            setSortField={setSortField}
            sortOrder={sortOrder}
            setSortOrder={setSortOrder}
            activeFiltersList={activeFiltersList}
            handleDatePreset={handleDatePreset}
            startDate={startDate}
            setStartDate={setStartDate}
            endDate={endDate}
            setEndDate={setEndDate}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            typeFilter={typeFilter}
            setTypeFilter={setTypeFilter}
            categories={categories}
            accountFilter={accountFilter}
            setAccountFilter={setAccountFilter}
            accounts={accounts}
            paymentMethodFilter={paymentMethodFilter}
            setPaymentMethodFilter={setPaymentMethodFilter}
            minAmount={minAmount}
            setMinAmount={setMinAmount}
            maxAmount={maxAmount}
            setMaxAmount={setMaxAmount}
            currency={currency}
            clearAllFilters={clearAllFilters}
          />
        </div>

        {/* Lazy Spending Summary Chart */}
        {categoryData.length > 0 && (
          <Suspense
            fallback={
              <div className="card p-6 md:p-8 h-64 md:h-96 flex items-center justify-center">
                <div className="w-7 h-7 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
              </div>
            }
          >
            <TransactionsChart
              categoryData={categoryData}
              transactionType={transactionType}
              currency={currency}
              width={width}
            />
          </Suspense>
        )}

        {/* Transactions List */}
        <TransactionsList
          filteredTransactions={filteredTransactions}
          visibleTransactions={visibleTransactions}
          categories={categories}
          accounts={accounts}
          categoryMap={categoryMap}
          accountMap={accountMap}
          currency={currency}
          hasMore={hasMore}
          loadMore={loadMore}
          onEdit={handleEditClick}
          onEditAmount={handleEditAmountClick}
          onDeleteConfirm={handleDeleteConfirmRequest}
          onDuplicate={handleDuplicate}
          getPaymentIcon={getPaymentIcon}
          getPaymentLabel={getPaymentLabel}
          onResetFilters={handleResetFiltersAction}
          isSelectionMode={isSelectionMode}
          onToggleSelectionMode={handleToggleSelectionMode}
          selectedKeys={selectedKeys}
          onToggleSelectTransaction={handleToggleSelectTransaction}
          onSelectAllVisible={handleSelectAllVisible}
        />

        {/* Lazy Quick Edit Amount Modal */}
        {quickEditingTransaction && (
          <Suspense fallback={null}>
            <QuickEditAmountModal
              transaction={quickEditingTransaction}
              isOpen={true}
              onClose={() => setQuickEditingTransaction(null)}
              onSaveAmount={handleQuickSaveAmount}
              onOpenFullEdit={(t) => {
                setQuickEditingTransaction(null);
                handleEditClick(t);
              }}
              categories={categories}
              accounts={accounts}
              currency={currency}
            />
          </Suspense>
        )}

        {/* Lazy Edit Modal */}
        {editingTransaction && (
          <Suspense fallback={null}>
            <EditTransactionModal
              editingTransaction={editingTransaction}
              onClose={() => setEditingTransaction(null)}
              currency={currency}
              editAmount={editAmount}
              setEditAmount={setEditAmount}
              editCategoryId={editCategoryId}
              setEditCategoryId={setEditCategoryId}
              editAccountId={editAccountId}
              setEditAccountId={setEditAccountId}
              editSubcategoryId={editSubcategoryId}
              setEditSubcategoryId={setEditSubcategoryId}
              editSource={editSource}
              setEditSource={setEditSource}
              editDate={editDate}
              setEditDate={setEditDate}
              editPaymentMethod={editPaymentMethod}
              setEditPaymentMethod={setEditPaymentMethod}
              editNote={editNote}
              setEditNote={setEditNote}
              categories={categories}
              accounts={accounts}
              handleUpdate={handleUpdate}
              getPaymentIcon={getPaymentIcon}
              getPaymentLabel={getPaymentLabel}
              onSplitExpense={
                editingTransaction?.type === "expense" && !editingTransaction?.isTransfer
                  ? () => {
                      const found = expenses.find((ex) => ex.id === editingTransaction.id) || null;
                      setEditingTransaction(null);
                      if (found) setSplittingExpense(found);
                    }
                  : undefined
              }
              onDuplicate={
                editingTransaction && !editingTransaction?.isTransfer
                  ? async () => {
                      const todayStr = new Date().toISOString().split("T")[0];
                      if (editingTransaction.type === "expense") {
                        const orig = expenses.find((ex) => ex.id === editingTransaction.id);
                        if (!orig) return;
                        await addExpense({
                          amount: orig.amount,
                          categoryId: orig.categoryId,
                          subcategoryId: orig.subcategoryId,
                          accountId: orig.accountId,
                          date: todayStr,
                          note: orig.note,
                          paymentMethod: orig.paymentMethod,
                        });
                      } else {
                        const orig = income.find((i) => i.id === editingTransaction.id);
                        if (!orig) return;
                        await addIncome({
                          source: orig.source,
                          amount: orig.amount,
                          accountId: orig.accountId,
                          date: todayStr,
                          note: orig.note,
                        });
                      }
                      setEditingTransaction(null);
                    }
                  : undefined
              }
              onConvertToRecurring={
                editingTransaction?.type === "expense" && !editingTransaction?.isTransfer
                  ? async (interval) => {
                      const orig = expenses.find((ex) => ex.id === editingTransaction.id);
                      if (!orig) return;
                      const next = new Date();
                      if (interval === "daily") next.setDate(next.getDate() + 1);
                      else if (interval === "weekly") next.setDate(next.getDate() + 7);
                      else if (interval === "monthly") next.setMonth(next.getMonth() + 1);
                      else next.setFullYear(next.getFullYear() + 1);
                      const nextDateStr = next.toISOString().split("T")[0];
                      await addRecurringExpense({
                        amount: orig.amount,
                        categoryId: orig.categoryId,
                        subcategoryId: orig.subcategoryId,
                        accountId: orig.accountId,
                        note: orig.note || categoryMap.get(orig.categoryId)?.name || "التزام متكرر",
                        paymentMethod: orig.paymentMethod,
                        interval,
                        startDate: orig.date.slice(0, 10),
                        nextDate: nextDateStr,
                      });
                      toast.success("تم تحويل العملية إلى التزام متكرر بنجاح");
                      setEditingTransaction(null);
                    }
                  : undefined
              }
            />
          </Suspense>
        )}

        {/* Lazy Split Modal */}
        {splittingExpense && (
          <Suspense fallback={null}>
            <SplitExpenseModal
              expense={splittingExpense}
              isOpen={true}
              onClose={() => setSplittingExpense(null)}
              categories={categories}
              currency={currency}
              onConfirmSplit={(expenseId, parts) => {
                splitExpense(expenseId, parts);
              }}
            />
          </Suspense>
        )}

        {/* Lazy Delete Confirmation Modal */}
        {(showDeleteConfirm || showBulkDeleteConfirm) && (
          <Suspense fallback={null}>
            <DeleteConfirmModal
              showDeleteConfirm={showDeleteConfirm}
              transactionToDelete={transactionToDelete}
              showBulkDeleteConfirm={showBulkDeleteConfirm}
              bulkTransactionsToDelete={selectedTransactionsToDelete}
              categories={categories}
              currency={currency}
              onClose={() => {
                setShowDeleteConfirm(null);
                setShowBulkDeleteConfirm(false);
              }}
              onDelete={handleDelete}
              onBulkDelete={handleBulkDelete}
            />
          </Suspense>
        )}

          </>
        )}

        {/* Lazy Export Modal */}
        {showExportModal && (
          <Suspense fallback={null}>
            <ExportReportModal
              isOpen={true}
              onClose={() => setShowExportModal(false)}
              initialPeriodType={startDate || endDate ? "custom" : "month"}
              initialCustomStart={startDate || undefined}
              initialCustomEnd={endDate || undefined}
              defaultTitle="تقرير سجل العمليات والمصاريف"
            />
          </Suspense>
        )}
      </div>

      {/* Lazy Bulk Actions Bar */}
      {activeTab === "all" && isSelectionMode && selectedKeys.size > 0 && (
        <Suspense fallback={null}>
          <BulkActionsBar
            isVisible={true}
            selectedCount={selectedKeys.size}
            selectedExpensesCount={selectedExpenses.length}
            selectedTotalAmount={selectedTotalAmount}
            currency={currency}
            categories={categories}
            accounts={accounts}
            onClearSelection={() => setSelectedKeys(new Set())}
            onChangeCategory={handleBulkChangeCategory}
            onChangeAccount={handleBulkChangeAccount}
            onExportSelected={() =>
              exportTransactionsCsv(selectedTransactionsToDelete, "selected")
            }
            onDeleteSelected={() => setShowBulkDeleteConfirm(true)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default Transactions;
