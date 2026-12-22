import React, { useState, useEffect, useMemo } from 'react';
import {
  Home, MapPin, History, Navigation, Wheat, Pill, Heart, Bird,
  Calculator, AlertTriangle, Plus, RefreshCw, CheckCircle2, X
} from 'lucide-react';

// ==========================================
// 【重要】部署後端後，將 Google Apps Script 網址貼在這裡
// 留空時會使用內建的測試假資料方便預覽
// ==========================================
const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyiSOsvoDg15fQzFOIX9g9QVUQIDjgO8V1ZBI61dXCPSm2Ba1X4UPyQV7X3rF6LCww/exec';

// 預設測試資料（尚未串接試算表時顯示）
const MOCK_DATA = {
  trainings: [],
  feeds: [],
  supplements: [],
  pairings: [],
  appearances: [],
};

// 計算剩餘天數工具函數
function getDaysLeft(buyDateStr, daysLast) {
  const buyDate = new Date(buyDateStr);
  const expireDate = new Date(buyDate.getTime() + Number(daysLast) * 24 * 60 * 60 * 1000);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((expireDate - today) / (1000 * 60 * 60 * 24));
}
function parseTrainingDate(rawDate) {
  if (!rawDate) return null;
  const cleaned = String(rawDate).trim().replace(/\//g, '-');
  const match = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day);
}

