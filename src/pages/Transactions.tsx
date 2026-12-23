import React, { useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppContext } from "../store/AppContext";
import { cn, hapticFeedback } from "../utils";
import { parseISO, isBefore, isSameDay } from "date-fns";
import { DownloadCloud, Download, Banknote, CreditCard, ArrowDownUp, Trash, History, Wallet } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Expense, PaymentMethod } from "../types";

import { useWindowSize } from "../hooks/useWindowSize";
import { useDebounce } from "../hooks/useDebounce";

import PageHeader from "../components/ui/PageHeader";
import { SeptemberToAugustBanner } from "../components/SeptemberToAugustBanner";
import { TransactionsSummary } from "../components/transactions/TransactionsSummary";
import { TransactionsFilters } from "../components/transactions/TransactionsFilters";
import { TransactionsChart } from "../components/transactions/TransactionsChart";
import { TransactionsList } from "../components/transactions/TransactionsList";
import { EditTransactionModal } from "../components/transactions/EditTransactionModal";
import { SplitExpenseModal } from "../components/transactions/SplitExpenseModal";
import { QuickEditAmountModal } from "../components/transactions/QuickEditAmountModal";
import { DeleteConfirmModal } from "../components/transactions/DeleteConfirmModal";
import { ExportReportModal } from "../components/ExportReportModal";
import { BulkActionsBar } from "../components/transactions/BulkActionsBar";
import IncomePage from "./settings/Income";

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

  const filteredTransactions = useMemo(() => {
    const all = [
      ...expenses.map((e) => ({ ...e, type: "expense" as const })),
      ...income.map((i) => ({ ...i, type: "income" as const })),
    ];

    const parsedStartDate = startDate ? parseISO(startDate) : null;
    const parsedEndDate = endDate ? parseISO(endDate) : null;
    const lowerSearchTerm = debouncedSearchTerm.toLowerCase();

    return all
      .filter((t) => {
        const isExpense = t.type === "expense";
        const matchesSearch = isExpense
          ? ((t as any).note || "").toLowerCase().includes(lowerSearchTerm) ||
            (categories.find((c) => c.id === (t as any).categoryId)?.name || "")
              .toLowerCase()
              .includes(lowerSearchTerm)
          : (t as any).source.toLowerCase().includes(lowerSearchTerm);

        const matchesType =
          transactionType === "all" || t.type === transactionType;
        const matchesCategory =
          categoryFilter.length === 0 ||
          (isExpense && categoryFilter.includes((t as any).categoryId));
        const matchesTypeFilter =
          !typeFilter ||
          (isExpense &&
            categories.find((c) => c.id === (t as any).categoryId)?.type ===
              typeFilter);
        const matchesAccount = !accountFilter || t.accountId === accountFilter;
        const matchesPaymentMethod =
          paymentMethodFilter === "all" ||
          (isExpense && (t as any).paymentMethod === paymentMethodFilter);

        const tDate = t.parsedDate || parseISO(t.date);
        const matchesStartDate =
          !parsedStartDate ||
          isBefore(parsedStartDate, tDate) ||
          isSameDay(parsedStartDate, tDate);
        const matchesEndDate =
          !parsedEndDate ||
          isBefore(tDate, parsedEndDate) ||
          isSameDay(tDate, parsedEndDate);

        const matchesMinAmount =
          !minAmount || t.amount >= parseFloat(minAmount);
        const matchesMaxAmount =
          !maxAmount || t.amount <= parseFloat(maxAmount);

        return (
          matchesSearch &&
          matchesType &&
          matchesCategory &&
          matchesTypeFilter &&
          matchesAccount &&
          matchesPaymentMethod &&
          matchesStartDate &&
          matchesEndDate &&
          matchesMinAmount &&
          matchesMaxAmount
        );
      })
      .sort((a, b) => {
        if (sortField === "amount") {
          return sortOrder === "desc"
            ? b.amount - a.amount
            : a.amount - b.amount;
        } else {
          const dateA = (a.parsedDate || parseISO(a.date)).getTime();
          const dateB = (b.parsedDate || parseISO(b.date)).getTime();
          return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
        }
      });
  }, [
    expenses,
    income,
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
    categories,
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
      const accName =
        accounts.find((a) => a.id === accountFilter)?.name || "حساب";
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
    accounts,
  ]);

  const handleDatePreset = (
    preset: "today" | "week" | "month" | "year" | "all",
  ) => {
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
        const firstDay = new Date(today.setDate(first));
        const lastDay = new Date(today.setDate(first + 6));
        setStartDate(firstDay.toISOString().split("T")[0]);
        setEndDate(lastDay.toISOString().split("T")[0]);
        break;
      }
      case "month": {
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
        const lastDay = new Date(
          today.getFullYear(),
          today.getMonth() + 1,
          0,
        );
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
  };

  const clearAllFilters = () => {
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
  };

  const prevDateRange = useMemo(() => {
    if (!startDate || !endDate) return null;
    const parsedStart = parseISO(startDate);
    const parsedEnd = parseISO(endDate);
    const duration = parsedEnd.getTime() - parsedStart.getTime();
    const shift = duration + 24 * 60 * 60 * 1000;
    return {
      start: new Date(parsedStart.getTime() - shift),
      end: new Date(parsedEnd.getTime() - shift),
    };
  }, [startDate, endDate]);

  const { prevTotalIncome, prevTotalExpenses } = useMemo(() => {
    if (!prevDateRange) return { prevTotalIncome: null, prevTotalExpenses: null };
    const all = [
      ...expenses.map((e) => ({ ...e, type: "expense" as const })),
      ...income.map((i) => ({ ...i, type: "income" as const })),
    ];
    const lowerSearchTerm = debouncedSearchTerm.toLowerCase();

    let pIncome = 0;
    let pExpenses = 0;

    all.forEach((t) => {
      const isExpense = t.type === "expense";
      
      if (isExpense && (t as any).isTransfer) return;
      if (!isExpense && (t as any).isTransfer) return;

      const matchesSearch = isExpense
        ? ((t as any).note || "").toLowerCase().includes(lowerSearchTerm) ||
          (categories.find((c) => c.id === (t as any).categoryId)?.name || "")
            .toLowerCase()
            .includes(lowerSearchTerm)
        : (t as any).source.toLowerCase().includes(lowerSearchTerm);

      const matchesType = transactionType === "all" || t.type === transactionType;
      const matchesCategory =
        categoryFilter.length === 0 ||
        (isExpense && categoryFilter.includes((t as any).categoryId));
      const matchesTypeFilter = !typeFilter || (isExpense && categories.find((c) => c.id === (t as any).categoryId)?.type === typeFilter);
      const matchesAccount = !accountFilter || t.accountId === accountFilter;
      const matchesPaymentMethod = paymentMethodFilter === "all" || (isExpense && (t as any).paymentMethod === paymentMethodFilter);
      const matchesMinAmount = !minAmount || t.amount >= parseFloat(minAmount);
      const matchesMaxAmount = !maxAmount || t.amount <= parseFloat(maxAmount);

      if (
        matchesSearch &&
        matchesType &&
        matchesCategory &&
        matchesTypeFilter &&
        matchesAccount &&
        matchesPaymentMethod &&
        matchesMinAmount &&
        matchesMaxAmount
      ) {
        const tDate = t.parsedDate || parseISO(t.date);
        if (
          (isBefore(prevDateRange.start, tDate) || isSameDay(prevDateRange.start, tDate)) &&
          (isBefore(tDate, prevDateRange.end) || isSameDay(tDate, prevDateRange.end))
        ) {
          if (isExpense) pExpenses += t.amount;
          else pIncome += t.amount;
        }
      }
    });

    return { prevTotalIncome: pIncome, prevTotalExpenses: pExpenses };
  }, [
    prevDateRange,
    expenses,
    income,
    debouncedSearchTerm,
    transactionType,
    categoryFilter,
    typeFilter,
    minAmount,
    maxAmount,
    accountFilter,
    paymentMethodFilter,
    categories,
  ]);

  const totalIncome = useMemo(
    () =>
      filteredTransactions
        .filter((t) => t.type === "income" && !(t as any).isTransfer)
        .reduce((sum, t) => sum + t.amount, 0),
    [filteredTransactions],
  );

  const totalExpenses = useMemo(
    () =>
      filteredTransactions
        .filter((t) => t.type === "expense" && !(t as any).isTransfer)
        .reduce((sum, t) => sum + t.amount, 0),
    [filteredTransactions],
  );

  const incomeDiff = useMemo(() => {
    if (prevTotalIncome === null) return null;
    return prevTotalIncome > 0 ? ((totalIncome - prevTotalIncome) / prevTotalIncome) * 100 : (totalIncome > 0 ? 100 : 0);
  }, [totalIncome, prevTotalIncome]);

  const expenseDiff = useMemo(() => {
    if (prevTotalExpenses === null) return null;
    return prevTotalExpenses > 0 ? ((totalExpenses - prevTotalExpenses) / prevTotalExpenses) * 100 : (totalExpenses > 0 ? 100 : 0);
  }, [totalExpenses, prevTotalExpenses]);

  const { dailyAverageExpense, daysCount } = useMemo(() => {
    const filteredExpensesList = filteredTransactions.filter(
      (t) => t.type === "expense" && !(t as any).isTransfer
    );
    const totalExp = filteredExpensesList.reduce((sum, t) => sum + t.amount, 0);

    if (filteredExpensesList.length === 0 || totalExp === 0) {
      return { dailyAverageExpense: 0, daysCount: 1 };
    }

    let days = 1;
    if (startDate && endDate) {
      const startMs = parseISO(startDate).getTime();
      const endMs = parseISO(endDate).getTime();
      if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
        days = Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
      }
    } else {
      const timestamps = filteredExpensesList
        .map((t) => {
          const d = t.parsedDate || parseISO(t.date);
          return d.getTime();
        })
        .filter((t) => !isNaN(t));

      if (timestamps.length > 0) {
        const minMs = Math.min(...timestamps);
        const maxMs = Math.max(...timestamps);
        const diffDays = Math.ceil((maxMs - minMs) / (1000 * 60 * 60 * 24)) + 1;
        days = Math.max(1, diffDays);
      }
    }

    return {
      dailyAverageExpense: totalExp / days,
      daysCount: days,
    };
  }, [filteredTransactions, startDate, endDate]);

  const topTransaction = useMemo(() => {
    if (filteredTransactions.length === 0) return null;

    const nonTransfers = filteredTransactions.filter((t) => !(t as any).isTransfer);
    const candidates = nonTransfers.length > 0 ? nonTransfers : filteredTransactions;

    let maxTx: any = null;
    for (const t of candidates) {
      if (!maxTx || t.amount > maxTx.amount) {
        maxTx = t;
      }
    }

    if (!maxTx) return null;

    const isExpense = maxTx.type === "expense";
    let categoryName = "";
    if (isExpense) {
      const cat = categories.find((c) => c.id === maxTx.categoryId);
      categoryName = cat ? cat.name : (maxTx.note || "مصروف");
    } else {
      categoryName = maxTx.source || "دخل";
    }

    return {
      amount: maxTx.amount,
      categoryName,
      type: maxTx.type as "expense" | "income",
      note: maxTx.note || "",
    };
  }, [filteredTransactions, categories]);

  const categoryData = useMemo(() => {
    const data: { name: string; value: number; color: string }[] = [];
    const relevantTransactions = filteredTransactions.filter(
      (t) => t.type === (transactionType === "income" ? "income" : "expense"),
    );

    if (transactionType === "income") {
      const sources: { [key: string]: number } = {};
      relevantTransactions.forEach((t) => {
        const source = (t as any).source || "أخرى";
        sources[source] = (sources[source] || 0) + t.amount;
      });
      Object.entries(sources).forEach(([name, value]) => {
        data.push({ name, value, color: "#10b981" });
      });
    } else {
      const cats: {
        [key: string]: { value: number; color: string; name: string };
      } = {};
      relevantTransactions.forEach((t) => {
        const cat = categories.find((c) => c.id === (t as any).categoryId);
        if (cat) {
          if (!cats[cat.id]) {
            cats[cat.id] = { value: 0, color: cat.color, name: cat.name };
          }
          cats[cat.id].value += t.amount;
        }
      });
      Object.values(cats).forEach((c) => data.push(c));
    }

    return data.sort((a, b) => b.value - a.value);
  }, [filteredTransactions, transactionType, categories]);

  const visibleTransactions = useMemo(
    () => filteredTransactions.slice(0, displayLimit),
    [filteredTransactions, displayLimit],
  );

  const hasMore = filteredTransactions.length > displayLimit;

  const loadMore = () => {
    setDisplayLimit((prev) => prev + 20);
  };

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


  const handleToggleSelectTransaction = (transaction: any) => {
    const key = `${transaction.type}-${transaction.id}`;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleToggleSelectionMode = () => {
    hapticFeedback("medium");
    if (isSelectionMode) {
      setIsSelectionMode(false);
      setSelectedKeys(new Set());
    } else {
      setIsSelectionMode(true);
    }
  };

  const handleSelectAllVisible = () => {
    hapticFeedback("light");
    const visibleKeys = visibleTransactions.map((t) => `${t.type}-${t.id}`);
    const allSelected = visibleKeys.every((k) => selectedKeys.has(k));

    if (allSelected) {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        visibleKeys.forEach((k) => next.delete(k));
        return next;
      });
    } else {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        visibleKeys.forEach((k) => next.add(k));
        return next;
      });
    }
  };

  const selectedTransactionsToDelete = useMemo(() => {
    if (selectedKeys.size === 0) return [];
    const all = [
      ...expenses.map((e) => ({ ...e, type: "expense" as const })),
      ...income.map((i) => ({ ...i, type: "income" as const })),
    ];
    return all.filter((t) => selectedKeys.has(`${t.type}-${t.id}`));
  }, [selectedKeys, expenses, income]);

  const selectedExpenses = useMemo(
    () => selectedTransactionsToDelete.filter((t) => t.type === "expense"),
    [selectedTransactionsToDelete]
  );

  const selectedTotalAmount = useMemo(
    () =>
      selectedTransactionsToDelete.reduce(
        (sum, t) => sum + (Number(t.amount) || 0),
        0
      ),
    [selectedTransactionsToDelete]
  );

  const exportTransactionsCsv = (rows: any[], fileLabel: string) => {
    if (rows.length === 0) {
      toast.error("لا توجد عمليات للتصدير");
      return;
    }
    try {
      const header = ["التاريخ", "النوع", "المبلغ", "الفئة / المصدر", "الحساب", "طريقة الدفع", "ملاحظة"];
      const csvRows = rows.map((t) => {
        const isExpense = t.type === "expense";
        const catOrSource = isExpense
          ? categories.find((c) => c.id === t.categoryId)?.name || t.categoryId
          : t.source || "دخل";
        const accName = accounts.find((a) => a.id === t.accountId)?.name || "";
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
  };

  const handleBulkChangeCategory = async (categoryId: string) => {
    const expIds = selectedExpenses.map((t) => t.id);
    if (expIds.length === 0) return;
    await bulkUpdateExpenses(expIds, { categoryId, subcategoryId: undefined });
    const catName = categories.find((c) => c.id === categoryId)?.name || "الفئة الجديدة";
    toast.success(`تم نقل ${expIds.length} مصروف إلى "${catName}"`);
    setSelectedKeys(new Set());
    setIsSelectionMode(false);
  };

  const handleBulkChangeAccount = async (accountId: string) => {
    const expIds = selectedTransactionsToDelete
      .filter((t) => t.type === "expense")
      .map((t) => t.id);
    const incIds = selectedTransactionsToDelete
      .filter((t) => t.type === "income")
      .map((t) => t.id);
    if (expIds.length > 0) await bulkUpdateExpenses(expIds, { accountId });
    if (incIds.length > 0) await bulkUpdateIncome(incIds, { accountId });
    const accName = accounts.find((a) => a.id === accountId)?.name || "الحساب الجديد";
    toast.success(`تم نقل ${expIds.length + incIds.length} عملية إلى "${accName}"`);
    setSelectedKeys(new Set());
    setIsSelectionMode(false);
  };

  const handleBulkDelete = async () => {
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
    } catch (error) {
      toast.error("فشل حذف العمليات المحددة");
    }
  };

  const handleDelete = async (id: string, type: "expense" | "income") => {
    try {
      if (type === "expense") {
        await deleteExpense(id);
      } else {
        await deleteIncome(id);
      }
      setShowDeleteConfirm(null);
      hapticFeedback("success");
    } catch (error) {
      toast.error("فشل حذف العملية");
    }
  };

  const handleEditClick = (transaction: any) => {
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
  };

  const handleEditAmountClick = (transaction: any) => {
    setQuickEditingTransaction(transaction);
  };

  const handleQuickSaveAmount = async (transaction: any, newAmount: number) => {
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
  };

  const handleUpdate = async (e: React.FormEvent) => {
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
    } catch (error) {
      toast.error("فشل تحديث العملية");
    }
  };

  const handleDuplicate = async (transaction: any) => {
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
    } catch (error) {
      toast.error("فشل تكرار العملية");
    }
  };

  const handleSwitchTab = (tab: "all" | "income") => {
    hapticFeedback("light");
    setIsSelectionMode(false);
    setSelectedKeys(new Set());
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-6 pb-24 relative font-tajawal w-full">
      <motion.div className="space-y-3 md:space-y-6">
        <PageHeader
          title="العمليات والدخل"
          subtitle="تتبع وإدارة جميع مصاريفك ومصادر دخلك في مكان واحد موحد"
          action={
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-wrap items-center gap-2.5 w-full md:w-auto"
            >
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
            </motion.div>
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
          <IncomePage embedded />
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

        {/* Spending Summary Chart */}
        <TransactionsChart
          categoryData={categoryData}
          transactionType={transactionType}
          currency={currency}
          width={width}
        />

        {/* Transactions List */}
        <TransactionsList
          filteredTransactions={filteredTransactions}
          visibleTransactions={visibleTransactions}
          categories={categories}
          accounts={accounts}
          currency={currency}
          hasMore={hasMore}
          loadMore={loadMore}
          onEdit={handleEditClick}
          onEditAmount={handleEditAmountClick}
          onDeleteConfirm={(id, type) => setShowDeleteConfirm({ id, type })}
          onDuplicate={handleDuplicate}
          getPaymentIcon={getPaymentIcon}
          getPaymentLabel={getPaymentLabel}
          onResetFilters={() => {
            hapticFeedback("heavy");
            clearAllFilters();
          }}
          isSelectionMode={isSelectionMode}
          onToggleSelectionMode={handleToggleSelectionMode}
          selectedKeys={selectedKeys}
          onToggleSelectTransaction={handleToggleSelectTransaction}
          onSelectAllVisible={handleSelectAllVisible}
        />

        {/* Quick Edit Amount Modal */}
        <QuickEditAmountModal
          transaction={quickEditingTransaction}
          isOpen={!!quickEditingTransaction}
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

        {/* Edit Modal */}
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
                    note: orig.note || categories.find((c) => c.id === orig.categoryId)?.name || "التزام متكرر",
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

        <SplitExpenseModal
          expense={splittingExpense}
          isOpen={!!splittingExpense}
          onClose={() => setSplittingExpense(null)}
          categories={categories}
          currency={currency}
          onConfirmSplit={(expenseId, parts) => {
            splitExpense(expenseId, parts);
          }}
        />

        {/* Delete Confirmation Modal */}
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

          </>
        )}

        <ExportReportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          initialPeriodType={startDate || endDate ? "custom" : "month"}
          initialCustomStart={startDate || undefined}
          initialCustomEnd={endDate || undefined}
          defaultTitle="تقرير سجل العمليات والمصاريف"
        />
      </motion.div>

      <BulkActionsBar
        isVisible={activeTab === "all" && isSelectionMode && selectedKeys.size > 0}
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
    </div>
  );
};

export default Transactions;