function formatTrainingMD(dateObj) {
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${m}/${d}`;
}

function toTrainingISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTrainingWeekRange(rawDate) {
  const dateObj = parseTrainingDate(rawDate);
  if (!dateObj) return null;

  const dayOfWeek = dateObj.getDay(); // 0=日, 1=一, ..., 6=六
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = new Date(dateObj);
  start.setDate(dateObj.getDate() + diffToMonday);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return {
    key: `${toTrainingISO(start)}_${toTrainingISO(end)}`,
    label: `${formatTrainingMD(start)}~${formatTrainingMD(end)}`,
    startISO: toTrainingISO(start),
  };
}

function getTrainingRowTotal(item) {
  if (item.total !== '' && item.total !== undefined && !Number.isNaN(Number(item.total))) {
    return Number(item.total);
  }
  return (Number(item.fuel) || 0) + (Number(item.wage) || 0) + (Number(item.toll) || 0);
}

function WeeklyTrainingsSection({ trainings = [] }) {
  const weekOptions = useMemo(() => {
    const map = new Map();
    trainings.forEach((item) => {
      const range = getTrainingWeekRange(item.date);
      if (range && !map.has(range.key)) {
        map.set(range.key, range);
      }
    });
    return Array.from(map.values()).sort((a, b) => b.startISO.localeCompare(a.startISO));
  }, [trainings]);

  const [selectedWeekKey, setSelectedWeekKey] = useState('');
  const activeWeekKey = selectedWeekKey || weekOptions[0]?.key || '';

  const filteredTrainings = useMemo(() => {
    if (!activeWeekKey) return trainings;
    return trainings.filter((item) => getTrainingWeekRange(item.date)?.key === activeWeekKey);
  }, [trainings, activeWeekKey]);

  const weeklyTotal = useMemo(() => {
    return filteredTrainings.reduce((sum, item) => sum + getTrainingRowTotal(item), 0);
  }, [filteredTrainings]);

  const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六'];

  return (
    <div className="space-y-2.5">
      <div className="bg-white rounded-3xl px-4 py-3.5 border border-[#EFEAE0] flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xs px-2.5 py-1 rounded-full bg-[#F5F2EB] text-[#6D6875] font-medium shrink-0">
            週次小計
          </span>
          <select
            id="week-select"
            value={activeWeekKey}
            onChange={(e) => setSelectedWeekKey(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#EFEAE0] bg-[#FDFBF7] text-sm font-bold text-[#3D405B] focus:outline-none"
          >
            {weekOptions.map((w) => (
              <option key={w.key} value={w.key}>
                {w.label}
              </option>
            ))}
          </select>
        </div>

        <div className="text-right ml-auto">
          <p className="text-[11px] text-[#8D99AE] leading-none mb-1">
            共 {filteredTrainings.length} 趟
          </p>
          <p className="text-lg font-bold text-[#3D405B] tabular-nums leading-none">
            ${weeklyTotal.toLocaleString()}
          </p>
        </div>
      </div>

      {filteredTrainings.length > 0 && (
        <div className="bg-white rounded-3xl px-4 py-3 border border-[#EFEAE0] divide-y divide-[#F5F2EB]">
          {filteredTrainings.map((item, idx) => {
            const d = parseTrainingDate(item.date);
            const weekday = d ? `(${weekdayLabels[d.getDay()]})` : '';
            const routeText = [item.type, item.location].filter(Boolean).join('｜');
            const rowTotal = getTrainingRowTotal(item);

            return (
              <div
                key={item.id || `${item.date}-${idx}`}
                className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs text-[#5C5866]"
              >
                <div className="min-w-0 leading-relaxed">
                  <span className="font-medium text-[#3D405B] tabular-nums">
                    {item.date}{weekday}
                  </span>
                  {routeText && (
                    <span className="text-[#6D6875]"> ｜{routeText}</span>
                  )}
                  {item.fuelPrice && (
                    <span className="text-[#8D99AE] tabular-nums"> ｜油價 ${item.fuelPrice}</span>
                  )}
                </div>
                <span className="font-bold text-[#3D405B] tabular-nums shrink-0">
                  ${rowTotal.toLocaleString()}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [data, setData] = useState(MOCK_DATA);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  // 股東篩選狀態
  const [latestPayerFilter, setLatestPayerFilter] = useState('全');
  const [historyPayerFilter, setHistoryPayerFilter] = useState('全');

  // 過往地點查詢
  const [selectedLocation, setSelectedLocation] = useState('');

  // 油資試算小工具
  const [showFuelCalc, setShowFuelCalc] = useState(false);
  const [calcMileage, setCalcMileage] = useState('');
const [fuelConsumption, setFuelConsumption] = useState('12'); // 預設 12 km/L
const [fuelPrice, setFuelPrice] = useState('32.7'); // 抓不到時的預設油價
const [cpcStatus, setCpcStatus] = useState(''); // 顯示是否已連線中油

  // 前端新增表單狀態
  const [showAddModal, setShowAddModal] = useState(null); // 'feed' | 'supplement' | 'pairing' | 'appearance'
  const [formState, setFormState] = useState({});

  const showNotice = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // 從 Google 試算表讀取最新資料
  const fetchData = async () => {
    if (!GOOGLE_SCRIPT_URL) return;
    setLoading(true);
    try {
      const res = await fetch(`${GOOGLE_SCRIPT_URL}?action=getAll`);
      const json = await res.json();
     if (json && Array.isArray(json.trainings)) {
        setData((prev) => ({
          trainings: json.trainings.length ? json.trainings : prev.trainings,
          feeds: json.feeds?.length ? json.feeds : prev.feeds,
          supplements: json.supplements?.length ? json.supplements : prev.supplements,
          pairings: json.pairings?.length ? json.pairings : prev.pairings,
          appearances: json.appearances?.length ? json.appearances : prev.appearances,
        }));
      }
      showNotice('已同步最新試算表資料');
    } catch (err) {
      showNotice('同步失敗，目前顯示離線資料');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);
const fetchCpcFuelPrice = async () => {
  try {
    // 透過免費代理避免前端直接打中油被 CORS 擋掉
    const targetUrl = 'https://www.cpc.com.tw/GetOilPriceJson.aspx?type=TodayOilPriceString';
    const res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`);
    const json = await res.json();
    // json.sPrice2 通常是 95無鉛（sPrice1=92無鉛, sPrice2=95無鉛, sPrice3=98無鉛, sPrice5=超級柴油）
    const price95 = json?.sPrice2 || json?.sPrice1;
    if (price95 && !Number.isNaN(Number(price95))) {
      setFuelPrice(String(price95));
      setCpcStatus(`已同步中油 95無鉛：$${price95}/L`);
    }
  } catch {
    setCpcStatus('無法連線中油，目前使用預設/手動油價');
  }
};

useEffect(() => {
  fetchCpcFuelPrice();
}, []);
  // 寫入資料到試算表 (供股東在網頁直接新增)
  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const sheetMap = {
      feed: 'feeds',
      supplement: 'supplements',
      pairing: 'pairings',
      appearance: 'appearances'
    };
    const key = sheetMap[showAddModal];
    const newItem = { id: Date.now(), ...formState };

    // 樂觀更新前端畫面，長輩馬上看到結果
    setData(prev => ({
      ...prev,
      [key]: [newItem, ...prev[key]]
    }));
    setShowAddModal(null);
    setFormState({});

    if (GOOGLE_SCRIPT_URL) {
      try {
        await fetch(GOOGLE_SCRIPT_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sheet: key, row: newItem })
        });
        showNotice('已新增並同步至試算表！');
      } catch {
        showNotice('已更新畫面，但寫入試算表失敗');
      }
    } else {
      showNotice('新增成功（展示模式）');
    }
  };

  // 取得最新一週的週次（改用 date 自動計算，不依賴試算表的 week 欄）
  const latestWeek = useMemo(() => {
    if (!data.trainings.length) return '';
    const ranges = data.trainings
      .map((t) => getTrainingWeekRange(t.date))
      .filter(Boolean)
      .sort((a, b) => b.startISO.localeCompare(a.startISO));
    return ranges[0]?.key || '';
  }, [data.trainings]);

  // 篩選最新外訓
  const latestTrainings = useMemo(() => {
    if (!latestWeek) return [];
    return data.trainings.filter(
      (t) =>
        getTrainingWeekRange(t.date)?.key === latestWeek &&
        (latestPayerFilter === '全' || t.payer === latestPayerFilter)
    );
  }, [data.trainings, latestWeek, latestPayerFilter]);

  // 篩選歷史外訓
const historyTrainings = useMemo(() => {
  return data.trainings
    .filter((t) => historyPayerFilter === '全' || t.payer === historyPayerFilter)
    .sort((a, b) => {
      const da = parseTrainingDate(a.date)?.getTime() || 0;
      const db = parseTrainingDate(b.date)?.getTime() || 0;
      return db - da;
    });
}, [data.trainings, historyPayerFilter]);

  // 計算提醒清單（剩餘 <= 5 天）
  const alerts = useMemo(() => {
    const feedAlerts = data.feeds
      .map(f => ({ ...f, type: '飼料', daysLeft: getDaysLeft(f.buyDate, f.daysLast) }))
      .filter(f => f.daysLeft <= 5);
    const suppAlerts = data.supplements
      .map(s => ({ ...s, type: '營養品/藥品', daysLeft: getDaysLeft(s.buyDate, s.daysLast) }))
      .filter(s => s.daysLeft <= 5);
    return [...feedAlerts, ...suppAlerts].sort((a, b) => a.daysLeft - b.daysLeft);
  }, [data.feeds, data.supplements]);

  // 所有放鴿地點清單
 const allLocations = useMemo(() => {
    return [...new Set(data.trainings.map((t) => String(t.location || '').trim()).filter(Boolean))];
  }, [data.trainings]);

  const locationRecords = useMemo(() => {
    if (!selectedLocation) return [];
 return data.trainings.filter((t) => String(t.location || '').trim() === selectedLocation);
  }, [data.trainings, selectedLocation]);

  const navItems = [
    { id: 'home', label: '首頁', icon: Home },
    { id: 'latest', label: '最新外訓', icon: Navigation },
    { id: 'history', label: '歷史紀錄', icon: History },
    { id: 'locations', label: '地點支出', icon: MapPin },
    { id: 'feeds', label: '飼料支出', icon: Wheat },
    { id: 'supplements', label: '營養品', icon: Pill },
    { id: 'pairings', label: '配對紀錄', icon: Heart },
    { id: 'appearances', label: '外觀紀錄', icon: Bird },
  ];

  const calcResult = calcMileage && fuelConsumption && fuelPrice
    ? Math.round((Number(calcMileage) / Number(fuelConsumption)) * Number(fuelPrice))
    : 0;

  return (
    <div className="min-h-screen bg-[#FDFBF7] pb-24">
      {/* 頂部導覽列 */}
      <header className="sticky top-0 z-30 bg-[#FDFBF7]/90 backdrop-blur-md border-b border-[#EFEAE0] px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-[#D8E2DC] flex items-center justify-center text-[#3E5C50]">
              <Bird size={20} />
            </div>
            <div>
              <h1 className="font-bold text-base text-[#3D405B]">賽鴿外訓與鴿舍管理</h1>
              <p className="text-xs text-[#8D99AE]">
                {GOOGLE_SCRIPT_URL ? '雲端試算表已連線' : '展示模式（請填入試算表網址）'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowFuelCalc(true)}
              className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-[#FFE5D9] text-[#9A5B47] text-sm font-medium hover:opacity-90 transition"
            >
              <Calculator size={16} />
              <span>油資試算</span>
            </button>
            <button
              onClick={fetchData}
              className="p-2 rounded-2xl bg-[#EDF2F4] text-[#4A4E57] hover:bg-[#E2E8F0] transition"
              title="重新同步資料"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* 分頁標籤列（柔和圓角膠囊） */}
        <nav className="max-w-4xl mx-auto flex gap-2 overflow-x-auto pt-3 pb-1 no-scrollbar">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-[#81B29A] text-white shadow-sm'
                    : 'bg-white text-[#6D6875] border border-[#EFEAE0] hover:bg-[#F5F2EB]'
                }`}
              >
                <Icon size={16} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* 提示訊息 Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#3D405B] text-white px-5 py-2.5 rounded-full shadow-lg flex items-center gap-2 text-sm">
          <CheckCircle2 size={16} className="text-[#81B29A]" />
          {toast}
        </div>
      )}

      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        {/* === 1. 首頁 === */}
        {activeTab === 'home' && (
          <div className="space-y-5">
            {/* 庫存提醒卡片 */}
            {alerts.length > 0 && (
              <div className="bg-[#FFF0EE] border border-[#F8CEC7] rounded-3xl p-5">
                <div className="flex items-center gap-2 text-[#B85443] font-bold mb-3">
                  <AlertTriangle size={20} />
                  <span>補貨自動提醒（剩餘 5 天內）</span>
                </div>
                <div className="space-y-2">
                  {alerts.map(item => (
                    <div key={`${item.type}-${item.id}`} className="bg-white/80 rounded-2xl p-3 flex justify-between items-center text-sm">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-lg bg-[#FCD5CE] text-[#9A3422] text-xs mr-2">
                          {item.type}
                        </span>
                        <span className="font-medium">{item.name}</span>
                      </div>
                      <span className="font-bold text-[#C84B31]">
                        {item.daysLeft <= 0 ? `已過期 ${Math.abs(item.daysLeft)} 天` : `剩 ${item.daysLeft} 天`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 本週外訓摘要 */}
{(() => {
              const currentWeekTrainings = data.trainings.filter(
                (t) => getTrainingWeekRange(t.date)?.key === latestWeek
              );
              const weekLabel = getTrainingWeekRange(currentWeekTrainings[0]?.date)?.label || '本週';
              const totalAll = currentWeekTrainings.reduce((sum, t) => sum + getTrainingRowTotal(t), 0);
              const totalA = currentWeekTrainings
                .filter((t) => t.payer === 'A股東')
                .reduce((sum, t) => sum + getTrainingRowTotal(t), 0);
              const totalB = currentWeekTrainings
                .filter((t) => t.payer === 'B股東')
                .reduce((sum, t) => sum + getTrainingRowTotal(t), 0);

              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="bg-white rounded-3xl p-5 border border-[#EFEAE0] shadow-sm">
                    <p className="text-xs text-[#8D99AE]">本週 ({weekLabel}) 總花費</p>
                    <p className="text-2xl font-bold text-[#3D405B] mt-1 tabular-nums">
                      ${totalAll.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-[#E8F1EC] rounded-3xl p-5 border border-[#D4E4DB]">
                    <p className="text-xs text-[#4A6B5D]">A股東 本週應付</p>
                    <p className="text-2xl font-bold text-[#2F5243] mt-1 tabular-nums">
                      ${totalA.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-[#F4ECE1] rounded-3xl p-5 border border-[#E6D8C3] col-span-2 sm:col-span-1">
                    <p className="text-xs text-[#7D6B5D]">B股東 本週應付</p>
                    <p className="text-2xl font-bold text-[#5C4938] mt-1 tabular-nums">
                      ${totalB.toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* 長輩友善：快速新增區 */}
            <div className="bg-white rounded-3xl p-5 border border-[#EFEAE0]">
              <h2 className="font-bold text-[#3D405B] mb-3">快速記帳與紀錄（手機直接輸入）</h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => { setShowAddModal('feed'); setFormState({ buyDate: new Date().toISOString().split('T')[0], buyer: 'A股東' }); }}
                  className="p-4 rounded-2xl bg-[#F4F1DE] text-[#5C553A] font-medium flex flex-col items-center gap-1.5 hover:opacity-90"
                >
                  <Wheat size={24} />
                  <span>新增飼料購買</span>
                </button>
                <button
                  onClick={() => { setShowAddModal('supplement'); setFormState({ buyDate: new Date().toISOString().split('T')[0], buyer: '男友' }); }}
                  className="p-4 rounded-2xl bg-[#E8F1EC] text-[#3E5C50] font-medium flex flex-col items-center gap-1.5 hover:opacity-90"
                >
                  <Pill size={24} />
                  <span>新增營養品/藥品</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === 2. 最新外訓 & 3. 歷史外訓紀錄 === */}
        {(activeTab === 'latest' || activeTab === 'history') && (() => {
          const isLatest = activeTab === 'latest';
          const filterVal = isLatest ? latestPayerFilter : historyPayerFilter;
          const setFilter = isLatest ? setLatestPayerFilter : setHistoryPayerFilter;
          const list = isLatest ? latestTrainings : historyTrainings;
const totalCost = list.reduce((s, t) => s + getTrainingRowTotal(t), 0);
console.log('DEBUG trainings raw:', data?.trainings);
console.log('DEBUG list:', list, 'latestWeek:', latestWeek);
          return (
            <div className="space-y-4">
                      <WeeklyTrainingsSection trainings={list} />
                      <div className="bg-white rounded-3xl p-5 border border-[#EFEAE0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-lg text-[#3D405B]">
{isLatest ? `最新外訓明細 (${getTrainingWeekRange(list[0]?.date)?.label || latestWeek})` : '歷史外訓紀錄'}
                  </h2>
                  <p className="text-sm text-[#8D99AE]">目前篩選合計：<span className="font-bold text-[#E07A5F]">${totalCost.toLocaleString()}</span></p>
                </div>
                <div className="flex bg-[#F5F2EB] p-1 rounded-2xl">
                  {['全', 'A股東', 'B股東'].map(p => (
                    <button
                      key={p}
                      onClick={() => setFilter(p)}
                      className={`px-4 py-1.5 rounded-xl text-sm font-medium transition ${
                        filterVal === p ? 'bg-white text-[#3D405B] shadow-sm' : 'text-[#8D99AE]'
                      }`}
                    >
                      {p === '全' ? '全部' : p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
              {list
  .filter((t) => {
    const hasDate = Boolean(String(t.date || '').trim());
    if (!hasDate) return false;
    const textBlob = `${t.type || ''} ${t.location || ''} ${t.note || ''}`;
    if (textBlob.includes('鴿車')) return true;
    const hasPlace = Boolean(String(t.location || '').trim());
    const hasCost =
      (Number(t.fuel) || 0) > 0 ||
      (Number(t.wage) || 0) > 0 ||
      (Number(t.toll) || 0) > 0 ||
      (Number(t.total) || 0) > 0;
    return hasPlace || hasCost;
  })
  .map(t => (
                  <div key={t.id} className="bg-white rounded-3xl p-4 border border-[#EFEAE0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#EDF2F4] text-[#4A4E57]">{t.date}</span>
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                          t.payer === 'A股東' ? 'bg-[#E8F1EC] text-[#2F5243]' : 'bg-[#F4ECE1] text-[#5C4938]'
                        }`}>
                          {t.payer} 支付
                        </span>
                      </div>
                      <h3 className="font-bold text-base mt-1.5">{t.location} <span className="text-sm font-normal text-[#8D99AE]">({t.mileage} km)</span></h3>
                      {t.note && <p className="text-xs text-[#8D99AE] mt-0.5">備註：{t.note}</p>}
                    </div>
                    <div className="text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-[#F5F2EB]">
<p className="text-xs text-[#8D99AE]">
        {t.fuelPrice ? `油價 $${t.fuelPrice} ・ ` : ''}油資 ${t.fuel} + 通行費 ${t.toll}
        {Number(t.wage) ? ` + 工資 ${t.wage}` : ''}
      </p>
      <p className="text-xl font-bold text-[#3D405B]">${getTrainingRowTotal(t).toLocaleString()}</p>
</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* === 4. 過往地點支出 === */}
        {activeTab === 'locations' && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-5 border border-[#EFEAE0]">
              <h2 className="font-bold text-lg text-[#3D405B] mb-2">放鴿地點過往支出參考</h2>
              <p className="text-sm text-[#8D99AE] mb-4">點選想去的地點，自動跳出過往花費紀錄供今天決策參考：</p>
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {allLocations.map(loc => (
                  <button
                    key={loc}
                    onClick={() => setSelectedLocation(loc)}
 className={`px-3.5 py-2.5 rounded-2xl text-sm font-medium transition text-center truncate ${
  selectedLocation === loc
    ? 'bg-[#81B29A] text-white shadow-sm'
    : 'bg-[#F5F2EB] text-[#4A4E57] hover:bg-[#EAE5D9]'
}`}
                  >
                    📍 {loc}
                  </button>
                ))}
              </div>
            </div>

            {selectedLocation && (
              <div className="bg-white rounded-3xl p-5 border border-[#EFEAE0] space-y-3">
                <h3 className="font-bold text-[#3D405B]">「{selectedLocation}」過往花費明細</h3>
{locationRecords.map(r => (
                  <div key={r.id} className="bg-[#FDFBF7] rounded-2xl p-4 flex justify-between items-center border border-[#EFEAE0]">
                    <div>
                      <p className="font-medium">{r.date}（{r.mileage} km）</p>
                      <p className="text-xs text-[#8D99AE]">
                        油資 ${r.fuel} / 通行費 ${r.toll}
                        {Number(r.wage) ? ` / 工資 $${r.wage}` : ''}
                      </p>
                    </div>
                    <p className="text-lg font-bold text-[#E07A5F]">${getTrainingRowTotal(r).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* === 5. 飼料支出 & 6. 營養品支出 === */}
        {(activeTab === 'feeds' || activeTab === 'supplements') && (() => {
          const isFeed = activeTab === 'feeds';
          const list = isFeed ? data.feeds : data.supplements;
          return (
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-white rounded-3xl p-5 border border-[#EFEAE0]">
                <div>
                  <h2 className="font-bold text-lg text-[#3D405B]">{isFeed ? '飼料支出與庫存提醒' : '營養品/藥品購買紀錄'}</h2>
                  <p className="text-xs text-[#8D99AE]">剩餘 5 天內會自動標紅提醒補貨</p>
                </div>
                <button
                  onClick={() => {
                    setShowAddModal(isFeed ? 'feed' : 'supplement');
                    setFormState({ buyDate: new Date().toISOString().split('T')[0], buyer: 'A股東' });
                  }}
                  className="flex items-center gap-1 px-4 py-2.5 rounded-2xl bg-[#81B29A] text-white text-sm font-medium shadow-sm"
                >
                  <Plus size={18} /> 新增紀錄
                </button>
              </div>

              <div className="space-y-3">
                {list.map(item => {
                  const daysLeft = getDaysLeft(item.buyDate, item.daysLast);
                  const isUrgent = daysLeft <= 5;
                  return (
                    <div key={item.id} className={`rounded-3xl p-4 border flex justify-between items-center ${
                      isUrgent ? 'bg-[#FFF0EE] border-[#F8CEC7]' : 'bg-white border-[#EFEAE0]'
                    }`}>
                      <div>
                        <p className="font-bold text-base">{item.name}</p>
                        <p className="text-xs text-[#8D99AE] mt-1">
                          購買日：{item.buyDate} ・ 可吃 {item.daysLast} 天 ・ 經手：{item.buyer}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#3D405B]">${item.cost}</p>
                        <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          isUrgent ? 'bg-[#FCD5CE] text-[#C84B31]' : 'bg-[#E8F1EC] text-[#2F5243]'
                        }`}>
                          {daysLeft <= 0 ? `已過期 ${Math.abs(daysLeft)} 天` : `剩 ${daysLeft} 天`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* === 7. 鴿子配對紀錄 === */}
        {activeTab === 'pairings' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white rounded-3xl p-5 border border-[#EFEAE0]">
              <h2 className="font-bold text-lg text-[#3D405B]">鴿子配對紀錄</h2>
              <button
                onClick={() => { setShowAddModal('pairing'); setFormState({ pairDate: new Date().toISOString().split('T')[0] }); }}
                className="flex items-center gap-1 px-4 py-2 rounded-2xl bg-[#81B29A] text-white text-sm font-medium"
              >
                <Plus size={18} /> 新增配對
              </button>
            </div>
            {data.pairings.map(p => (
              <div key={p.id} className="bg-white rounded-3xl p-5 border border-[#EFEAE0]">
                <p className="text-xs text-[#8D99AE]">{p.pairDate} 配對</p>
                <div className="flex items-center gap-3 mt-2 font-bold text-[#3D405B]">
                  <span className="px-3 py-1 bg-[#E8F1EC] rounded-xl text-sm">公：{p.male}</span>
                  <Heart size={16} className="text-[#E07A5F]" />
                  <span className="px-3 py-1 bg-[#FFE5D9] rounded-xl text-sm">母：{p.female}</span>
                </div>
                {p.note && <p className="text-sm text-[#6D6875] mt-2">備註：{p.note}</p>}
              </div>
            ))}
          </div>
        )}

        {/* === 8. 鴿子外觀紀錄 === */}
        {activeTab === 'appearances' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white rounded-3xl p-5 border border-[#EFEAE0]">
              <h2 className="font-bold text-lg text-[#3D405B]">鴿子外觀紀錄</h2>
              <button
                onClick={() => { setShowAddModal('appearance'); setFormState({}); }}
                className="flex items-center gap-1 px-4 py-2 rounded-2xl bg-[#81B29A] text-white text-sm font-medium"
              >
                <Plus size={18} /> 新增外觀
              </button>
            </div>
            {data.appearances.map(a => (
              <div key={a.id} className="bg-white rounded-3xl p-5 border border-[#EFEAE0] space-y-1.5">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-base text-[#3D405B]">環號：{a.ringNo}</h3>
                  <span className="text-xs px-2.5 py-1 bg-[#F5F2EB] rounded-full">{a.feather}</span>
                </div>
                <p className="text-sm text-[#6D6875]">眼誌：{a.eye}</p>
                <p className="text-sm text-[#6D6875]">翅膀：{a.wing}</p>
                {a.note && <p className="text-xs text-[#8D99AE]">備註：{a.note}</p>}
              </div>
            ))}
          </div>
        )}
      </main>

      {/* === 小工具：里程油資即時計算機 Modal === */}
      {showFuelCalc && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg text-[#3D405B] flex items-center gap-2">
                <Calculator size={20} className="text-[#E07A5F]" /> 油資即時試算
              </h3>
              <button onClick={() => setShowFuelCalc(false)} className="p-1 rounded-full hover:bg-[#F5F2EB]"><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-[#8D99AE]">外訓總里程 (公里)</label>
                <input
                  type="number" value={calcMileage} onChange={e => setCalcMileage(e.target.value)}
                  placeholder="例如：120"
                  className="w-full mt-1 px-4 py-2.5 rounded-2xl border border-[#EFEAE0] bg-[#FDFBF7] text-lg font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#8D99AE]">車輛油耗 (km/L)</label>
                  <input
                    type="number" value={fuelConsumption} onChange={e => setFuelConsumption(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-2xl border border-[#EFEAE0] bg-[#FDFBF7]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#8D99AE]">當前油價 (元/L)</label>
                  <input
                    type="number" value={fuelPrice} onChange={e => setFuelPrice(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-2xl border border-[#EFEAE0] bg-[#FDFBF7]"
                  />
                  {cpcStatus && (
                    <p className="text-[11px] text-[#8D99AE] mt-1">{cpcStatus}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="bg-[#FFE5D9] rounded-2xl p-4 text-center">
              <p className="text-xs text-[#9A5B47]">預估合理油資</p>
              <p className="text-3xl font-bold text-[#9A5B47] mt-1">${calcResult.toLocaleString()} 元</p>
            </div>
          </div>
        </div>
      )}

      {/* === 前端直接新增資料 Modal（給長輩與男友手機操作） === */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddSubmit} className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-lg text-[#3D405B]">
                {showAddModal === 'feed' && '新增飼料購買'}
                {showAddModal === 'supplement' && '新增營養品/藥品'}
                {showAddModal === 'pairing' && '新增配對紀錄'}
                {showAddModal === 'appearance' && '新增外觀紀錄'}
              </h3>
              <button type="button" onClick={() => setShowAddModal(null)}><X size={20} /></button>
            </div>

            {(showAddModal === 'feed' || showAddModal === 'supplement') && (
              <>
                <input required placeholder="品名（例：清除飼料 25kg）" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, name: e.target.value })} />
                <div className="grid grid-cols-2 gap-3">
                  <input required type="date" value={formState.buyDate || ''} className="px-3 py-2.5 rounded-2xl border border-[#EFEAE0]"
                    onChange={e => setFormState({ ...formState, buyDate: e.target.value })} />
                  <input required type="number" placeholder="金額 (元)" className="px-3 py-2.5 rounded-2xl border border-[#EFEAE0]"
                    onChange={e => setFormState({ ...formState, cost: Number(e.target.value) })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input required type="number" placeholder="預計可吃幾天" className="px-3 py-2.5 rounded-2xl border border-[#EFEAE0]"
                    onChange={e => setFormState({ ...formState, daysLast: Number(e.target.value) })} />
                  <select value={formState.buyer || 'A股東'} className="px-3 py-2.5 rounded-2xl border border-[#EFEAE0]"
                    onChange={e => setFormState({ ...formState, buyer: e.target.value })}>
                    <option value="A股東">A股東</option>
                    <option value="B股東">B股東</option>
                    <option value="男友">男友</option>
                  </select>
                </div>
              </>
            )}

            {showAddModal === 'pairing' && (
              <>
                <input required type="date" value={formState.pairDate || ''} className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, pairDate: e.target.value })} />
                <input required placeholder="公鴿環號與羽色" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, male: e.target.value })} />
                <input required placeholder="母鴿環號與羽色" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, female: e.target.value })} />
                <input placeholder="備註（例：預計孵化日）" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, note: e.target.value })} />
              </>
            )}

            {showAddModal === 'appearance' && (
              <>
                <input required placeholder="腳環號碼" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, ringNo: e.target.value })} />
                <input required placeholder="羽色" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, feather: e.target.value })} />
                <input placeholder="眼誌描述" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, eye: e.target.value })} />
                <input placeholder="翅膀/體型特徵" className="w-full px-4 py-2.5 rounded-2xl border border-[#EFEAE0]"
                  onChange={e => setFormState({ ...formState, wing: e.target.value })} />
              </>
            )}

            <button type="submit" className="w-full py-3 rounded-2xl bg-[#81B29A] text-white font-bold text-base shadow-sm">
              確認儲存並同步
            </button>
          </form>
        </div>
      )}
    </div>
  );
}